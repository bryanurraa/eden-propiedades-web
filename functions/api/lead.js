/**
 * CLOUDFLARE PAGES FUNCTION — /api/lead (V2)
 * ------------------------------------------
 * Recibe envios de los formularios de ficha de propiedad, /vende-o-arrienda y /contacto:
 * 1. Registra el interesado + atribucion de campana (Meta Ads / Google Ads / UTM)
 *    en la pestana `Interesados` del Google Sheet maestro.
 * 2. Si estan configuradas META_PIXEL_ID y META_CAPI_TOKEN, envia el evento Lead
 *    server-side via Meta Conversions API (CAPI) deduplicado con el event_id del navegador.
 * 3. Si estan configuradas TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID,
 *    envia alerta inmediata a la corredora indicando propiedad y campana origen.
 */

function base64UrlEncode(data) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToArrayBuffer(pem) {
  const clean = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s+/g, '');
  const binary = atob(clean);
  const buf = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) buf[i] = binary.charCodeAt(i);
  return buf.buffer;
}

async function sha256Hex(value) {
  const clean = String(value || '').trim().toLowerCase();
  if (!clean) return undefined;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function getGoogleToken(saJsonRaw) {
  const sa = JSON.parse(saJsonRaw);
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(signingInput));
  const assertion = `${signingInput}.${base64UrlEncode(signature)}`;

  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!res.ok) throw new Error(`Google OAuth error ${res.status}`);
  return (await res.json()).access_token;
}

function formatAttributionLabel(attr) {
  if (!attr || typeof attr !== 'object') return 'Web Organico';
  const parts = [];
  if (attr.utm_source) parts.push(attr.utm_source);
  if (attr.utm_medium) parts.push(attr.utm_medium);
  if (attr.utm_campaign) parts.push(attr.utm_campaign);
  if (attr.utm_content) parts.push(attr.utm_content);
  if (parts.length > 0) return parts.join(' / ');
  if (attr.fbclid) return 'meta / fbclid';
  if (attr.gclid) return 'google_ads / gclid';
  return 'Web Organico';
}

async function sendMetaCapiLead(env, request, data) {
  const pixelId = env.META_PIXEL_ID || env.PUBLIC_META_PIXEL_ID;
  const accessToken = env.META_CAPI_TOKEN;
  if (!pixelId || !accessToken) return false;

  const digitsPhone = String(data.telefono || '').replace(/\D+/g, '');
  const normalizedPhone = digitsPhone.length === 9 && digitsPhone.startsWith('9') ? `56${digitsPhone}` : digitsPhone;
  const [hashedEmail, hashedPhone] = await Promise.all([
    sha256Hex(data.email),
    sha256Hex(normalizedPhone),
  ]);

  const userData = {
    client_ip_address: request.headers.get('CF-Connecting-IP') || undefined,
    client_user_agent: request.headers.get('User-Agent') || undefined,
  };
  if (hashedEmail) userData.em = [hashedEmail];
  if (hashedPhone) userData.ph = [hashedPhone];

  const payload = {
    data: [
      {
        event_name: 'Lead',
        event_time: Math.floor(Date.now() / 1000),
        event_id: data.eventId || undefined,
        action_source: 'website',
        event_source_url: data.pageUrl || request.headers.get('Referer') || 'https://eden-propiedades.cl',
        user_data: userData,
        custom_data: {
          content_name: data.propiedadTitulo || data.tipoConsulta,
          content_category: data.propiedadTipo || data.tipoConsulta,
          ...(data.propiedadId ? { content_ids: [data.propiedadId], content_type: 'home_listing' } : {}),
        },
      },
    ],
  };

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  ).catch(() => null);

  return Boolean(res && res.ok);
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const nombre = String(body.nombre || '').trim();
    const telefono = String(body.telefono || '').trim();
    const email = String(body.email || '').trim();
    const tipoConsulta = String(body.tipoConsulta || 'Contacto Web').trim();
    const comuna = String(body.comuna || '').trim();
    const propiedadId = String(body.propiedadId || '').trim();
    const propiedadTitulo = String(body.propiedadTitulo || '').trim();
    const propiedadTipo = String(body.propiedadTipo || '').trim();
    const mensaje = String(body.mensaje || '').trim();
    const pageUrl = String(body.pageUrl || '').trim();
    const eventId = String(body.eventId || '').trim();
    const attribution = body.attribution || {};
    const origenCampana = formatAttributionLabel(attribution);

    if (!nombre || (!telefono && !email)) {
      return new Response(JSON.stringify({ ok: false, error: 'Ingresa tu nombre y teléfono o correo.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const fecha = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let savedToSheet = false;

    if (env.GOOGLE_SHEET_ID && env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      const token = await getGoogleToken(env.GOOGLE_SERVICE_ACCOUNT_JSON);
      const tab = env.GOOGLE_LEADS_TAB || 'Interesados';
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(env.GOOGLE_SHEET_ID)}/values/${encodeURIComponent(`${tab}!A:N`)}:append?valueInputOption=USER_ENTERED`;
      const propRef = propiedadId
        ? `${propiedadId}${propiedadTitulo ? ` - ${propiedadTitulo}` : ''}`
        : propiedadTipo || 'Consulta Web';
      const notaResumen = `[${origenCampana}] ${mensaje}${email ? ` | Email: ${email}` : ''}`;

      const row = [
        fecha,
        nombre,
        telefono || email,
        tipoConsulta.toLowerCase().includes('captaci') || Boolean(propiedadId) ? 'Alta' : 'Media',
        tipoConsulta,
        propRef,
        comuna,
        '',
        'Por definir',
        '',
        notaResumen,
        '',
        'Nuevo',
        '',
      ];
      const sheetRes = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [row] }),
      });
      savedToSheet = sheetRes.ok;
    }

    const capiSent = await sendMetaCapiLead(env, request, {
      telefono,
      email,
      tipoConsulta,
      propiedadId,
      propiedadTitulo,
      propiedadTipo,
      pageUrl,
      eventId,
    });

    if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      const text = [
        'Nuevo contacto desde eden-propiedades.cl',
        `• Origen / Campaña: ${origenCampana}`,
        `• Tipo: ${tipoConsulta}`,
        propiedadTitulo ? `• Propiedad: ${propiedadTitulo}` : null,
        `• Nombre: ${nombre}`,
        `• Teléfono: ${telefono || '-'}`,
        email ? `• Correo: ${email}` : null,
        comuna ? `• Comuna: ${comuna}` : null,
        `• Mensaje: ${mensaje || '-'}`,
      ]
        .filter(Boolean)
        .join('\n');

      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }),
      }).catch(() => {});
    }

    return new Response(JSON.stringify({ ok: true, savedToSheet, capiSent }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: 'Error procesando solicitud.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

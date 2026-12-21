/**
 * CLOUDFLARE PAGES FUNCTION — /api/lead
 * -------------------------------------
 * Recibe envios de los formularios /vende-o-arrienda y /contacto:
 * 1. Si estan configuradas GOOGLE_SHEET_ID y GOOGLE_SERVICE_ACCOUNT_JSON,
 *    registra el interesado directamente en la pestana `Leads_Interesados`.
 * 2. Si estan configuradas TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID,
 *    envia una alerta instantanea gratuita a la corredora.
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

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const nombre = String(body.nombre || '').trim();
    const telefono = String(body.telefono || '').trim();
    const email = String(body.email || '').trim();
    const tipoConsulta = String(body.tipoConsulta || 'Contacto Web').trim();
    const comuna = String(body.comuna || '').trim();
    const propiedadTipo = String(body.propiedadTipo || '').trim();
    const mensaje = String(body.mensaje || '').trim();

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
      const tab = env.GOOGLE_LEADS_TAB || 'Leads_Interesados';
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(env.GOOGLE_SHEET_ID)}/values/${encodeURIComponent(`${tab}!A:N`)}:append?valueInputOption=USER_ENTERED`;
      const row = [
        fecha,
        nombre,
        telefono || email,
        tipoConsulta.toLowerCase().includes('captaci') ? 'Alta' : 'Media',
        tipoConsulta,
        propiedadTipo || 'Consulta Web',
        comuna,
        '',
        'Por definir',
        '',
        `[Web] ${mensaje}${email ? ` | Email: ${email}` : ''}`,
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

    if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      const text = `🏡 Nuevo contacto desde eden-propiedades.cl\n• Tipo: ${tipoConsulta}\n• Nombre: ${nombre}\n• Teléfono: ${telefono || '-'}\n• Correo: ${email || '-'}\n• Comuna: ${comuna || '-'}\n• Mensaje: ${mensaje || '-'}`;
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }),
      }).catch(() => {});
    }

    return new Response(JSON.stringify({ ok: true, savedToSheet }), {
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

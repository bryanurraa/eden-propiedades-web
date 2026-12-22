/**
 * SINCRONIZADOR UNIFICADO: GOOGLE SHEETS + GOOGLE DRIVE -> WEB (GitHub Pages o Cloudflare R2)
 * -------------------------------------------------------------------------------------------
 * Ejecutado automaticamente por GitHub Actions (cada 30 min o al pulsar "Publicar" en Sheets)
 * o localmente con `npm run sync:google`.
 *
 * - Si DATA_SOURCE !== 'google': no hace nada (la web sigue usando properties.seed.json).
 * - Si DATA_SOURCE === 'google':
 *   1. Lee la pestana `Propiedades` desde Google Sheets (descartando columnas privadas).
 *   2. Si existe GOOGLE_DRIVE_ROOT_FOLDER_ID:
 *      a) Lee `00_Sitio_Web_Portadas/` (hero, nosotros, logo y subcarpeta zonas/) -> `src/data/site-media.json`.
 *      b) Lee `Fotos_Propiedades/EDEN-XXX/`, optimiza a WebP ligero (usando cache por md5Checksum)
 *         y publica en `public/media/` (Opcion A: GitHub Pages) o Cloudflare R2 (Opcion B: Produccion).
 *   3. Guarda `src/data/properties.live.json` y `src/data/media-manifest.json` para Astro.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function loadDotEnv() {
  const envFile = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

loadDotEnv();

const DATA_SOURCE = (process.env.DATA_SOURCE || 'seed').toLowerCase();
if (DATA_SOURCE !== 'google') {
  console.log(`[sync-from-google] DATA_SOURCE=${DATA_SOURCE} -> omitido (la web usara properties.seed.json).`);
  process.exit(0);
}

const {
  GOOGLE_SHEET_ID,
  GOOGLE_SHEET_TAB = 'Propiedades',
  GOOGLE_SHEET_CSV_URL,
  GOOGLE_API_KEY,
  GOOGLE_SERVICE_ACCOUNT_JSON,
  GOOGLE_DRIVE_ROOT_FOLDER_ID,
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME = 'eden-propiedades-media',
  R2_PUBLIC_URL = '',
} = process.env;

const useR2 = Boolean(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_PUBLIC_URL);
const cacheRoot = path.resolve(process.cwd(), '.drive-cache');
const cacheIndexFile = path.join(cacheRoot, 'md5-index.json');
const outMediaDir = path.resolve(process.cwd(), 'public', 'media');
const outSiteMediaDir = path.resolve(process.cwd(), 'public', 'images', 'drive');

fs.mkdirSync(cacheRoot, { recursive: true });
fs.mkdirSync(outSiteMediaDir, { recursive: true });
if (!useR2) fs.mkdirSync(outMediaDir, { recursive: true });

let sharpMod = null;
try {
  const imported = await import('sharp');
  sharpMod = imported.default || imported;
  console.log('[sync-from-google] Optimizador sharp activo (conversion automatica a WebP).');
} catch {
  console.log('[sync-from-google] sharp no disponible en este entorno; se copiaran imagenes originales.');
}

async function optimizeImageBuffer(buf, origName) {
  const origExt = path.extname(origName).toLowerCase() || '.jpg';
  const baseName = path.basename(origName, origExt).replace(/[^a-zA-Z0-9._-]/g, '_');
  if (sharpMod && !/\.svg$/i.test(origExt)) {
    try {
      const isLogo = /^logo$/i.test(baseName);
      let pipeline = sharpMod(buf).rotate();
      if (!isLogo) {
        pipeline = pipeline.resize({ width: 1440, withoutEnlargement: true });
      }
      const outBuf = await pipeline.webp({ quality: isLogo ? 90 : 80 }).toBuffer();
      return { buf: outBuf, filename: `${baseName}.webp`, contentType: 'image/webp' };
    } catch {
      // Fallback al buffer original si el formato no es soportado
    }
  }
  const mime = origExt === '.png' ? 'image/png' : origExt === '.webp' ? 'image/webp' : 'image/jpeg';
  return { buf, filename: `${baseName}${origExt}`, contentType: mime };
}

async function getGoogleAccessToken() {
  if (!GOOGLE_SERVICE_ACCOUNT_JSON) return null;
  const sa = JSON.parse(GOOGLE_SERVICE_ACCOUNT_JSON);
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/drive.readonly',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  ).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const assertion = `${header}.${payload}.${signer.sign(sa.private_key, 'base64url')}`;
  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!res.ok) throw new Error(`Error OAuth Google (${res.status}): ${await res.text()}`);
  return (await res.json()).access_token;
}

function hmac(key, data, enc) {
  return crypto.createHmac('sha256', key).update(data).digest(enc);
}
function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function uploadToR2(objectKey, bodyBuffer, contentType) {
  const host = `${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${R2_BUCKET_NAME}/${objectKey.split('/').map(encodeURIComponent).join('/')}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(bodyBuffer);
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = `PUT\n${canonicalUri}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256Hex(canonicalRequest)}`;
  const kDate = hmac(`AWS4${R2_SECRET_ACCESS_KEY}`, dateStamp);
  const kSigning = hmac(hmac(hmac(kDate, 'auto'), 's3'), 'aws4_request');
  const signature = hmac(kSigning, stringToSign, 'hex');

  const res = await fetch(`https://${host}${canonicalUri}`, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      'Cache-Control': 'public, max-age=31536000, immutable',
      Authorization: `AWS4-HMAC-SHA256 Credential=${R2_ACCESS_KEY_ID}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    body: bodyBuffer,
  });
  if (!res.ok) throw new Error(`R2 upload failed (${res.status}) for ${objectKey}`);
}

async function driveList(token, q) {
  const files = [];
  let pageToken = '';
  do {
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=nextPageToken,files(id,name,mimeType,md5Checksum)&orderBy=name&pageSize=200${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Drive list failed (${res.status}): ${await res.text()}`);
    const data = await res.json();
    files.push(...(data.files || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return files;
}

async function driveDownloadCached(token, file, cacheIndex) {
  const cached = cacheIndex[file.id];
  const cachedFile = cached ? path.join(cacheRoot, cached.relPath) : null;
  if (cached && file.md5Checksum && cached.md5 === file.md5Checksum && cachedFile && fs.existsSync(cachedFile)) {
    return {
      buf: fs.readFileSync(cachedFile),
      filename: cached.filename,
      contentType: cached.contentType,
      fromCache: true,
    };
  }
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Drive download failed (${res.status}) for ${file.name}`);
  const rawBuf = Buffer.from(await res.arrayBuffer());
  const optimized = await optimizeImageBuffer(rawBuf, file.name);
  const relPath = `files/${file.id}_${optimized.filename}`;
  const destCache = path.join(cacheRoot, relPath);
  fs.mkdirSync(path.dirname(destCache), { recursive: true });
  fs.writeFileSync(destCache, optimized.buf);
  cacheIndex[file.id] = {
    md5: file.md5Checksum || '',
    relPath,
    filename: optimized.filename,
    contentType: optimized.contentType,
  };
  return { ...optimized, fromCache: false };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQ) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = []; cell = '';
    } else cell += ch;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

function slugify(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function parseNum(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/[^\d.,-]/g, '').trim();
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseCoords(raw) {
  if (!raw) return null;
  const parts = String(raw).split(',').map((p) => Number(p.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return { lat: Number(parts[0].toFixed(4)), lng: Number(parts[1].toFixed(4)) };
  }
  return null;
}

async function fetchSheetRows(token) {
  if (GOOGLE_SHEET_ID && token) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(GOOGLE_SHEET_ID)}/values/${encodeURIComponent(`${GOOGLE_SHEET_TAB}!A1:AB500`)}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Sheets API error (${res.status}): ${await res.text()}`);
    return (await res.json()).values || [];
  }
  if (GOOGLE_SHEET_ID && GOOGLE_API_KEY) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(GOOGLE_SHEET_ID)}/values/${encodeURIComponent(`${GOOGLE_SHEET_TAB}!A1:AB500`)}?key=${encodeURIComponent(GOOGLE_API_KEY)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Sheets API Key error (${res.status})`);
    return (await res.json()).values || [];
  }
  if (GOOGLE_SHEET_CSV_URL) {
    const res = await fetch(GOOGLE_SHEET_CSV_URL);
    if (!res.ok) throw new Error(`Sheets CSV error (${res.status})`);
    return parseCsv((await res.text()).replace(/^\uFEFF/, ''));
  }
  return null;
}

async function syncDriveMedia(token) {
  const manifest = {};
  const siteMedia = { hero: '', nosotros: '', logo: '', zonas: {} };

  if (!token || !GOOGLE_DRIVE_ROOT_FOLDER_ID) {
    console.log('[sync-from-google] Sin GOOGLE_DRIVE_ROOT_FOLDER_ID o Service Account; se omiten fotos de Drive.');
    return { manifest, siteMedia };
  }

  const cacheIndex = fs.existsSync(cacheIndexFile)
    ? JSON.parse(fs.readFileSync(cacheIndexFile, 'utf8'))
    : {};

  const topFolders = await driveList(
    token,
    `'${GOOGLE_DRIVE_ROOT_FOLDER_ID}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );

  // 1) Carpeta institucional 00_Sitio_Web_Portadas
  const portadasFolder = topFolders.find((f) => /00_sitio_web_portadas/i.test(f.name));
  if (portadasFolder) {
    const portadaFiles = await driveList(
      token,
      `'${portadasFolder.id}' in parents and mimeType contains 'image/' and trashed = false`
    );
    for (const img of portadaFiles) {
      const lower = img.name.toLowerCase();
      const data = await driveDownloadCached(token, img, cacheIndex);
      let publicPath = '';
      if (useR2) {
        const key = `sitio/${data.filename}`;
        if (!data.fromCache) await uploadToR2(key, data.buf, data.contentType);
        publicPath = `${R2_PUBLIC_URL.replace(/\/$/, '')}/${key}`;
      } else {
        fs.writeFileSync(path.join(outSiteMediaDir, data.filename), data.buf);
        publicPath = `/images/drive/${data.filename}`;
      }
      if (lower.startsWith('hero')) siteMedia.hero = publicPath;
      else if (lower.startsWith('nosotros')) siteMedia.nosotros = publicPath;
      else if (lower.startsWith('logo')) siteMedia.logo = publicPath;
    }

    // Subcarpeta opcional zonas/
    const subPortadas = await driveList(
      token,
      `'${portadasFolder.id}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
    );
    const zonasFolder = subPortadas.find((f) => /^zonas$/i.test(f.name));
    if (zonasFolder) {
      const zonaImgs = await driveList(
        token,
        `'${zonasFolder.id}' in parents and mimeType contains 'image/' and trashed = false`
      );
      for (const img of zonaImgs) {
        const zoneKey = path.basename(img.name, path.extname(img.name)).toLowerCase();
        const data = await driveDownloadCached(token, img, cacheIndex);
        if (useR2) {
          const key = `sitio/zonas/${data.filename}`;
          if (!data.fromCache) await uploadToR2(key, data.buf, data.contentType);
          siteMedia.zonas[zoneKey] = `${R2_PUBLIC_URL.replace(/\/$/, '')}/${key}`;
        } else {
          const zDir = path.join(outSiteMediaDir, 'zonas');
          fs.mkdirSync(zDir, { recursive: true });
          fs.writeFileSync(path.join(zDir, data.filename), data.buf);
          siteMedia.zonas[zoneKey] = `/images/drive/zonas/${data.filename}`;
        }
      }
    }
    console.log('[sync-from-google] 00_Sitio_Web_Portadas sincronizada:', siteMedia);
  }

  // 2) Carpeta Fotos_Propiedades (o carpetas EDEN-XXX directo bajo la raiz)
  const fotosRoot = topFolders.find((f) => /fotos_propiedades/i.test(f.name));
  const propFolders = fotosRoot
    ? await driveList(token, `'${fotosRoot.id}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`)
    : topFolders.filter((f) => !/00_sitio_web_portadas/i.test(f.name));

  let downloaded = 0;
  let reused = 0;

  for (const pf of propFolders) {
    const imgs = await driveList(
      token,
      `'${pf.id}' in parents and mimeType contains 'image/' and trashed = false`
    );
    // Orden alfabetico (01_portada siempre primero!)
    imgs.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
    const urls = [];
    for (const img of imgs) {
      const data = await driveDownloadCached(token, img, cacheIndex);
      if (data.fromCache) reused++;
      else downloaded++;

      if (useR2) {
        const key = `propiedades/${pf.name}/${data.filename}`;
        if (!data.fromCache) await uploadToR2(key, data.buf, data.contentType);
        urls.push(`${R2_PUBLIC_URL.replace(/\/$/, '')}/${key}`);
      } else {
        const propOutDir = path.join(outMediaDir, pf.name);
        fs.mkdirSync(propOutDir, { recursive: true });
        fs.writeFileSync(path.join(propOutDir, data.filename), data.buf);
        urls.push(`/media/${pf.name}/${data.filename}`);
      }
    }
    if (urls.length > 0) manifest[pf.name] = urls;
  }

  fs.writeFileSync(cacheIndexFile, JSON.stringify(cacheIndex, null, 2), 'utf8');
  console.log(`[sync-from-google] Fotos_Propiedades: ${Object.keys(manifest).length} carpetas (${downloaded} nuevas/actualizadas, ${reused} desde cache).`);
  return { manifest, siteMedia };
}

async function main() {
  const token = await getGoogleAccessToken();
  const rows = await fetchSheetRows(token);
  if (!rows || rows.length < 2) {
    // Se detiene la publicacion y sigue en linea la version anterior: el respaldo mostraria propiedades ya vendidas
    throw new Error('Google Sheets no devolvio propiedades.');
  }

  const { manifest, siteMedia } = await syncDriveMedia(token);

  // Cargar seed solo como respaldo de fotos para propiedades que aun no tengan carpeta subida a Drive
  const seedPath = path.resolve(process.cwd(), 'src/data/properties.seed.json');
  const seedById = fs.existsSync(seedPath)
    ? Object.fromEntries(JSON.parse(fs.readFileSync(seedPath, 'utf8')).map((p) => [p.id, p]))
    : {};

  const headers = rows[0].map((h) => String(h || '').trim());
  const idx = (name) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
  const get = (r, name) => {
    const i = idx(name);
    return i >= 0 && i < r.length ? String(r[i] ?? '').trim() : '';
  };

  // NOTA DE SEGURIDAD: Direccion_Exacta_Privada y Notas_Internas_NO_COMPARTIR se ignoran intencionalmente.
  const properties = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const id = get(r, 'ID');
    const titulo = get(r, 'Titulo');
    if (!id || !titulo) continue;

    const estado = get(r, 'Estado') || 'Disponible';
    if (!['Disponible', 'Reservada'].includes(estado)) continue;

    const operacion = ['Venta', 'Arriendo', 'Arriendo Temporada'].includes(get(r, 'Operacion'))
      ? get(r, 'Operacion')
      : 'Venta';
    const moneda = get(r, 'Moneda').toUpperCase() === 'CLP' ? 'CLP' : 'UF';
    const carpeta = get(r, 'Carpeta_Fotos_Drive') || id;

    const driveFotos = manifest[carpeta] || [];
    const fallbackFotos = seedById[id]?.fotos || [];
    const fotos = driveFotos.length > 0 ? driveFotos : fallbackFotos;

    const slugAntiguo = get(r, 'Slug_Antiguo_Web');
    const slugFromOld = slugAntiguo.replace(/^\/?property\//i, '').replace(/^\/+|\/+$/g, '');
    const slug = slugFromOld || slugify(`${titulo}-${id}`);

    const descripcion = get(r, 'Descripcion_Comercial');
    const lowerDesc = `${titulo} ${descripcion}`.toLowerCase();
    const modalidadLegal =
      get(r, 'Modalidad_Legal') ||
      (/cesi[oó]n\s+de\s+derechos/.test(lowerDesc)
        ? 'Cesión de derechos'
        : /rol\s+propio/.test(lowerDesc)
          ? 'Rol propio'
          : '');

    const sector = get(r, 'Sector')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !/^\d{1,5}$/.test(s))
      .join(', ');

    properties.push({
      id,
      slug,
      slugAntiguo: slugAntiguo || undefined,
      estado,
      operacion,
      tipo: get(r, 'Tipo') || 'Casa',
      titulo,
      comuna: get(r, 'Comuna') || 'Papudo',
      sector,
      precio: parseNum(get(r, 'Precio')) || 0,
      moneda,
      precioUnidad: operacion === 'Arriendo Temporada' ? 'por noche' : operacion === 'Arriendo' ? 'mensual' : '',
      gastosComunesClp: parseNum(get(r, 'Gastos_Comunes_CLP')),
      contribucionesClp: parseNum(get(r, 'Contribuciones_CLP')),
      m2Construidos: parseNum(get(r, 'M2_Construidos')),
      m2Terreno: parseNum(get(r, 'M2_Terreno')),
      dormitorios: parseNum(get(r, 'Dormitorios')),
      banos: parseNum(get(r, 'Banos')),
      estacionamientos: parseNum(get(r, 'Estacionamientos')),
      caracteristicas: get(r, 'Caracteristicas').split(',').map((s) => s.trim()).filter(Boolean),
      mascotas: get(r, 'Mascotas'),
      disponibleDesde: get(r, 'Disponible_Desde') || 'Inmediata',
      descripcion,
      carpetaFotosDrive: carpeta,
      fotoPortada: fotos[0] || siteMedia.hero || '/images/hero-papudo.jpg',
      fotos: fotos.length > 0 ? fotos : [siteMedia.hero || '/images/hero-papudo.jpg'],
      coordenadas: parseCoords(get(r, 'Coordenadas_Referenciales')),
      observacionesPublicas: get(r, 'Observaciones_Publicas'),
      modalidadLegal,
      destacada: /^s[ií]|true|1$/i.test(get(r, 'Destacada')),
      fechaPublicacion: get(r, 'Fecha_Publicacion') || seedById[id]?.fechaPublicacion || new Date().toISOString().slice(0, 10),
    });
  }

  fs.writeFileSync(path.resolve(process.cwd(), 'src/data/properties.live.json'), JSON.stringify(properties, null, 2), 'utf8');
  fs.writeFileSync(path.resolve(process.cwd(), 'src/data/media-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  fs.writeFileSync(path.resolve(process.cwd(), 'src/data/site-media.json'), JSON.stringify(siteMedia, null, 2), 'utf8');
  console.log(`[sync-from-google] Listo: ${properties.length} propiedades activas listas para compilar.`);
}

main().catch((err) => {
  console.error('[sync-from-google] ERROR:', err);
  process.exit(1);
});

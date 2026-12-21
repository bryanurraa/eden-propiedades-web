/**
 * SINCRONIZADOR GOOGLE DRIVE -> CLOUDFLARE R2 (SIN HOTLINKING DE DRIVE)
 * ---------------------------------------------------------------------
 * Lee la carpeta raiz `Fotos Eden Propiedades` en Google Drive (subcarpetas EDEN-001, EDEN-002...),
 * descarga cada imagen mediante la API oficial de Google Drive, la sube a Cloudflare R2
 * (0 USD de egress) y genera `src/data/media-manifest.json` para que Astro sirva URLs rapidas.
 *
 * Uso:
 *   npm run sync:drive-r2
 * Requiere variables en .env:
 *   GOOGLE_SERVICE_ACCOUNT_JSON, GOOGLE_DRIVE_ROOT_FOLDER_ID,
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME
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

const {
  GOOGLE_SERVICE_ACCOUNT_JSON,
  GOOGLE_DRIVE_ROOT_FOLDER_ID,
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME = 'eden-propiedades-media',
} = process.env;

if (!GOOGLE_SERVICE_ACCOUNT_JSON || !GOOGLE_DRIVE_ROOT_FOLDER_ID || !R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
  console.error('Faltan variables de entorno requeridas en .env (ver .env.example).');
  process.exit(1);
}

async function getGoogleToken() {
  const sa = JSON.parse(GOOGLE_SERVICE_ACCOUNT_JSON);
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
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
  if (!res.ok) throw new Error(`Google Auth error ${res.status}`);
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
  const kRegion = hmac(kDate, 'auto');
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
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
  if (!res.ok) {
    throw new Error(`R2 upload failed (${res.status}) for ${objectKey}: ${await res.text()}`);
  }
}

async function listDriveFiles(token, q) {
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,md5Checksum)&orderBy=name&pageSize=200`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Drive list failed ${res.status}`);
  return (await res.json()).files || [];
}

async function main() {
  const token = await getGoogleToken();
  const folders = await listDriveFiles(
    token,
    `'${GOOGLE_DRIVE_ROOT_FOLDER_ID}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );

  const manifest = {};
  for (const folder of folders) {
    const images = await listDriveFiles(
      token,
      `'${folder.id}' in parents and mimeType contains 'image/' and trashed = false`
    );
    const keys = [];
    for (const img of images) {
      const safeName = img.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const key = `propiedades/${folder.name}/${safeName}`;
      const dl = await fetch(`https://www.googleapis.com/drive/v3/files/${img.id}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!dl.ok) continue;
      const buf = Buffer.from(await dl.arrayBuffer());
      await uploadToR2(key, buf, img.mimeType || 'image/jpeg');
      keys.push(key);
      console.log(`Synced ${key} (${Math.round(buf.length / 1024)} KB)`);
    }
    if (keys.length > 0) manifest[folder.name] = keys;
  }

  const outPath = path.resolve(process.cwd(), 'src/data/media-manifest.json');
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Listo: ${Object.keys(manifest).length} carpetas sincronizadas en ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

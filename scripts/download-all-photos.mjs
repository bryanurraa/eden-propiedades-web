/**
 * RESPALDO FISICO DE TODAS LAS FOTOGRAFIAS DESDE WORDPRESS
 * --------------------------------------------------------
 * Descarga todas las fotos originales de `src/data/properties.seed.json`
 * ordenadas en carpetas `media_migrada/EDEN-001/01_portada.jpg`, `02.jpg`, ...
 * listas para arrastrar a Google Drive (`Fotos Eden Propiedades`) y subir a Cloudflare R2.
 *
 * Uso: npm run download:photos
 */

import fs from 'node:fs';
import path from 'node:path';

const projectDir = process.cwd();
const seedPath = path.join(projectDir, 'src', 'data', 'properties.seed.json');
const outRoot = path.join(projectDir, 'media_migrada');

const props = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
fs.mkdirSync(outRoot, { recursive: true });

const tasks = [];
for (const p of props) {
  const folder = path.join(outRoot, p.carpetaFotosDrive || p.id);
  fs.mkdirSync(folder, { recursive: true });
  const urls = (p.fotosOriginales && p.fotosOriginales.length > 0) ? p.fotosOriginales : (p.fotos || []);
  urls.forEach((url, idx) => {
    const extMatch = url.split('?')[0].match(/\.(jpg|jpeg|png|webp|avif)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
    const num = String(idx + 1).padStart(2, '0');
    const filename = idx === 0 ? `01_portada.${ext}` : `${num}.${ext}`;
    tasks.push({ propId: p.id, url, dest: path.join(folder, filename) });
  });
}

console.log(`Descargando ${tasks.length} fotografías en ${props.length} carpetas dentro de media_migrada/...`);

let ok = 0;
let skipped = 0;
let failed = 0;
let cursor = 0;
const CONCURRENCY = 10;

async function worker() {
  while (cursor < tasks.length) {
    const t = tasks[cursor++];
    if (fs.existsSync(t.dest) && fs.statSync(t.dest).size > 1000) {
      skipped++;
      continue;
    }
    try {
      const res = await fetch(t.url, { headers: { 'User-Agent': 'EdenPropiedadesBackup/1.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(t.dest, buf);
      ok++;
    } catch (err) {
      failed++;
      console.warn(`FAIL ${t.propId}: ${t.url} -> ${err.message}`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
console.log(`Listo: ${ok} descargadas, ${skipped} ya existían, ${failed} fallidas. Total carpetas: ${props.length}.`);

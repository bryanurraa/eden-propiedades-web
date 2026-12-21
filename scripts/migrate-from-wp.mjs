/**
 * SCRIPT DE EXTRACCION / MIGRACION DESDE WORDPRESS (eden-propiedades.cl)
 * ----------------------------------------------------------------------
 * Permite volver a descargar en cualquier momento las propiedades y URLs
 * de fotos del WordPress actual via API REST (`/wp-json/wp/v2/properties`)
 * para actualizar `src/data/properties.seed.json` o `data/propiedades_migradas_para_sheets.csv`.
 *
 * Uso: npm run sync:wp
 */

import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://eden-propiedades.cl';

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'EdenPropiedadesMigrator/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`);
  return res.json();
}

async function main() {
  console.log('Consultando WordPress REST API de eden-propiedades.cl...');
  const [props, types, statuses, cities, features] = await Promise.all([
    fetchJson(`${BASE}/wp-json/wp/v2/properties?per_page=100`),
    fetchJson(`${BASE}/wp-json/wp/v2/property_type?per_page=100`),
    fetchJson(`${BASE}/wp-json/wp/v2/property_status?per_page=100`),
    fetchJson(`${BASE}/wp-json/wp/v2/property_city?per_page=100`),
    fetchJson(`${BASE}/wp-json/wp/v2/property_feature?per_page=100`),
  ]);

  const ids = new Set();
  for (const p of props) {
    if (p.featured_media) ids.add(Number(p.featured_media));
    for (const i of p.property_meta?.fave_property_images || []) {
      const n = Number(i);
      if (n > 0) ids.add(n);
    }
  }
  const idList = [...ids].sort((a, b) => a - b);
  const media = {};
  for (let i = 0; i < idList.length; i += 60) {
    const chunk = idList.slice(i, i + 60).join(',');
    const batch = await fetchJson(
      `${BASE}/wp-json/wp/v2/media?include=${chunk}&per_page=100&_fields=id,source_url,media_details`
    );
    for (const m of batch) {
      media[m.id] =
        m.media_details?.sizes?.large?.source_url ||
        m.media_details?.sizes?.medium_large?.source_url ||
        m.source_url;
    }
  }

  const outDir = path.resolve(process.cwd(), 'data/wp-raw-backup');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'properties.json'), JSON.stringify(props, null, 2));
  fs.writeFileSync(path.join(outDir, 'taxonomies.json'), JSON.stringify({ types, statuses, cities, features }, null, 2));
  fs.writeFileSync(path.join(outDir, 'media.json'), JSON.stringify(media, null, 2));
  console.log(`Respaldo completo guardado en ${outDir}: ${props.length} propiedades y ${Object.keys(media).length} fotos.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

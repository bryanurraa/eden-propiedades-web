import type { APIRoute } from 'astro';
import { SITE, withBase } from '../../config/site';
import { parseCommercialDescription } from '../../lib/formatDescription';
import { getProperties } from '../../lib/properties';
import { formatPrimaryPrice, getUfValue } from '../../lib/uf';

function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function mapPropertyType(tipo: string): string {
  const t = tipo.toLowerCase();
  if (t.includes('casa')) return 'house';
  if (t.includes('departamento') || t.includes('depto')) return 'apartment';
  if (t.includes('parcela') || t.includes('terreno') || t.includes('sitio') || t.includes('campo')) return 'land';
  return 'other';
}

function mapRegionForComuna(comuna: string): string {
  const c = comuna.toLowerCase();
  if (['buin', 'san miguel', 'quinta normal', 'estación central', 'estacion central', 'santiago'].includes(c)) {
    return 'Región Metropolitana';
  }
  if (['paredones'].includes(c)) return "Región de O'Higgins";
  if (['san javier'].includes(c)) return 'Región del Maule';
  if (['los muermos'].includes(c)) return 'Región de Los Lagos';
  return 'Región de Valparaíso';
}

function toAbsoluteUrl(pathOrUrl: string, siteOrigin: string): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return new URL(withBase(pathOrUrl), siteOrigin).toString();
}

export const GET: APIRoute = async ({ site }) => {
  const [properties, uf] = await Promise.all([getProperties(), getUfValue()]);
  const siteOrigin = (site?.toString() || SITE.url).replace(/\/$/, '');

  const headers = [
    'home_listing_id',
    'name',
    'description',
    'availability',
    'listing_type',
    'url',
    'price',
    'address.addr1',
    'address.city',
    'address.region',
    'address.country',
    'latitude',
    'longitude',
    'neighborhood',
    'property_type',
    'num_beds',
    'num_baths',
    'area_size',
    'area_unit',
    'image[0].url',
    'image[1].url',
    'image[2].url',
  ];

  const rows: string[] = [headers.join(',')];

  for (const p of properties) {
    if (!p.precio || p.precio <= 0) continue;

    const priceClp = p.moneda === 'UF' ? Math.round(p.precio * uf.valor) : Math.round(p.precio);
    const isRent = p.operacion.toLowerCase().startsWith('arriendo');
    const availability =
      p.estado === 'Reservada'
        ? 'sale_pending'
        : isRent
          ? 'for_rent'
          : 'for_sale';
    const listingType = isRent ? 'for_rent_by_agent' : 'for_sale_by_agent';

    const blocks = parseCommercialDescription(p.descripcion);
    const cleanText = blocks
      .map((b) => (b.type === 'list' ? b.items.join(', ') : b.text))
      .join(' ');
    const safeDesc = Array.from(cleanText).slice(0, 460).join('').trim();

    const priceLabel = formatPrimaryPrice(p.precio, p.moneda, p.precioUnidad);
    const description =
      safeDesc ||
      `${p.operacion} de ${p.tipo} en ${p.comuna}${p.sector ? `, ${p.sector}` : ''}. Valor publicado: ${priceLabel}.`;

    const addr1 = p.sector
      ? /^sector\s+/i.test(p.sector)
        ? p.sector
        : `Sector ${p.sector}`
      : p.comuna;

    const fotos = (p.fotos.length > 0 ? p.fotos : [p.fotoPortada])
      .filter(Boolean)
      .slice(0, 3)
      .map((f) => toAbsoluteUrl(f, siteOrigin));

    const lat = p.coordenadas?.lat ?? SITE.officeCoords.lat;
    const lng = p.coordenadas?.lng ?? SITE.officeCoords.lng;
    const areaM2 = p.m2Construidos ?? p.m2Terreno ?? '';

    const values = [
      p.id,
      p.titulo,
      description,
      availability,
      listingType,
      toAbsoluteUrl(`/propiedad/${p.slug}`, siteOrigin),
      `${priceClp} CLP`,
      addr1,
      p.comuna,
      mapRegionForComuna(p.comuna),
      'CL',
      lat,
      lng,
      p.sector || p.comuna,
      mapPropertyType(p.tipo),
      p.dormitorios ?? '',
      p.banos ?? '',
      areaM2,
      areaM2 ? 'sq_m' : '',
      fotos[0] || '',
      fotos[1] || '',
      fotos[2] || '',
    ];

    rows.push(values.map(csvEscape).join(','));
  }

  return new Response(rows.join('\n') + '\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
};

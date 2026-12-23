import fs from 'node:fs';
import path from 'node:path';
import seedProperties from '../data/properties.seed.json';
import { buildWhatsAppUrl, publicUrl } from '../config/site';
import { listPlaces } from './filters';
import { loadPropertiesFromGoogleSheets } from './sheets';
import { getSiteMedia } from './siteMedia';
import { formatPrimaryPrice } from './uf';
import type { Property } from './types';

let cachedProperties: Property[] | null = null;

/**
 * Valida que las coordenadas correspondan a territorio chileno continental
 * (descarta coordenadas por defecto de plantillas antiguas como Miami 25.68, -80.43).
 */
export function sanitizeChileCoords(
  coords: { lat: number; lng: number } | null | undefined
): { lat: number; lng: number } | null {
  if (!coords) return null;
  const { lat, lng } = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -56.5 || lat > -17.0 || lng < -76.5 || lng > -66.0) return null;
  return { lat, lng };
}

function sanitizePropertiesList(list: Property[]): Property[] {
  return list.map((p) => ({
    ...p,
    coordenadas: sanitizeChileCoords(p.coordenadas),
  }));
}

function readMediaManifest(): Record<string, string[]> {
  try {
    const manifestPath = path.resolve(process.cwd(), 'src/data/media-manifest.json');
    if (fs.existsSync(manifestPath)) {
      return JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, string[]>;
    }
  } catch {
    // Sin manifest R2 aun; se mantienen fotos de origen
  }
  return {};
}

/**
 * Carga el inventario activo de propiedades:
 * - Si DATA_SOURCE=google y existen credenciales/URL en .env, lee directo desde Google Sheets.
 * - Si Google falla, la publicacion se detiene y sigue en linea la version anterior: el catalogo migrado
 *   (`properties.seed.json`) tiene todo como disponible y haria reaparecer propiedades vendidas o arrendadas.
 * - Sin DATA_SOURCE=google (pruebas en el computador) usa el catalogo migrado.
 */
export async function getProperties(): Promise<Property[]> {
  if (cachedProperties) return cachedProperties;

  const source = (process.env.DATA_SOURCE || 'seed').toLowerCase();
  const manifest = readMediaManifest();

  // Si `npm run sync:google` ya sincronizo Google Sheets + Drive, leemos directo el snapshot vivo
  const liveFile = path.resolve(process.cwd(), 'src/data/properties.live.json');
  if (source === 'google' && fs.existsSync(liveFile)) {
    try {
      const liveProps = JSON.parse(fs.readFileSync(liveFile, 'utf8')) as Property[];
      if (Array.isArray(liveProps) && liveProps.length > 0) {
        cachedProperties = sanitizePropertiesList(liveProps);
        return cachedProperties;
      }
    } catch (err) {
      console.warn('[Eden] Error leyendo properties.live.json:', err);
    }
  }

  if (source === 'google') {
    const fromSheets = await loadPropertiesFromGoogleSheets(manifest);
    if (!fromSheets?.length) throw new Error('[Eden] DATA_SOURCE=google sin credenciales o sin propiedades publicables: no se publica.');
    cachedProperties = sanitizePropertiesList(fromSheets);
    return cachedProperties;
  }

  const r2PublicUrl = process.env.R2_PUBLIC_URL?.trim() || '';
  cachedProperties = sanitizePropertiesList(
    (seedProperties as Property[])
      .filter((p) => p.estado === 'Disponible' || p.estado === 'Reservada')
      .map((p) => {
        const r2Fotos = manifest[p.carpetaFotosDrive];
        if (r2Fotos && r2Fotos.length > 0 && r2PublicUrl) {
          const resolved = r2Fotos.map((f) =>
            /^https?:\/\//i.test(f) ? f : `${r2PublicUrl.replace(/\/$/, '')}/${f.replace(/^\//, '')}`
          );
          return { ...p, fotoPortada: resolved[0], fotos: resolved };
        }
        return p;
      })
  );

  return cachedProperties;
}

export async function getPropertyBySlug(slug: string): Promise<Property | undefined> {
  const all = await getProperties();
  return all.find((p) => p.slug === slug);
}

export interface ZoneSummary {
  id: string;
  label: string;
  places: string;
  text?: string;
  count: number;
  cover: string;
}

const ZONE_DEFS: Array<{ id: string; label: string; text?: string; comunas: string[]; preferredPropIds: string[] }> = [
  {
    id: 'papudo',
    label: 'Papudo y Punta Puyai',
    text: 'Papudo Centro y Playa Chica tienen acceso directo a la bahía, comercio, restaurantes y colegios. En Punta Puyai hay condominios con acceso controlado, vista al mar y salida rápida a Zapallar.',
    comunas: ['Papudo'],
    preferredPropIds: ['EDEN-005', 'EDEN-006', 'EDEN-007', 'EDEN-008'],
  },
  {
    id: 'petorca',
    label: 'Los Molles y La Ligua',
    text: 'Parcelas con vista al mar y terrenos amplios, también en Pichicuy y Huaquén.',
    comunas: ['Los Molles', 'La Ligua', 'Pichicuy', 'Huaquén'],
    preferredPropIds: ['EDEN-013', 'EDEN-022', 'EDEN-037'],
  },
  {
    id: 'v-region',
    label: 'Costa y valle V Región',
    comunas: ['Puchuncaví', 'Viña del Mar', 'Villa Alemana'],
    preferredPropIds: ['EDEN-035', 'EDEN-025', 'EDEN-027'],
  },
  {
    id: 'rm',
    label: 'Región Metropolitana',
    comunas: ['Buin', 'San Miguel', 'Quinta Normal', 'Estación Central', 'Santiago'],
    preferredPropIds: ['EDEN-017', 'EDEN-020', 'EDEN-028'],
  },
  {
    id: 'otras',
    label: 'Centro y sur de Chile',
    comunas: ['Paredones', 'San Javier', 'Los Muermos'],
    preferredPropIds: ['EDEN-018', 'EDEN-023', 'EDEN-024'],
  },
];

export const ZONE_LABELS: Record<string, string> = Object.fromEntries(ZONE_DEFS.map((z) => [z.id, z.label]));

export function getZoneForComuna(comuna: string): string {
  const found = ZONE_DEFS.find((z) => z.comunas.includes(comuna));
  return found ? found.id : 'otras';
}

export function getZonesSummary(properties: Property[]): ZoneSummary[] {
  const siteMedia = getSiteMedia();
  return ZONE_DEFS.map((def) => {
    const matching = properties.filter((p) => getZoneForComuna(p.comuna) === def.id);
    let cover = siteMedia.zonas[def.id] || matching[0]?.fotoPortada || siteMedia.hero;
    if (!siteMedia.zonas[def.id]) {
      for (const pid of def.preferredPropIds) {
        const pref = matching.find((p) => p.id === pid && p.fotoPortada);
        if (pref) {
          cover = pref.fotoPortada;
          break;
        }
      }
    }
    return {
      id: def.id,
      label: def.label,
      text: def.text,
      places: listPlaces(matching.map((p) => p.comuna)),
      count: matching.length,
      cover,
    };
  }).filter((z) => z.count > 0);
}

export function getComunasSummary(properties: Property[]): Array<{ comuna: string; count: number; cover: string }> {
  const map = new Map<string, { count: number; cover: string }>();
  for (const p of properties) {
    const curr = map.get(p.comuna);
    if (!curr) {
      map.set(p.comuna, { count: 1, cover: p.fotoPortada });
    } else {
      curr.count += 1;
    }
  }
  return Array.from(map.entries())
    .map(([comuna, info]) => ({ comuna, ...info }))
    .sort((a, b) => b.count - a.count);
}

export function getUniqueTypes(properties: Property[]): string[] {
  return Array.from(new Set(properties.map((p) => p.tipo).filter(Boolean))).sort();
}

export function getUniqueOperations(properties: Property[]): string[] {
  const order = ['Venta', 'Arriendo', 'Arriendo Temporada'];
  const present = new Set(properties.map((p) => p.operacion));
  return order.filter((o) => present.has(o as Property['operacion']));
}

/**
 * Genera el enlace contextual de WhatsApp usando el enlace unico de la ficha
 * (sin mostrar codigos internos EDEN-XXX al cliente; el Agente IA identifica
 * la propiedad por su URL/slug exacto).
 */
export function buildPropertyWhatsAppUrl(p: Property): string {
  const priceLabel = formatPrimaryPrice(p.precio, p.moneda, p.precioUnidad);
  const msg = `Hola Eden Propiedades, vi esta propiedad en su web: ${p.titulo} (${priceLabel} · ${p.comuna}) ${publicUrl(`/propiedad/${p.slug}`)} y me gustaría recibir más información o coordinar una visita.`;
  return buildWhatsAppUrl(msg);
}

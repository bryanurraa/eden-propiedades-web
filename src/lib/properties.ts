import fs from 'node:fs';
import path from 'node:path';
import seedProperties from '../data/properties.seed.json';
import { buildWhatsAppUrl, SITE } from '../config/site';
import { loadPropertiesFromGoogleSheets } from './sheets';
import { formatPrimaryPrice } from './uf';
import type { Property } from './types';

let cachedProperties: Property[] | null = null;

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
 * - Si no (o ante error temporal), cae limpiamente al catalogo real migrado (`properties.seed.json`).
 */
export async function getProperties(): Promise<Property[]> {
  if (cachedProperties) return cachedProperties;

  const source = (process.env.DATA_SOURCE || 'seed').toLowerCase();
  const manifest = readMediaManifest();

  if (source === 'google') {
    try {
      const fromSheets = await loadPropertiesFromGoogleSheets(manifest);
      if (fromSheets && fromSheets.length > 0) {
        cachedProperties = fromSheets;
        return cachedProperties;
      }
      console.warn('[Eden] DATA_SOURCE=google pero no hay credenciales o filas validas; usando seed migrado.');
    } catch (err) {
      console.warn('[Eden] Error leyendo Google Sheets, usando seed de respaldo:', err);
    }
  }

  const r2PublicUrl = process.env.R2_PUBLIC_URL?.trim() || '';
  cachedProperties = (seedProperties as Property[])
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
    });

  return cachedProperties;
}

export async function getPropertyBySlug(slug: string): Promise<Property | undefined> {
  const all = await getProperties();
  return all.find((p) => p.slug === slug);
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
 * Genera el enlace contextual de WhatsApp con codigo [EDEN-XXX]
 * preparado para que el futuro Agente de IA identifique la ficha al instante.
 */
export function buildPropertyWhatsAppUrl(p: Property): string {
  const priceLabel = formatPrimaryPrice(p.precio, p.moneda, p.precioUnidad);
  const msg = `Hola Eden Propiedades, vi la propiedad [${p.id}] ${p.titulo} (${priceLabel} - ${p.comuna}) en ${SITE.url}/propiedad/${p.slug} y me gustaría recibir más información o coordinar una visita.`;
  return buildWhatsAppUrl(msg);
}

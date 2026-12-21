import fs from 'node:fs';
import path from 'node:path';
import { SITE } from '../config/site';

export interface SiteMedia {
  hero: string;
  nosotros: string;
  logo: string;
  zonas: Record<string, string>;
}

let cachedSiteMedia: SiteMedia | null = null;

/**
 * Lee las portadas institucionales sincronizadas desde la carpeta
 * `00_Sitio_Web_Portadas/` en Google Drive (`src/data/site-media.json`),
 * con respaldo automatico a `/images/...` cuando aun no se conecta Drive.
 */
export function getSiteMedia(): SiteMedia {
  if (cachedSiteMedia) return cachedSiteMedia;

  const fallback: SiteMedia = {
    hero: SITE.heroImagePath,
    nosotros: '/images/nosotros-papudo.jpg',
    logo: SITE.logoPath,
    zonas: {},
  };

  try {
    const file = path.resolve(process.cwd(), 'src/data/site-media.json');
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<SiteMedia>;
      cachedSiteMedia = {
        hero: parsed.hero || fallback.hero,
        nosotros: parsed.nosotros || fallback.nosotros,
        logo: parsed.logo || fallback.logo,
        zonas: parsed.zonas || {},
      };
      return cachedSiteMedia;
    }
  } catch {
    // Usar fallback local si no existe site-media.json
  }

  cachedSiteMedia = fallback;
  return cachedSiteMedia;
}

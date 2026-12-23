/**
 * CONFIGURACION CENTRAL DE EDEN PROPIEDADES (WEB V2)
 * --------------------------------------------------
 * Identidad, datos de contacto, servicios y variables opcionales de
 * medicion para Meta Ads / Google Ads / Google Analytics 4.
 */
const readPublicEnv = (key: string): string => {
  const fromMeta = (import.meta.env as Record<string, string | undefined>)[key];
  const fromProc = typeof process !== 'undefined' ? process.env[key] : undefined;
  return String(fromMeta || fromProc || '').trim();
};

/** El agente recibe los formularios, que anota en la planilla de interesados, el conteo de visitas y el chat. Tambien entrega los lugares cercanos. */
const AGENT_URL = readPublicEnv('PUBLIC_AGENT_URL') || 'https://eden-agente-whatsapp-production.up.railway.app';
export const FORM_API_URL = `${AGENT_URL}/api/web-form`;
export const VISIT_API_URL = `${AGENT_URL}/api/web-visit`;
export const CHAT_API_URL = `${AGENT_URL}/api/web-chat`;
export const PLACES_API_URL = `${AGENT_URL}/api/web-places`;

export const ANALYTICS = {
  metaPixelId: readPublicEnv('PUBLIC_META_PIXEL_ID'),
  ga4Id: readPublicEnv('PUBLIC_GA4_ID'),
  googleAdsId: readPublicEnv('PUBLIC_GOOGLE_ADS_ID'),
  googleAdsConversionLabel: readPublicEnv('PUBLIC_GOOGLE_ADS_CONVERSION_LABEL'),
} as const;

export const SITE = {
  // Identidad de marca
  name: 'Eden Propiedades',
  legalName: 'Eden Propiedades — Gestión Inmobiliaria',
  tagline: 'Conectamos personas con nuevos comienzos',
  description:
    'Corredora de propiedades y gestión inmobiliaria en Papudo, Punta Puyai, La Ligua, Los Molles, Región de Valparaíso y Región Metropolitana. Compra, venta, arriendo de casas, departamentos, parcelas y tasaciones.',
  url: 'https://eden-propiedades.cl',
  logoPath: '/images/logo-eden.png',
  heroImagePath: '/images/hero-papudo.jpg',

  // Telefonos y WhatsApp principal (preparado para Agente IA Fase 2)
  whatsappNumber: '56994100285',
  whatsappDisplay: '+56 9 9410 0285',

  // Correo corporativo oficial
  email: 'contacto@eden-propiedades.cl',

  // Direccion fisica oficina
  address: 'Ruta E-30-F km 7, Papudo, Región de Valparaíso, Chile',
  /** Kilometro 7 de la Ruta E-30-F, contado desde el cruce con la Ruta 5. */
  officeCoords: { lat: -32.48415, lng: -71.37835 },
  hours: 'Lunes a Sábado, 09:30 a 19:00 hrs',

  // Redes sociales
  social: {
    facebook: 'https://www.facebook.com/share/1BUw2qA6Gr/',
    instagram: 'https://www.instagram.com/ebenezer_gestion_inmobiliaria',
  },

  // Valor UF referencial fallback
  defaultUfFallbackClp: 41598,

  // Servicios vigentes
  services: [
    {
      id: 'corretaje',
      title: 'Compra, venta y arriendo',
      short: 'Casas, departamentos, parcelas y terrenos, desde el precio hasta la firma.',
      description:
        'Definimos el precio contigo, tomamos las fotos, publicamos la propiedad y coordinamos las visitas. Te acompañamos en el estudio de títulos, la promesa y la escritura, o en el contrato si es arriendo.',
    },
    {
      id: 'proyectos',
      title: 'Proyectos y loteos',
      short: 'Venta de parcelas, condominios y loteos por etapas.',
      description:
        'Vendemos parcelas, condominios y loteos. Ordenamos los precios y las etapas, mostramos el terreno a los interesados y te informamos de cada reserva y cierre.',
    },
    {
      id: 'tasaciones',
      title: 'Tasaciones',
      short: 'Un informe con el valor de mercado de tu propiedad.',
      description:
        'Visitamos la propiedad, revisamos sus antecedentes municipales y la comparamos con otras de la zona. Recibes un informe con su valor de mercado, para vender, comprar, heredar o repartir.',
    },
    {
      id: 'administracion',
      title: 'Administración',
      short: 'Arriendos de todo el año, segundas viviendas y condominios.',
      description:
        'Nos hacemos cargo de los pagos, los reajustes, los gastos comunes y las mantenciones, y te rendimos cuentas. Sirve para arriendos de todo el año, segundas viviendas y condominios.',
    },
  ],
} as const;

/**
 * Valores con que parte la calculadora de dividendo. Las tasas son UF + % anual.
 * La tasa base queda algo sobre el promedio que informa el Banco Central (4,1 en noviembre de 2026).
 * Con beneficio: lo que publican los bancos en diciembre para vivienda nueva con subsidio a la tasa y garantia FOGAES
 * (Banco de Chile 3,53). Leyes 21.748 y 21.836: primera venta, hasta UF 6.000, hasta mayo de 2028 o agotar los cupos.
 */
export const MORTGAGE = {
  rate: 4.5,
  years: 25,
  subsidizedRate: 3.5,
  subsidyMaxUf: 6000,
  simulatorUrl: 'https://servicios.cmfchile.cl/simuladorhipotecario/aplicacion?indice=101.2.1',
} as const;

/** En el telefono abre la aplicacion de Google Maps con la ruta hasta la oficina. */
export const OFFICE_MAPS_URL = `https://www.google.com/maps/dir/?api=1&destination=${SITE.officeCoords.lat},${SITE.officeCoords.lng}`;

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

/** Direccion completa de una pagina, donde este publicado el sitio hoy: para enlaces que salen de el, como los de WhatsApp. */
export const publicUrl = (path: string): string => new URL(withBase(path), import.meta.env.SITE || SITE.url).toString();

/**
 * Prefija rutas internas con BASE_URL para funcionar tanto en raiz
 * (eden-propiedades.cl / Cloudflare Pages) como en subruta de GitHub Pages.
 */
export function withBase(path: string): string {
  if (!path || /^https?:\/\//i.test(path) || path.startsWith('mailto:') || path.startsWith('tel:') || path.startsWith('#')) {
    return path;
  }
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${clean}` : clean;
}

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
  secondaryPhone: '+56 9 4909 4411',
  secondaryPhoneHref: 'tel:+56949094411',

  // Correo corporativo oficial
  email: 'contacto@eden-propiedades.cl',

  // Direccion fisica oficina
  address: 'Ruta E-30-F km 7, Papudo, Región de Valparaíso, Chile',
  officeCoords: { lat: -32.5152, lng: -71.3948 },
  hours: 'Lunes a Sábado, 09:30 a 19:00 hrs',

  // Redes sociales
  social: {
    facebook: 'https://www.facebook.com/share/1BUw2qA6Gr/',
    instagram: '',
  },

  // Valor UF referencial fallback
  defaultUfFallbackClp: 41598,

  // Servicios vigentes
  services: [
    {
      id: 'corretaje',
      title: 'Compra, venta y arriendo',
      description:
        'Definimos el precio contigo, tomamos las fotos, publicamos la propiedad y coordinamos las visitas. Te acompañamos en el estudio de títulos, la promesa y la escritura, o en el contrato si es arriendo.',
    },
    {
      id: 'proyectos',
      title: 'Proyectos y loteos',
      description:
        'Vendemos parcelas, condominios y loteos. Ordenamos los precios y las etapas, mostramos el terreno a los interesados y te informamos de cada reserva y cierre.',
    },
    {
      id: 'tasaciones',
      title: 'Tasaciones',
      description:
        'Visitamos la propiedad, revisamos sus antecedentes municipales y la comparamos con otras de la zona. Recibes un informe con su valor de mercado, para vender, comprar, heredar o repartir.',
    },
    {
      id: 'administracion',
      title: 'Administración',
      description:
        'Nos hacemos cargo de los pagos, los reajustes, los gastos comunes y las mantenciones, y te rendimos cuentas. Sirve para arriendos de todo el año, segundas viviendas y condominios.',
    },
  ],
} as const;

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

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

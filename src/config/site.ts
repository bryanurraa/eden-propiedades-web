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
      short: 'Gestión integral de casas, departamentos, parcelas y terrenos en la costa norte y el valle.',
      description:
        'Acompañamiento completo desde la valorización comercial y fotografía en terreno hasta la firma de escritura, promesa o contrato de arriendo, filtrando interesados reales y coordinando cada visita.',
      highlights: [
        'Evaluación comercial realista por sector y comuna',
        'Difusión en web propia, campañas segmentadas y cartera activa de compradores',
        'Acompañamiento legal, estudio de títulos y gestión en Conservador',
      ],
    },
    {
      id: 'proyectos',
      title: 'Desarrollo de proyectos y loteos',
      short: 'Comercialización y gestión de parcelas, condominios y proyectos inmobiliarios.',
      description:
        'Asesoramos a propietarios e inversionistas en la estructuración comercial, lanzamiento y venta de loteos, parcelas de agrado y condominios en la Provincia de Petorca y Región de Valparaíso.',
      highlights: [
        'Estrategia de precios y etapas de venta',
        'Atención dedicada en terreno en Papudo, La Ligua y Los Molles',
        'Seguimiento transparente de reservas y cierres',
      ],
    },
    {
      id: 'tasaciones',
      title: 'Tasaciones comerciales',
      short: 'Informes de valorización respaldados en comparables reales del mercado local.',
      description:
        'Determinamos el valor de mercado justo de tu propiedad urbana, costera o rural para compraventa, herencias, particiones o decisiones de inversión.',
      highlights: [
        'Análisis de transacciones y oferta vigente en la zona',
        'Inspección en terreno y revisión de antecedentes municipales',
        'Informe claro y accionable para propietarios e inversionistas',
      ],
    },
    {
      id: 'administracion',
      title: 'Administración de propiedades y condominios',
      short: 'Cuidado continuo de tu inmueble o comunidad con rendición clara y oportuna.',
      description:
        'Nos encargamos de la administración integral de arriendos año corrido, propiedades de segunda vivienda y comunidades, cuidando la plusvalía y tranquilidad de los propietarios.',
      highlights: [
        'Control de pagos, reajustes, gastos comunes y mantenciones',
        'Supervisión presencial en Papudo y alrededores',
        'Comunicación directa y reportes periódicos',
      ],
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

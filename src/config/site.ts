/**
 * CONFIGURACION CENTRAL DE EDEN PROPIEDADES (WEB V1)
 * --------------------------------------------------
 * Todos los supuestos S-01 a S-20 documentados en propuesta_web_v1.md
 * estan centralizados aqui para que, al validar con la corredora,
 * cualquier cambio se realice en un solo archivo.
 */
export const SITE = {
  // S-01 / S-02: Identidad de marca
  name: 'Eden Propiedades',
  legalName: 'Eden Propiedades — Gestión Inmobiliaria',
  tagline: 'Conectamos personas con nuevos comienzos',
  description:
    'Corredora de propiedades y gestión inmobiliaria en Papudo, La Ligua, Los Molles, Región de Valparaíso y Región Metropolitana. Compra, venta, arriendo, parcelas, tasaciones y administración de condominios.',
  url: 'https://eden-propiedades.cl',
  logoPath: '/images/logo-eden.png',
  heroImagePath: '/images/hero-papudo.jpg',

  // S-14: Telefonos y WhatsApp principal (preparado para Agente IA Fase 2)
  whatsappNumber: '56994100285',
  whatsappDisplay: '+56 9 9410 0285',
  secondaryPhone: '+56 9 4909 4411',
  secondaryPhoneHref: 'tel:+56949094411',

  // S-15: Correo corporativo oficial (corregido: con guion)
  email: 'contacto@eden-propiedades.cl',

  // S-17: Direccion fisica oficina
  address: 'Ruta E-30-F km 7, Papudo, Región de Valparaíso, Chile',
  officeCoords: { lat: -32.5152, lng: -71.3948 },
  hours: 'Lunes a Sábado · 09:30 a 19:00 hrs',

  // S-16: Redes sociales (Instagram pendiente de confirmacion oficial — no enlazar cuenta erronea)
  social: {
    facebook: 'https://www.facebook.com/share/1BUw2qA6Gr/',
    instagram: '', // Completar cuando la corredora confirme el @ oficial (el sitio antiguo apuntaba a @ebenezer_gestion_inmobiliaria)
  },

  // S-09: Configuracion moneda (UF real observada al 21 dic 2026)
  defaultUfFallbackClp: 41598,

  // S-17: Servicios vigentes
  services: [
    {
      id: 'corretaje',
      title: 'Compra, Venta y Arriendo',
      short: 'Gestión integral de casas, departamentos, parcelas y terrenos en la costa y el valle.',
      description:
        'Acompañamiento completo desde la valorización comercial y fotografía profesional hasta la firma de escritura, promesa o contrato de arriendo, filtrando interesados reales y coordinando cada visita.',
      highlights: [
        'Evaluación comercial realista por sector y comuna',
        'Difusión en web propia, redes y cartera activa de compradores',
        'Acompañamiento legal, estudio de títulos y gestión en Conservador',
      ],
    },
    {
      id: 'proyectos',
      title: 'Desarrollo de Proyectos y Loteos',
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
      title: 'Tasaciones Comerciales',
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
      title: 'Administración de Propiedades y Condominios',
      short: 'Cuidado continuo de tu inmueble o comunidad con rendición clara y oportuna.',
      description:
        'Nos encargamos de la administración integral de arriendos año corrido, propiedades de segunda vivienda y comunidades, cuidando la plusvalía y tranquilidad de los propietarios.',
      highlights: [
        'Control de pagos, reajustes, gastos comunes y mantenciones',
        'Supervisión en terreno en Papudo y alrededores',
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

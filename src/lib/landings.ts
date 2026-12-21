import type { Property } from './types';

export interface LocalLandingConfig {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  intro: string;
  localContextTitle: string;
  localContextBody: string[];
  initialComuna?: string;
  initialTipo?: string;
  filterFn: (p: Property) => boolean;
  nearbyFilterFn?: (p: Property) => boolean;
  nearbyTitle?: string;
  faqs: Array<{ question: string; answer: string }>;
}

const isLandType = (tipo: string) => /parcela|terreno|sitio|loteo|campo|proyecto/i.test(tipo);

export const LOCAL_LANDINGS: Record<string, LocalLandingConfig> = {
  'propiedades-en-papudo': {
    slug: 'propiedades-en-papudo',
    title: 'Propiedades en Papudo',
    metaTitle: 'Propiedades en Venta y Arriendo en Papudo | Eden Propiedades',
    metaDescription:
      'Catálogo actualizado de casas, departamentos, terrenos y parcelas en venta y arriendo en Papudo y Punta Puyai. Corredora con oficina presencial en Papudo.',
    h1: 'Propiedades en venta y arriendo en Papudo',
    intro:
      'Explora nuestra cartera vigente en Papudo Centro, Punta Puyai, Mirador Punta Pite, Pullally y alrededores. Operamos directamente en terreno desde nuestra oficina en Ruta E-30-F km 7.',
    localContextTitle: 'Comprar o arrendar en Papudo con asesoría local',
    localContextBody: [
      'Papudo combina tranquilidad costera, conectividad directa a Santiago por Ruta 5 Norte y cercanía inmediata a Zapallar y Cachagua. Su oferta inmobiliaria abarca desde casas familiares en sectores residenciales consolidados hasta departamentos en condominio con vista al mar en Punta Puyai.',
      'En Eden Propiedades verificamos cada propiedad en terreno, revisamos antecedentes municipales y coordinamos visitas ordenadas tanto para primera vivienda como para segunda residencia o inversión.',
    ],
    initialComuna: 'Papudo',
    filterFn: (p) => p.comuna.toLowerCase() === 'papudo',
    faqs: [
      {
        question: '¿Cómo coordinar una visita a una propiedad en Papudo?',
        answer:
          'Puedes escribirnos por WhatsApp o enviar tus datos desde la ficha de la propiedad indicando los días que tienes disponibles. Coordinamos rutas de visita eficientes para aprovechar tu viaje a la costa.',
      },
      {
        question: '¿Trabajan con financiamiento mediante crédito hipotecario?',
        answer:
          'Sí. Te informamos desde el inicio si la propiedad cuenta con recepción final y antecedentes listos para crédito hipotecario o si corresponde a compra al contado o modalidad especial.',
      },
      {
        question: '¿Dónde está ubicada la oficina de Eden Propiedades?',
        answer:
          'Nuestra oficina presencial está ubicada en Ruta E-30-F km 7, Papudo, con atención de lunes a sábado previa coordinación.',
      },
    ],
  },

  'casas-en-papudo': {
    slug: 'casas-en-papudo',
    title: 'Casas en Papudo',
    metaTitle: 'Casas en Venta y Arriendo en Papudo | Eden Propiedades',
    metaDescription:
      'Casas en venta y arriendo en Papudo, Punta Puyai y sectores residenciales de la costa norte. Fotos reales, valores en UF/CLP y visitas coordinadas en terreno.',
    h1: 'Casas en venta y arriendo en Papudo',
    intro:
      'Casas familiares, viviendas de descanso y propiedades en condominio en Papudo. Valores actualizados en UF y pesos, con atención directa de nuestra corredora local.',
    localContextTitle: 'Sectores más buscados para comprar casa en Papudo',
    localContextBody: [
      'Quienes buscan casas en Papudo suelen elegir entre la comodidad caminable de Papudo Centro y Playa Chica, la seguridad y áreas comunes de los condominios de Punta Puyai, o terrenos más amplios en los accesos y loteos cercanos a la Ruta E-30-F.',
      'Te orientamos en comparables reales de precio por metro cuadrado, contribuciones, gastos comunes y potencial de arriendo de temporada antes de ofertar.',
    ],
    initialComuna: 'Papudo',
    initialTipo: 'Casa',
    filterFn: (p) => p.comuna.toLowerCase() === 'papudo' && p.tipo.toLowerCase() === 'casa',
    nearbyFilterFn: (p) => p.comuna.toLowerCase() === 'papudo' && p.tipo.toLowerCase() !== 'casa',
    nearbyTitle: 'Otras propiedades disponibles en Papudo',
    faqs: [
      {
        question: '¿Qué rango de precios tienen las casas en venta en Papudo?',
        answer:
          'El valor varía según cercanía a la playa, metros de terreno, año de construcción y si está en condominio cerrado. En nuestro catálogo puedes filtrar directamente por presupuesto en UF o pesos.',
      },
      {
        question: '¿Puedo agendar visitas a varias casas el mismo día?',
        answer:
          'Sí. Puedes guardar las casas que te interesen con el botón de favoritos y enviarnos tu selección por WhatsApp para organizar un recorrido en bloque por Papudo.',
      },
    ],
  },

  'departamentos-en-papudo': {
    slug: 'departamentos-en-papudo',
    title: 'Departamentos en Papudo',
    metaTitle: 'Departamentos en Venta y Arriendo en Papudo y Punta Puyai | Eden Propiedades',
    metaDescription:
      'Departamentos frente al mar y en condominio en Papudo y Punta Puyai. Ideales para segunda vivienda, descanso familiar o inversión en la costa V Región.',
    h1: 'Departamentos en venta y arriendo en Papudo y Punta Puyai',
    intro:
      'Departamentos con terraza, vista al mar, piscina y acceso controlado en Punta Puyai, Mirador Punta Pite y sectores costeros de Papudo.',
    localContextTitle: 'Invertir o vacacionar en departamentos de Punta Puyai y Papudo',
    localContextBody: [
      'Los departamentos en condominio de Papudo destacan por su baja mantención, seguridad permanente y alta demanda de arriendo en verano y fines de semana largos.',
      'Revisamos contigo gastos comunes, equipamiento del condominio, estacionamiento, bodega y orientación solar para que elijas con información clara.',
    ],
    initialComuna: 'Papudo',
    initialTipo: 'Departamento',
    filterFn: (p) => p.comuna.toLowerCase() === 'papudo' && /departamento|depto/i.test(p.tipo),
    nearbyFilterFn: (p) => p.comuna.toLowerCase() === 'papudo' && !/departamento|depto/i.test(p.tipo),
    nearbyTitle: 'Casas y terrenos disponibles en Papudo',
    faqs: [
      {
        question: '¿Los departamentos en Punta Puyai incluyen estacionamiento y bodega?',
        answer:
          'Gran parte de las unidades incluye al menos un estacionamiento y bodega, lo que especificamos claramente en la ficha técnica de cada propiedad.',
      },
      {
        question: '¿También administran departamentos en arriendo?',
        answer:
          'Sí. Contamos con servicio de administración presencial en Papudo para propietarios que viven en Santiago u otras regiones.',
      },
    ],
  },

  'parcelas-y-terrenos': {
    slug: 'parcelas-y-terrenos',
    title: 'Parcelas y Terrenos',
    metaTitle: 'Parcelas y Terrenos en Venta en Papudo, Los Molles y Costa Norte | Eden Propiedades',
    metaDescription:
      'Parcelas de agrado, sitios y terrenos en venta en Papudo, Los Molles, La Ligua, Pichicuy y V Región. Asesoría transparente sobre rol, factibilidad y títulos.',
    h1: 'Parcelas y terrenos en Papudo, Los Molles y Costa Norte',
    intro:
      'Sitios urbanizados, parcelas con vista al mar y terrenos residenciales en la Provincia de Petorca, Región de Valparaíso y otras zonas de Chile.',
    localContextTitle: 'Qué revisar antes de comprar una parcela o terreno',
    localContextBody: [
      'Al evaluar un terreno o parcela en el litoral norte es clave revisar con claridad si cuenta con rol propio, factibilidad de agua y energía, accesos consolidados y su situación jurídica vigente.',
      'En cada ficha informamos de manera transparente la modalidad legal de venta (escritura con rol propio o cesión de derechos cuando corresponda) para que decidas con respaldo.',
    ],
    filterFn: (p) => isLandType(p.tipo),
    faqs: [
      {
        question: '¿Todas las parcelas tienen rol propio?',
        answer:
          'No siempre; depende del loteo y su etapa. En cada publicación señalamos expresamente si cuenta con rol propio o si se trata de cesión de derechos, y entregamos los antecedentes antes de cualquier reserva.',
      },
      {
        question: '¿Es posible visitar los terrenos en terreno con la corredora?',
        answer:
          'Sí, realizamos visitas presenciales en Papudo, Los Molles, Pichicuy, La Ligua y sectores cercanos para mostrar deslindes, vistas y accesos reales.',
      },
    ],
  },

  'propiedades-en-los-molles': {
    slug: 'propiedades-en-los-molles',
    title: 'Propiedades en Los Molles',
    metaTitle: 'Propiedades, Casas y Parcelas en Los Molles y Pichicuy | Eden Propiedades',
    metaDescription:
      'Casas, terrenos y parcelas en venta en Los Molles, Pichicuy y Huaquén. Atención presencial en la costa norte de la Región de Valparaíso.',
    h1: 'Propiedades en venta y arriendo en Los Molles y Pichicuy',
    intro:
      'Oportunidades en el borde costero norte de Petorca: Los Molles, Pichicuy y Huaquén, a menos de dos horas de Santiago por Ruta 5 Norte.',
    localContextTitle: 'El atractivo inmobiliario de Los Molles y la costa norte',
    localContextBody: [
      'Los Molles y Pichicuy se han consolidado como destinos muy valorados por su entorno natural, bioparque costero, tranquilidad y valores más competitivos por metro cuadrado respecto a balnearios saturados.',
      'Atendemos visitas en terreno desde nuestra base en la zona para acompañarte en la evaluación de casas, sitios y proyectos de inversión.',
    ],
    filterFn: (p) => ['los molles', 'pichicuy', 'huaquén', 'huaquen'].includes(p.comuna.toLowerCase()),
    nearbyFilterFn: (p) => ['papudo', 'la ligua'].includes(p.comuna.toLowerCase()),
    nearbyTitle: 'Otras propiedades cercanas en Papudo y La Ligua',
    faqs: [
      {
        question: '¿A qué distancia está Los Molles desde Santiago?',
        answer:
          'Los Molles se ubica aproximadamente a 185 km al norte de Santiago por Ruta 5 Norte, a unas 2 horas de viaje en automóvil.',
      },
      {
        question: '¿Coordinan visitas combinadas entre Papudo y Los Molles?',
        answer:
          'Sí. Como ambos balnearios están a pocos minutos por carretera, podemos organizar un recorrido en la misma jornada.',
      },
    ],
  },

  'propiedades-en-la-ligua': {
    slug: 'propiedades-en-la-ligua',
    title: 'Propiedades en La Ligua',
    metaTitle: 'Propiedades, Casas y Terrenos en La Ligua y Valle de Petorca | Eden Propiedades',
    metaDescription:
      'Casas, parcelas y terrenos en venta y arriendo en La Ligua y alrededores. Gestión inmobiliaria cercana y presencial con Eden Propiedades.',
    h1: 'Propiedades en venta y arriendo en La Ligua y alrededores',
    intro:
      'Cartera de propiedades en La Ligua, valle de Petorca y accesos hacia Papudo, con atención presencial y acompañamiento en toda la gestión.',
    localContextTitle: 'Vivir o invertir en La Ligua, capital provincial de Petorca',
    localContextBody: [
      'La Ligua concentra servicios, comercio, colegios y conectividad directa hacia Papudo, Zapallar, Los Molles y la Ruta 5 Norte, siendo una opción práctica tanto para residencia permanente como para terrenos familiares.',
      'Si buscas un tipo de propiedad específico en La Ligua que hoy no figure publicado, consúltanos directamente: mantenemos red de propietarios locales con opciones en evaluación.',
    ],
    filterFn: (p) => ['la ligua', 'huaquén', 'huaquen', 'pichicuy'].includes(p.comuna.toLowerCase()),
    nearbyFilterFn: (p) => ['papudo', 'los molles'].includes(p.comuna.toLowerCase()),
    nearbyTitle: 'Propiedades a minutos de La Ligua (Papudo y Los Molles)',
    faqs: [
      {
        question: '¿A cuántos minutos queda La Ligua de Papudo?',
        answer:
          'La Ligua está conectada directamente con Papudo por la Ruta E-30-F, a unos 15 a 20 minutos en automóvil.',
      },
      {
        question: '¿Puedo encargar la venta de mi casa o terreno en La Ligua?',
        answer:
          'Sí. Realizamos visita de evaluación comercial en terreno, registro fotográfico y difusión enfocada en compradores de la provincia y Santiago.',
      },
    ],
  },
};

export const SIBLING_LANDING_LINKS = [
  { slug: 'propiedades-en-papudo', label: 'Propiedades en Papudo' },
  { slug: 'casas-en-papudo', label: 'Casas en Papudo' },
  { slug: 'departamentos-en-papudo', label: 'Departamentos en Papudo' },
  { slug: 'parcelas-y-terrenos', label: 'Parcelas y terrenos' },
  { slug: 'propiedades-en-los-molles', label: 'Los Molles' },
  { slug: 'propiedades-en-la-ligua', label: 'La Ligua' },
];

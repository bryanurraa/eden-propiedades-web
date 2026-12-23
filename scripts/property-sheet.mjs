/**
 * COMO SE LEE LA HOJA PROPIEDADES.
 * Este archivo es el mismo en el asistente (src/propertySheet.mjs) y en la pagina web (scripts/property-sheet.mjs):
 * si se cambia uno, se copia al otro, para que los dos entiendan igual lo que escribe la corredora.
 *
 * - Las columnas se buscan por su titulo, nunca por su posicion: si alguien agrega o borra una, no se lee otra en su lugar.
 * - Las columnas privadas no estan en esta lista, y por eso no se piden a Google.
 * - Un dato que no se entiende no se adivina: se oculta y se avisa.
 * - Si la hoja completa parece danada, se lanza SheetError y se sigue con la ultima version correcta.
 */
export const HEADER_RANGE = 'Propiedades!1:1';

const COLUMNS = {
  id: 'ID',
  estado: 'Estado',
  operacion: 'Operacion',
  tipo: 'Tipo',
  titulo: 'Titulo',
  comuna: 'Comuna',
  sector: 'Sector',
  precio: 'Precio',
  moneda: 'Moneda',
  gastosComunesClp: 'Gastos_Comunes_CLP',
  contribucionesClp: 'Contribuciones_CLP',
  m2Construidos: 'M2_Construidos',
  m2Terreno: 'M2_Terreno',
  dormitorios: 'Dormitorios',
  banos: 'Banos',
  estacionamientos: 'Estacionamientos',
  caracteristicas: 'Caracteristicas',
  mascotas: 'Mascotas',
  disponibleDesde: 'Disponible_Desde',
  descripcion: 'Descripcion_Comercial',
  carpetaFotosDrive: 'Carpeta_Fotos_Drive',
  coordenadas: 'Coordenadas_Referenciales',
  observacionesPublicas: 'Observaciones_Publicas',
  slug: 'Slug_Antiguo_Web',
  modalidadLegal: 'Modalidad_Legal',
  destacada: 'Destacada',
  quienMuestra: 'Quien_Muestra_PRIVADO',
};
// Sin una de estas, la ficha saldria mal o reapareceria algo vendido
const REQUIRED = ['id', 'estado', 'operacion', 'tipo', 'titulo', 'comuna', 'precio', 'moneda', 'descripcion', 'slug', 'quienMuestra'];
const TYPES = { Casa: /^casas?$/, Departamento: /^(departamento|depto|dpto)s?$/, Parcela: /^parcelas?$/, Terreno: /^(terreno|sitio)s?$/, 'Proyecto / Loteo': /^(proyecto|loteo)/, 'Local Comercial': /^local/ };
// Fuera de estos montos en pesos casi siempre sobra o falta un cero, o la moneda es la otra
const PRICE_LIMITS = { Venta: [1e6, 1e10], Arriendo: [5e4, 5e7], 'Arriendo Temporada': [1e4, 5e6] };
const ROUGH_UF = 40000;
const OFFICE_PHONE = '94100285';
const COMUNAS = [
  'Papudo', 'La Ligua', 'Los Molles', 'Pichicuy', 'Huaquén', 'Puchuncaví', 'Zapallar', 'Cabildo', 'Petorca', 'Quintero',
  'Viña del Mar', 'Villa Alemana', 'Quilpué', 'Concón', 'Valparaíso', 'Santiago', 'San Miguel', 'Buin', 'Quinta Normal',
  'Estación Central', 'San Javier', 'Paredones', 'Los Muermos',
];
const RECOVER = 'Recupérala con Archivo > Historial de versiones';

/** La hoja no se puede usar como esta: se sigue con la ultima version correcta. El mensaje es para la corredora. */
export class SheetError extends Error {}

const norm = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
const normTitle = (value) => norm(value).replace(/[\s_]+/g, '_');
const toLetter = (i) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
const quote = (value) => `"${value.length > 40 ? `${value.slice(0, 40)}…` : value}"`;
const list = (words) => words.join(', ').replace(/, ([^,]*)$/, ' y $1');
/** Vacio si la celda quedo con un error de formula, como #¡REF! */
const clean = (value) => (/^#(?:¡|¿)?[A-Z/]+[!?0]*$/i.test(String(value ?? '').trim()) ? '' : String(value ?? '').trim());

export function slugify(text) {
  return norm(text)
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 90)
    .replace(/^-+|-+$/g, '');
}

/**
 * Que columnas pedir a Google, segun los titulos de la fila 1.
 * @returns {{ keys: string[], ranges: string[], problems: { text: string, isSerious: boolean }[] }}
 */
export function planColumns(titleRow = [], { skip = [] } = {}) {
  const titles = titleRow.map(normTitle);
  const wanted = Object.keys(COLUMNS).filter((key) => !skip.includes(key));
  const missing = wanted.filter((key) => !titles.includes(normTitle(COLUMNS[key])));
  if (missing.length > wanted.length / 2) {
    throw new SheetError(`La fila 1 de la hoja Propiedades ya no tiene los títulos de las columnas. ${RECOVER}`);
  }
  const vital = missing.filter((key) => REQUIRED.includes(key));
  if (vital.length) {
    throw new SheetError(`En la hoja Propiedades no está la columna ${list(vital.map((key) => quote(COLUMNS[key])))}. Revisa que su título siga igual en la fila 1. ${RECOVER}`);
  }
  const keys = wanted.filter((key) => !missing.includes(key));
  return {
    keys,
    ranges: keys.map((key) => {
      const letter = toLetter(titles.indexOf(normTitle(COLUMNS[key])));
      return `Propiedades!${letter}:${letter}`;
    }),
    problems: missing.map((key) => ({ text: `No está la columna ${quote(COLUMNS[key])} en la hoja Propiedades`, isSerious: false })),
  };
}

/** Une las columnas que respondio Google en filas. `row` es el numero de fila que ve la corredora. */
export function joinColumns(keys, valueRanges = []) {
  const columns = keys.map((key, i) => {
    const values = valueRanges[i]?.values || [];
    // Alguien movio las columnas entre una lectura y la otra: se vuelve a leer en la proxima vuelta
    if (normTitle(values[0]?.[0]) !== normTitle(COLUMNS[key])) throw new Error('la hoja Propiedades cambió mientras se leía');
    return values;
  });
  const count = Math.max(...columns.map((values) => values.length));
  return Array.from({ length: count - 1 }, (_, i) => ({
    row: i + 2,
    ...Object.fromEntries(keys.map((key, c) => [key, clean(columns[c][i + 1]?.[0])])),
  }));
}

export const isOffered = ({ estado }) => ['Disponible', 'Reservada'].includes(estado);

/** Para comparar precios, no para mostrarlos: usa una UF aproximada. */
export const getRoughClp = ({ precio, moneda }) => precio * (moneda === 'UF' ? ROUGH_UF : 1);

function readStatus(text) {
  const word = norm(text).replace(/[^a-z ]/g, ' ').trim();
  if (word === 'disponible') return 'Disponible';
  if (/^vendid/.test(word)) return 'Vendida';
  if (/^arrendad/.test(word)) return 'Arrendada';
  if (/^reservad/.test(word)) return 'Reservada';
  if (/^(borrador|pausad)/.test(word)) return 'Borrador';
  return null;
}

function readOperation(text) {
  const word = norm(text);
  if (/temporada|diari|por dia|noche/.test(word)) return 'Arriendo Temporada';
  if (/^(en )?venta$/.test(word)) return 'Venta';
  if (/^(en )?arriendo( mensual| anual)?$/.test(word)) return 'Arriendo';
  return null;
}

/** "3.255", "$80.000.000", "80,000,000", "3200,5", "80 millones". Null si no es un solo numero claro. */
export function readAmount(text) {
  const word = norm(text)
    .replace(/^(?:uf|clp|\$|\s)+/, '')
    .replace(/(?:uf|clp|pesos|\.?-|\s)+$/, '');
  const found = word.match(/^(\d{1,3}([.,])\d{3}(?:\2\d{3})*|\d+)(?:[.,](\d{1,2}))?\s*(millon(?:es)?|mm)?$/);
  if (!found) return null;
  const [, whole, , decimals = '0', millions] = found;
  return Number(`${whole.replace(/[.,]/g, '')}.${decimals}`) * (millions ? 1e6 : 1);
}

function readCurrency(text) {
  const word = norm(text).replace(/[\s.]/g, '');
  if (/^uf/.test(word) || /\duf$/.test(word)) return 'UF';
  return /^(\$|clp|pesos?)/.test(word) || /(clp|pesos)$/.test(word) ? 'CLP' : null;
}

/** "3", "3 dormitorios". Null en "3 a 4" o "tres". */
const readCount = (text) => {
  const found = norm(text).match(/^(\d{1,2})(?:[.,]([05]))?(?:\s*[a-z]+\.?)?$/);
  return found ? Number(`${found[1]}.${found[2] || 0}`) : null;
};

function readArea(text) {
  const [, number, unit = ''] = norm(text).replace('²', '2').match(/^(.*?)\s*(m2|mts2?|mt2|metros(?: cuadrados)?|has?|hectareas?)?\.?$/) || [];
  const amount = readAmount(number);
  return amount === null ? null : amount * (unit.startsWith('h') ? 10000 : 1);
}

export const isInChile = ({ lat, lng }) => lat >= -56 && lat <= -17 && lng >= -76.5 && lng <= -66;
// Cuatro decimales, unos 10 metros: la misma precision que muestra el mapa de la web
const toPoint = (lat, lng) => ({ lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) });

/** Acepta "-32.4759, -71.3715" como lo copia Google Maps, con coma decimal, dentro de un enlace, al reves o en grados. */
export function parseCoordinates(text = '') {
  const value = String(text ?? '');
  const degrees = [...value.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*([\d.,]+)\s*(?:"|″|”|'')\s*([NSEOW])/gi)].map(
    ([, d, m, s, side]) => (Number(d) + Number(m) / 60 + Number(s.replace(',', '.')) / 3600) * (/[SOW]/i.test(side) ? -1 : 1)
  );
  if (degrees.length === 2) return toPoint(degrees[0], degrees[1]);
  const match = value.match(/(-?\d{1,3}[.,]\d+)\s*[,;\s]\s*(-?\d{1,3}[.,]\d+)/);
  if (!match) return null;
  const [a, b] = match.slice(1).map((n) => Number(n.replace(',', '.')));
  const [point, swapped] = [toPoint(a, b), toPoint(b, a)];
  return !isInChile(point) && isInChile(swapped) ? swapped : point;
}

/** Quita los telefonos que no son de la oficina: casi siempre son del dueño, de un vecino o de otro corredor. */
export function hidePhones(text) {
  const pattern = /(?:\+?\s*56[\s-]*)?9[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)/g;
  const isForeign = (phone) => !phone.replace(/\D/g, '').endsWith(OFFICE_PHONE);
  let isHidden = false;
  const lines = text.split('\n').flatMap((line) => {
    if (!(line.match(pattern) || []).some(isForeign)) return [line];
    isHidden = true;
    return line.length <= 160 ? [] : [line.replace(pattern, (phone) => (isForeign(phone) ? '' : phone))];
  });
  return { text: lines.join('\n').trim(), isHidden };
}

const isYes = (text) => ['si', 'x', 'true', 'verdadero', '1'].includes(norm(text));

function findRepeated(rows, key) {
  const counts = new Map();
  for (const row of rows) if (norm(row[key])) counts.set(norm(row[key]), (counts.get(norm(row[key])) || 0) + 1);
  return Math.max(0, ...counts.values());
}

/** Señales de que la hoja se dañó completa. Ninguna ocurre al trabajar fila por fila. */
function assertHealthy(rows, properties, broken, known) {
  const isMost = (count, total = rows.length) => count >= 8 && count > total / 3;
  const ids = new Set(rows.map((r) => norm(r.id)));
  const knownIds = Object.keys(known);
  const gone = knownIds.filter((id) => !ids.has(norm(id)));
  const repriced = properties.filter((p) => {
    const ratio = getRoughClp(p) / known[p.id];
    return ratio > 0 && Number.isFinite(ratio) && (ratio > 1.5 || ratio < 1 / 1.5);
  });
  if (!rows.length) throw new SheetError(`La hoja Propiedades está vacía. ${RECOVER}`);
  if (isMost(gone.length, knownIds.length)) {
    throw new SheetError(`Faltan ${gone.length} propiedades que estaban en la planilla. ${RECOVER}. Si ya no van, deja la fila y cambia su Estado a Borrador`);
  }
  for (const [key, name] of [['precio', 'precio'], ['titulo', 'título'], ['descripcion', 'texto en la descripción']]) {
    const count = findRepeated(rows, key);
    if (isMost(count)) throw new SheetError(`${count} propiedades tienen el mismo ${name}: parece copiado hacia abajo por error. ${RECOVER}`);
  }
  if (isMost(repriced.length)) {
    throw new SheetError(`${repriced.length} propiedades cambiaron mucho de precio al mismo tiempo: parece que se ordenó o se pegó una sola columna. ${RECOVER}`);
  }
  if (isMost(broken.length)) {
    throw new SheetError(`${broken.length} propiedades quedaron con datos que no se entienden (${broken[0].text}). ${RECOVER}`);
  }
}

/**
 * Convierte las filas en propiedades con datos limpios. Las que no se deben mostrar no vienen, salvo vendidas y arrendadas.
 * @param {object} options `known`: codigo y precio en pesos de las que ya se ofrecian · `slugs`: el enlace que ya tenia cada codigo
 * @returns {{ properties: object[], problems: { text: string, isSerious: boolean }[] }}
 */
export function readProperties(allRows, { known = {}, slugs = {} } = {}) {
  // Una fila sin titulo ni estado recien se esta llenando
  const rows = allRows.filter((r) => r.titulo || r.estado);
  const problems = [];
  const broken = [];
  const properties = [];
  const seenIds = new Set();
  const seenSlugs = new Set();
  const allIds = new Set(rows.map((r) => r.id));
  const slugOwners = new Map(Object.entries(slugs).filter(([id]) => allIds.has(id)).map(([id, slug]) => [slug, id]));

  for (const r of rows) {
    const name = `Fila ${r.row}${r.id ? ` (${r.id})` : ''}`;
    const warn = (text) => problems.push({ text: `${name}: ${text}`, isSerious: false });
    const fail = (text) => {
      const problem = { text: `${name}: ${text}`, isSerious: true };
      problems.push(problem);
      if (broken.at(-1)?.row !== r.row) broken.push({ row: r.row, text: problem.text });
    };

    const estado = readStatus(r.estado);
    if (estado === 'Borrador') continue;
    const operacion = readOperation(r.operacion);
    const missing = [!r.id && 'código', !r.titulo && 'título', !r.comuna && 'comuna', !r.tipo && 'tipo'].filter(Boolean);
    const hidden =
      (missing.length && `falta ${list(missing)}`) ||
      (!estado && (r.estado ? `el Estado dice ${quote(r.estado)}` : 'el Estado está vacío')) ||
      (!operacion && (r.operacion ? `la Operación dice ${quote(r.operacion)}` : 'la Operación está vacía')) ||
      (seenIds.has(norm(r.id)) && 'el código ya está en otra fila');
    if (hidden && ['Vendida', 'Arrendada'].includes(estado)) continue;
    if (hidden) {
      fail(`${hidden}. No se muestra hasta corregirlo`);
      continue;
    }
    seenIds.add(norm(r.id));
    const isShown = isOffered({ estado });

    const isOnRequest = /^(a )?consultar/.test(norm(r.precio));
    const amount = readAmount(r.precio);
    const inPrice = readCurrency(r.precio);
    const moneda = readCurrency(r.moneda) || (r.moneda ? null : inPrice);
    const clp = getRoughClp({ precio: amount, moneda });
    const [min, max] = PRICE_LIMITS[operacion];
    const priceProblem =
      (!r.precio && 'no tiene precio') ||
      (amount === null && `no se entiende el precio ${quote(r.precio)}`) ||
      (!moneda && (r.moneda ? `la Moneda dice ${quote(r.moneda)}` : 'falta la Moneda')) ||
      (inPrice && inPrice !== moneda && `el precio dice ${quote(r.precio)} y la Moneda, ${moneda}`) ||
      ((clp < min || clp > max) && `revisa el precio: ${moneda} ${r.precio} no parece posible en ${operacion}`);
    const hasPrice = !isOnRequest && !priceProblem;
    if (priceProblem && !isOnRequest && isShown) fail(`${priceProblem}. Se muestra sin precio hasta corregirlo`);

    const readOptional = (key, label, read, limit) => {
      if (!r[key]) return null;
      const value = read(r[key]);
      if (value !== null && value <= limit) return value;
      if (isShown) warn(`no se entiende ${quote(r[key])} en ${label}. Ese dato no se muestra`);
      return null;
    };

    const [place, ...rest] = r.comuna.split(',').map((s) => s.trim());
    const comuna = COMUNAS.find((c) => norm(c) === norm(place));

    const ownSlug = slugify(r.slug.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/*(?:property|propiedad)\//i, ''));
    let slug = ownSlug || slugs[r.id] || slugify(`${r.titulo}-${r.id}`);
    if (seenSlugs.has(slug) || (slugOwners.get(slug) || r.id) !== r.id) {
      warn('su enlace está repetido en otra fila. Se usa uno nuevo');
      slug = slugify(`${r.titulo.slice(0, 60)}-${r.id}`);
    }
    seenSlugs.add(slug);

    const descripcion = hidePhones(r.descripcion);
    const observaciones = hidePhones(r.observacionesPublicas || '');
    if ((descripcion.isHidden || observaciones.isHidden) && isShown) warn('el texto trae un teléfono que no es el de la oficina. Esa parte no se muestra');

    const point = parseCoordinates(r.coordenadas);
    const coordenadas = point && isInChile(point) ? point : null;
    if (r.coordenadas && !coordenadas && isShown) warn('no se entiende la ubicación. Copia las coordenadas desde Google Maps, por ejemplo -32.5087, -71.4492');

    const shows = norm(r.quienMuestra);
    const quienMuestra = { '': '', corredora: 'Corredora', comisionista: 'Comisionista' }[shows] ?? 'Coordinar';
    if (quienMuestra === 'Coordinar' && shows !== 'coordinar' && isShown) warn(`Quien_Muestra dice ${quote(r.quienMuestra)}. El asistente no ofrece horas y te avisa para coordinar`);

    properties.push({
      id: r.id,
      slug,
      slugAntiguo: r.slug || '',
      estado,
      operacion,
      tipo: Object.keys(TYPES).find((type) => TYPES[type].test(norm(r.tipo))) || r.tipo,
      titulo: r.titulo.replace(/\s+/g, ' '),
      comuna: comuna || r.comuna,
      sector: [r.sector, ...(comuna ? rest : [])].filter(Boolean).join(', '),
      precio: hasPrice ? amount : 0,
      moneda: moneda || 'CLP',
      gastosComunesClp: readOptional('gastosComunesClp', 'Gastos comunes', readAmount, 1e7),
      contribucionesClp: readOptional('contribucionesClp', 'Contribuciones', readAmount, 1e8),
      m2Construidos: readOptional('m2Construidos', 'M2 construidos', readArea, 1e6),
      m2Terreno: readOptional('m2Terreno', 'M2 de terreno', readArea, 1e8),
      dormitorios: readOptional('dormitorios', 'Dormitorios', readCount, 20),
      banos: readOptional('banos', 'Baños', readCount, 20),
      estacionamientos: readOptional('estacionamientos', 'Estacionamientos', readCount, 50),
      caracteristicas: (r.caracteristicas || '').split(/[|,;\n]/).map((s) => s.trim()).filter(Boolean),
      mascotas: r.mascotas || '',
      disponibleDesde: r.disponibleDesde || 'Inmediata',
      descripcion: descripcion.text,
      observacionesPublicas: observaciones.text,
      carpetaFotosDrive: r.carpetaFotosDrive || r.id,
      coordenadas,
      modalidadLegal: r.modalidadLegal || '',
      destacada: isYes(r.destacada),
      quienMuestra,
    });
  }

  assertHealthy(rows, properties, broken, known);
  if (rows.length >= 8 && !properties.some(isOffered)) {
    throw new SheetError(`Ninguna propiedad de la planilla está Disponible. ${RECOVER}`);
  }
  return { properties, problems };
}

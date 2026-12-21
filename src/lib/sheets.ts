import crypto from 'node:crypto';
import type { Property, PropertyCurrency, PropertyOperation, PropertyStatus } from './types';

/**
 * Conector de produccion hacia Google Sheets (Base Maestra - Eden Propiedades).
 * Soporta 3 formas de lectura segura:
 *   1. GOOGLE_SHEET_ID + GOOGLE_SERVICE_ACCOUNT_JSON (recomendado: planilla privada)
 *   2. GOOGLE_SHEET_ID + GOOGLE_API_KEY (planilla compartida solo lectura por link)
 *   3. GOOGLE_SHEET_CSV_URL (pestana Propiedades publicada como CSV en la web)
 *
 * GARANTIA DE PRIVACIDAD:
 * Las columnas `Direccion_Exacta_Privada` y `Notas_Internas_NO_COMPARTIR`
 * se descartan aqui y NUNCA se incluyen en el objeto retornado.
 */

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function parseNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/[^\d.,-]/g, '').trim();
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseCoords(raw: string): { lat: number; lng: number } | null {
  if (!raw) return null;
  const parts = raw.split(',').map((p) => Number(p.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    // Redondeo a ~100m para mantener privacidad aproximada en mapa publico
    return { lat: Number(parts[0].toFixed(4)), lng: Number(parts[1].toFixed(4)) };
  }
  return null;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

async function getServiceAccountAccessToken(saJsonRaw: string): Promise<string> {
  const sa = JSON.parse(saJsonRaw) as {
    client_email: string;
    private_key: string;
    token_uri?: string;
  };
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const signature = signer.sign(sa.private_key, 'base64url');
  const assertion = `${header}.${payload}.${signature}`;

  const tokenRes = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`Error autenticando Service Account Google: ${tokenRes.status}`);
  }
  const tokenJson = (await tokenRes.json()) as { access_token: string };
  return tokenJson.access_token;
}

async function fetchRawSheetRows(): Promise<string[][] | null> {
  const csvUrl = process.env.GOOGLE_SHEET_CSV_URL?.trim();
  const sheetId = process.env.GOOGLE_SHEET_ID?.trim();
  const tab = process.env.GOOGLE_SHEET_TAB?.trim() || 'Propiedades';
  const apiKey = process.env.GOOGLE_API_KEY?.trim();
  const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();

  if (sheetId && saJson) {
    const token = await getServiceAccountAccessToken(saJson);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${tab}!A1:Z500`)}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Google Sheets API (SA) error ${res.status}`);
    const data = (await res.json()) as { values?: string[][] };
    return data.values || [];
  }

  if (sheetId && apiKey) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${tab}!A1:Z500`)}?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Google Sheets API (Key) error ${res.status}`);
    const data = (await res.json()) as { values?: string[][] };
    return data.values || [];
  }

  if (csvUrl) {
    const res = await fetch(csvUrl);
    if (!res.ok) throw new Error(`Google Sheets CSV error ${res.status}`);
    const text = await res.text();
    return parseCsv(text.replace(/^\uFEFF/, ''));
  }

  return null;
}

function mapRowsToProperties(
  rows: string[][],
  mediaManifest: Record<string, string[]>,
  r2PublicUrl: string
): Property[] {
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const idx = (name: string) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());

  const get = (r: string[], name: string) => {
    const i = idx(name);
    return i >= 0 && i < r.length ? (r[i] ?? '').trim() : '';
  };

  const results: Property[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const id = get(r, 'ID');
    const titulo = get(r, 'Titulo');
    if (!id || !titulo) continue;

    const estadoRaw = get(r, 'Estado') || 'Disponible';
    const estado = (['Disponible', 'Reservada', 'Vendida', 'Arrendada', 'Borrador'].includes(estadoRaw)
      ? estadoRaw
      : 'Disponible') as PropertyStatus;

    // Solo mostramos en la web propiedades publicables (Disponible / Reservada)
    if (estado === 'Borrador' || estado === 'Vendida' || estado === 'Arrendada') continue;

    const opRaw = get(r, 'Operacion') || 'Venta';
    const operacion = (['Venta', 'Arriendo', 'Arriendo Temporada'].includes(opRaw)
      ? opRaw
      : 'Venta') as PropertyOperation;

    const monedaRaw = get(r, 'Moneda').toUpperCase();
    const moneda: PropertyCurrency = monedaRaw === 'CLP' ? 'CLP' : 'UF';

    const carpeta = get(r, 'Carpeta_Fotos_Drive') || id;
    const manifestFotos = mediaManifest[carpeta] || [];
    const fotos = manifestFotos.map((p) =>
      /^https?:\/\//i.test(p) ? p : `${r2PublicUrl.replace(/\/$/, '')}/${p.replace(/^\//, '')}`
    );

    const slugAntiguo = get(r, 'Slug_Antiguo_Web');
    const slugFromOld = slugAntiguo
      .replace(/^\/?property\//i, '')
      .replace(/^\/+|\/+$/g, '');
    const slug = slugFromOld || slugify(`${titulo}-${id}`);

    const caracteristicas = get(r, 'Caracteristicas')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const descripcion = get(r, 'Descripcion_Comercial');
    const lowerDesc = `${titulo} ${descripcion}`.toLowerCase();
    const modalidadRaw = get(r, 'Modalidad_Legal');
    const modalidadLegal =
      modalidadRaw ||
      (/cesi[oó]n\s+de\s+derechos/.test(lowerDesc)
        ? 'Cesión de derechos'
        : /rol\s+propio/.test(lowerDesc)
          ? 'Rol propio'
          : '');

    const rawSector = get(r, 'Sector');
    const sector = rawSector
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !/^\d{1,5}$/.test(s))
      .join(', ');

    results.push({
      id,
      slug,
      slugAntiguo: slugAntiguo || undefined,
      estado,
      operacion,
      tipo: get(r, 'Tipo') || 'Casa',
      titulo,
      comuna: get(r, 'Comuna') || 'Papudo',
      sector,
      precio: parseNum(get(r, 'Precio')) || 0,
      moneda,
      precioUnidad:
        operacion === 'Arriendo Temporada'
          ? 'por noche'
          : operacion === 'Arriendo'
            ? 'mensual'
            : '',
      gastosComunesClp: parseNum(get(r, 'Gastos_Comunes_CLP')),
      contribucionesClp: parseNum(get(r, 'Contribuciones_CLP')),
      m2Construidos: parseNum(get(r, 'M2_Construidos')),
      m2Terreno: parseNum(get(r, 'M2_Terreno')),
      dormitorios: parseNum(get(r, 'Dormitorios')),
      banos: parseNum(get(r, 'Banos')),
      estacionamientos: parseNum(get(r, 'Estacionamientos')),
      caracteristicas,
      mascotas: get(r, 'Mascotas'),
      disponibleDesde: get(r, 'Disponible_Desde') || 'Inmediata',
      descripcion,
      carpetaFotosDrive: carpeta,
      fotoPortada: fotos[0] || '/images/hero-papudo.jpg',
      fotos: fotos.length > 0 ? fotos : ['/images/hero-papudo.jpg'],
      coordenadas: parseCoords(get(r, 'Coordenadas_Referenciales')),
      observacionesPublicas: get(r, 'Observaciones_Publicas'),
      modalidadLegal,
      // Destacada opcional (si se agrega columna Destacada en Sheets)
      destacada: /^s[ií]|true|1$/i.test(get(r, 'Destacada')),
      fechaPublicacion: get(r, 'Fecha_Publicacion') || new Date().toISOString().slice(0, 10),
    });
  }

  return results;
}

export async function loadPropertiesFromGoogleSheets(
  mediaManifest: Record<string, string[]> = {}
): Promise<Property[] | null> {
  const rows = await fetchRawSheetRows();
  if (!rows) return null;
  const r2PublicUrl = process.env.R2_PUBLIC_URL?.trim() || '';
  return mapRowsToProperties(rows, mediaManifest, r2PublicUrl);
}

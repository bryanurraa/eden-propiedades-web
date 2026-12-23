import { SITE } from '../config/site';
import type { PropertyCurrency, UfInfo } from './types';

let cachedUf: UfInfo | null = null;

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Las mismas fuentes que usa el agente de WhatsApp: el SII publica la tabla oficial y findic.cl queda de respaldo
const SOURCES: Array<{ url: (date: string) => string; read: (res: Response, date: string) => Promise<number> }> = [
  {
    url: (date) => `https://www.sii.cl/valores_y_fechas/uf/uf${date.slice(0, 4)}.htm`,
    read: async (res, date) => {
      const [, month, day] = date.split('-').map(Number);
      const table = (await res.text()).split(`mes_${MONTHS[month - 1]}'`)[1]?.split("class='meses'")[0] || '';
      const cell = table.match(new RegExp(`<strong>${day}</strong></th>\\s*<td[^>]*>\\s*([\\d.]+,\\d+)`));
      return Number(cell?.[1].replace(/\./g, '').replace(',', '.'));
    },
  },
  {
    url: () => 'https://findic.cl/api/uf',
    read: async (res, date) => {
      const { serie } = (await res.json()) as { serie?: Array<{ fecha: string; valor: number }> };
      return Number(serie?.find((s) => String(s.fecha).startsWith(date))?.valor);
    },
  },
];

/** UF del dia en Chile. Si ninguna fuente responde, usa el valor de respaldo sin fecha y avisa en el registro. */
export async function getUfValue(): Promise<UfInfo> {
  if (cachedUf) return cachedUf;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());

  for (const { url, read } of SOURCES) {
    try {
      const res = await fetch(url(today), { signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const valor = await read(res, today);
      if (!(valor > 30000 && valor < 100000)) throw new Error('valor inesperado');
      cachedUf = { valor, fecha: today };
      return cachedUf;
    } catch (err) {
      console.warn(`[Eden] UF no disponible en ${new URL(url(today)).host}: ${err instanceof Error ? err.message : err}`);
    }
  }

  cachedUf = { valor: Number(process.env.UF_FALLBACK_CLP) || SITE.defaultUfFallbackClp, fecha: null };
  return cachedUf;
}

export function formatNumberCL(value: number, maxDecimals = 0): string {
  return new Intl.NumberFormat('es-CL', {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

/** "UF al 23-12-2026: $41.614,21". Sin fecha si las fuentes no respondieron y se uso el valor de respaldo. */
export const describeUf = ({ valor, fecha }: UfInfo): string =>
  `${fecha ? `UF al ${fecha.split('-').reverse().join('-')}` : 'UF referencial'}: $${formatNumberCL(valor, 2)}`;

export function formatPrimaryPrice(
  precio: number,
  moneda: PropertyCurrency,
  unidad?: string
): string {
  if (!precio || precio <= 0) return 'Consultar precio';
  const base =
    moneda === 'UF'
      ? `UF ${formatNumberCL(precio, precio % 1 === 0 ? 0 : 1)}`
      : `$${formatNumberCL(precio, 0)}`;
  if (!unidad) return base;
  return unidad.startsWith('por ') ? `${base} ${unidad}` : `${base} / ${unidad}`;
}

export function formatEquivalentPrice(
  precio: number,
  moneda: PropertyCurrency,
  ufValue: number,
  unidad?: string
): string | null {
  if (!precio || precio <= 0 || unidad === 'por noche') return null;
  if (moneda === 'UF') {
    const clp = Math.round((precio * ufValue) / 100000) * 100000;
    return `≈ $${formatNumberCL(clp, 0)} ref.`;
  }
  if (moneda === 'CLP' && precio >= 5_000_000) {
    const uf = Math.round(precio / ufValue);
    return `≈ UF ${formatNumberCL(uf, 0)} ref.`;
  }
  return null;
}

import { SITE } from '../config/site';
import type { PropertyCurrency, UfInfo } from './types';

let cachedUf: UfInfo | null = null;

/**
 * Obtiene el valor oficial de la UF del dia desde mindicador.cl
 * con respaldo seguro si el entorno de compilacion no tiene red.
 */
export async function getUfValue(): Promise<UfInfo> {
  if (cachedUf) return cachedUf;

  const fallbackVal = Number(process.env.UF_FALLBACK_CLP) || SITE.defaultUfFallbackClp;
  const today = new Date().toISOString().slice(0, 10);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const res = await fetch('https://mindicador.cl/api/uf', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const json = (await res.json()) as {
        serie?: Array<{ fecha: string; valor: number }>;
      };
      const latest = json.serie?.[0];
      if (latest && Number.isFinite(latest.valor) && latest.valor > 30000) {
        cachedUf = {
          valor: latest.valor,
          fecha: latest.fecha.slice(0, 10),
          fuente: 'mindicador.cl',
        };
        return cachedUf;
      }
    }
  } catch {
    // Fallback silencioso si no hay salida a internet en build local
  }

  cachedUf = {
    valor: fallbackVal,
    fecha: today,
    fuente: 'fallback',
  };
  return cachedUf;
}

export function formatNumberCL(value: number, maxDecimals = 0): string {
  return new Intl.NumberFormat('es-CL', {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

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
  return unidad ? `${base} / ${unidad}` : base;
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
    return `≈ CLP ${formatNumberCL(clp, 0)} ref.`;
  }
  if (moneda === 'CLP' && precio >= 5_000_000) {
    const uf = Math.round(precio / ufValue);
    return `≈ UF ${formatNumberCL(uf, 0)} ref.`;
  }
  return null;
}

import { PLACES_API_URL } from '../config/site';
import { formatNumberCL } from './uf';

/**
 * Lugares cercanos a cada propiedad. Los calcula el agente con OpenStreetMap y entrega solo lo que la descripcion no dice.
 * Se piden una vez al publicar. Si el agente no responde, las fichas salen sin esta parte hasta la publicacion siguiente.
 */
export interface NearbyPlace {
  kind: string;
  name: string;
  /** En linea recta, cuando esta tan cerca que se puede ir caminando */
  metres?: number;
  /** Por el camino, en auto */
  km?: number;
  minutes?: number;
}

export interface NearbyPlaces {
  /** Un terreno se ubica con un punto aproximado */
  isApproximate: boolean;
  places: NearbyPlace[];
}

const ATTEMPTS = 3; // el agente demora unos segundos en volver cuando se actualiza
const PAUSE_MS = 10000;

let cached: Promise<Record<string, NearbyPlaces>> | null = null;

async function load(): Promise<Record<string, NearbyPlaces>> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(PLACES_API_URL, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()).properties ?? {};
    } catch (err) {
      if (attempt === ATTEMPTS) {
        console.warn(`[Eden] Fichas sin lugares cercanos: ${err instanceof Error ? err.message : err}`);
        return {};
      }
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
  }
}

export async function getNearbyPlaces(propertyId: string): Promise<NearbyPlaces | undefined> {
  cached ??= load();
  return (await cached)[propertyId];
}

export const formatPlaceDistance = ({ metres = 0, km, minutes }: NearbyPlace): string =>
  minutes ? `${km} km, unos ${minutes} minutos en auto` : `unos ${formatNumberCL(Math.max(1, Math.round(metres / 100)) * 100)} metros en línea recta`;

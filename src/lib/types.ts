export type PropertyStatus =
  | 'Disponible'
  | 'Reservada'
  | 'Vendida'
  | 'Arrendada'
  | 'Borrador';

export type PropertyOperation = 'Venta' | 'Arriendo' | 'Arriendo Temporada';

export type PropertyCurrency = 'UF' | 'CLP';

/**
 * Modelo PUBLICO de propiedad.
 * NOTA DE SEGURIDAD: Los campos privados de Google Sheets
 * (`Direccion_Exacta_Privada` y `Notas_Internas_NO_COMPARTIR`)
 * NUNCA forman parte de este tipo ni se envian al navegador.
 */
export interface Property {
  id: string;
  wpId?: number;
  slug: string;
  slugAntiguo?: string;
  estado: PropertyStatus;
  operacion: PropertyOperation;
  tipo: string;
  titulo: string;
  comuna: string;
  sector: string;
  precio: number;
  moneda: PropertyCurrency;
  precioUnidad?: string;
  gastosComunesClp: number | null;
  contribucionesClp: number | null;
  m2Construidos: number | null;
  m2Terreno: number | null;
  dormitorios: number | null;
  banos: number | null;
  estacionamientos: number | null;
  caracteristicas: string[];
  mascotas: string;
  disponibleDesde: string;
  descripcion: string;
  carpetaFotosDrive: string;
  fotoPortada: string;
  fotos: string[];
  coordenadas: { lat: number; lng: number } | null;
  observacionesPublicas: string;
  modalidadLegal?: string;
  destacada: boolean;
  fechaPublicacion: string;
}

export interface UfInfo {
  valor: number;
  /** null = valor de respaldo: no presentarlo como la UF de hoy */
  fecha: string | null;
}

/**
 * Reglas de los filtros, compartidas por el catalogo y el buscador del inicio.
 * Corren en el navegador: no importar aqui nada que use archivos o credenciales.
 */

/** Parcelas, terrenos y loteos se buscan juntos: para quien compra es la misma busqueda. */
export const isLandType = (tipo: string): boolean => /parcela|terreno|sitio|loteo|campo|proyecto/i.test(tipo);

/** Nombre del filtro al que pertenece cada tipo de la planilla. */
export function getTypeGroup(tipo: string): string {
  if (isLandType(tipo)) return 'Parcelas y terrenos';
  if (/departamento|depto/i.test(tipo)) return 'Departamentos';
  if (/casa|cabaña/i.test(tipo)) return 'Casas';
  return tipo;
}

/** "Arriendo" incluye el arriendo por temporada. */
export const getOperationGroup = (operacion: string): string => (/^arriendo/i.test(operacion) ? 'Arriendo' : 'Venta');

export interface FilterItem {
  operacion: string;
  comuna: string;
  tipo: string;
}

export interface FilterState {
  operacion: string;
  comuna: string;
  tipo: string;
}

/** Compara solo los filtros elegidos. `skip` deja uno fuera, para saber que pasaria al cambiarlo. */
export function matchesFilters(item: FilterItem, state: FilterState, skip?: keyof FilterState): boolean {
  return (['operacion', 'comuna', 'tipo'] as const).every((key) => key === skip || !state[key] || item[key] === state[key]);
}

/**
 * Escribe cuantas propiedades hay en cada opcion y apaga las que no tienen ninguna.
 * La opcion vacia ("Todas") y la elegida siempre quedan disponibles.
 */
export function syncSelect(select: HTMLSelectElement | null, countFor: (value: string) => number): void {
  if (!select) return;
  for (const option of Array.from(select.options)) {
    if (!option.value) continue;
    const label = (option.dataset.label ||= option.text);
    const count = countFor(option.value);
    option.text = count > 0 ? `${label} (${count})` : label;
    option.disabled = count === 0 && !option.selected;
  }
}

/** "Buin, Quinta Normal y San Miguel": comunas sin repetir, primero las que tienen mas propiedades. */
export function listPlaces(comunas: string[]): string {
  const count = (name: string) => comunas.filter((c) => c === name).length;
  const names = [...new Set(comunas)].sort((a, b) => count(b) - count(a) || a.localeCompare(b, 'es'));
  return new Intl.ListFormat('es', { type: 'conjunction' }).format(names);
}

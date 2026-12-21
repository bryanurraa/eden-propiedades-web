# Reporte de Migración y Anomalías Detectadas — `eden-propiedades.cl`

**Fecha extracción:** 21 de diciembre de 2026
**Total propiedades migradas:** 39
**Total fotografías resueltas:** 513

## 1. Resumen del Inventario Real Extraído

### Por Operación
- **Venta:** 38
- **Arriendo Temporada:** 1

### Por Comuna Normalizada
- **Papudo:** 22
- **Los Molles:** 4
- **San Miguel:** 1
- **Buin:** 1
- **San Javier:** 1
- **Quinta Normal:** 1
- **Los Muermos:** 1
- **Paredones:** 1
- **Villa Alemana:** 1
- **Viña del Mar:** 1
- **Estación Central:** 1
- **Puchuncaví:** 1
- **La Ligua:** 1
- **Pichicuy:** 1
- **Huaquén:** 1

## 2. Errores Estructurales del Sitio Anterior Corregidos en Web V1
- Enlace `mailto:` erróneo (`contacto@edenpropiedades.cl` sin guion) → corregido a `contacto@eden-propiedades.cl`.
- Taxonomías duplicadas o con typos en WordPress (`Terreno` y `Terrenos`, slug `prcelas`, `Valle de papudo}`, `Vealle de papudo`, estados en inglés `For Sale`/`New Costruction`) → limpiadas y normalizadas automáticamente.
- Más de 35 páginas basura duplicadas de la plantilla *Houzez* (`about-2`, `contact-2`, `testing`, `packages-2`) → eliminadas.
- Botón de inicio de sesión *"deshabilitado para fines de demostración"* y filtros de regiones extranjeras → eliminados.
- Menús rotos *"Vende tu propiedad"* y *"Arrienda tu propiedad"* → reemplazados por página funcional `/vende-o-arrienda`.
- Instagram actual apunta a `@ebenezer_gestion_inmobiliaria` → dejado parametrizado en `src/config/site.ts` para confirmar cuenta oficial antes de publicar.

## 3. Anomalías Específicas por Propiedad (40 hallazgos para validar con la corredora)

| Código | WP ID | Propiedad | Tipo de Anomalía | Detalle / Acción aplicada en V1 |
| :--- | :---: | :--- | :--- | :--- |
| `EDEN-001` | 20958 | Luminoso Depto. 2D (opción 3D) · Estacionamiento + Bodega · San Miguel | Prefijo de moneda erróneo en WP | Precio crudo="3255", prefijo crudo="3255". Normalizado a UF 3.255. |
| `EDEN-001` | 20958 | Luminoso Depto. 2D (opción 3D) · Estacionamiento + Bodega · San Miguel | Agente distinto mencionado en texto | Menciona "Rodrigo Reyes +56977584568". Confirmar si mantiene contacto directo o deriva al WhatsApp principal. |
| `EDEN-002` | 20935 | Departamento Muelle latorre | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("85, Latorre, Mirador Punta Pite, Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-003` | 20915 | Casa en Papudo 3D+2B+piscina | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-004` | 20901 | Casa en Papudo 3D+2B+Tinaja | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-005` | 20883 | Departamento en primera Linea en Papudo | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Condominio Costa Puyai, 950, Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-006` | 20863 | Propiedad en Papudo 4D+3B a 100 metros de balneario | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Marítima, Casas Sol de Puyai, Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-006` | 20863 | Propiedad en Papudo 4D+3B a 100 metros de balneario | Typo en descripción WP | Decía "www.eden-propiedades.c"; corregido a "www.eden-propiedades.cl". |
| `EDEN-007` | 20840 | Casa en Punta Puyai 4D+3B 140 m2 construidos. | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Paseo Punta Puyai, Punta Puyai, Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-008` | 20821 | Casa en Papudo Punta Puyai 3D+2B+piscina temperada | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Punta Puyai, Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-009` | 20794 | TERRENO EN VENTA · BRISAS DE PAPUDO | Precio con símbolos/puntos en campo numérico | WP guardaba "$32.000.000"; limpiado a entero 32000000 (CLP). |
| `EDEN-009` | 20794 | TERRENO EN VENTA · BRISAS DE PAPUDO | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Brisas de Papudo"). |
| `EDEN-010` | 20749 | Venta de casa en Papudo 4D + 2B 140 m2 | Precio con símbolos/puntos en campo numérico | WP guardaba "$80.000.000"; limpiado a entero 80000000 (CLP). |
| `EDEN-010` | 20749 | Venta de casa en Papudo 4D + 2B 140 m2 | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Aire Mar, Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-011` | 20773 | CASA EN VENTA EN PAPUDO · 4D + 2B | Precio con símbolos/puntos en campo numérico | WP guardaba "$68.000.000"; limpiado a entero 68000000 (CLP). |
| `EDEN-012` | 20651 | Casa en Venta en Papudo · 6D + 2B + Negocio | Precio con símbolos/puntos en campo numérico | WP guardaba "$63.000.000"; limpiado a entero 63000000 (CLP). |
| `EDEN-014` | 20627 | Casa en Venta en Papudo · 5D + 2B | Precio con símbolos/puntos en campo numérico | WP guardaba "$87.000.000"; limpiado a entero 87000000 (CLP). |
| `EDEN-015` | 20559 | Casa en Venta en Papudo · 5D + 2B + 2 Casas | Precio con símbolos/puntos en campo numérico | WP guardaba "$71.000.000"; limpiado a entero 71000000 (CLP). |
| `EDEN-016` | 20539 | Casa en Papudo 4D+1B a puertas cerrada | Precio con símbolos/puntos en campo numérico | WP guardaba "$45.000.000"; limpiado a entero 45000000 (CLP). |
| `EDEN-017` | 20523 | Casa en Buin con Piscina 4D+4B | Comuna vacía en WP | Se infirió "Buin" desde título/dirección ("Pastor José Molina, Jardines de Linderos, Linderos, Buin, Provincia de Maipo, Región Metropolitana de Santiago, 9500708, Chile"). |
| `EDEN-018` | 20485 | Parcela 5.000 m2 en San Javier. | Moneda faltante en WP | Precio crudo="316", prefijo crudo="(vacío)". Normalizado a UF 316. |
| `EDEN-018` | 20485 | Parcela 5.000 m2 en San Javier. | Comuna vacía en WP | Se infirió "San Javier" desde título/dirección ("Ruta L-384, Purapel, San Javier, Provincia de Linares, Región del Maule, Chile"). |
| `EDEN-019` | 20473 | Arriendo por día casa en Papudo sector el romeral | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("El Romeral, Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-020` | 20302 | Venta departamento en Santiago | Moneda faltante en WP | Precio crudo="2081", prefijo crudo="(vacío)". Normalizado a UF 2.081. |
| `EDEN-021` | 20265 | Casa en venta en Papudo | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-022` | 20243 | Parcela en los Molles 5000 m2 ruta 5 norte | Moneda faltante en WP | Precio crudo="1592", prefijo crudo="(vacío)". Normalizado a UF 1.592. |
| `EDEN-023` | 20235 | Parcela en Los Muermos | Moneda faltante en WP | Precio crudo="1347", prefijo crudo="(vacío)". Normalizado a UF 1.347. |
| `EDEN-024` | 20225 | Parcela con casa en Paredones | Precio con símbolos/puntos en campo numérico | WP guardaba "$27.000.000"; limpiado a entero 27000000 (CLP). |
| `EDEN-024` | 20225 | Parcela con casa en Paredones | Comuna vacía en WP | Se infirió "Paredones" desde título/dirección ("Ruta I-572, San Pedro de Alcántara, Paredones, Provincia de Cardenal Caro, Región del Libertador General Bernardo O'Higgins, Chile"). |
| `EDEN-025` | 20133 | Venta de casa en Villa Alemana COD 112 | Moneda faltante en WP | Precio crudo="3190", prefijo crudo="(vacío)". Normalizado a UF 3.190. |
| `EDEN-026` | 19904 | 2 Cabañas en papudo 4D+2B | Moneda faltante en WP | Precio crudo="1840", prefijo crudo="(vacío)". Normalizado a UF 1.840. |
| `EDEN-026` | 19904 | 2 Cabañas en papudo 4D+2B | Comuna vacía en WP | Se infirió "Papudo" desde título/dirección ("Papudo, Provincia de Petorca, Región de Valparaíso, Chile"). |
| `EDEN-027` | 19894 | Terreno en viña del mar | Moneda faltante en WP | Precio crudo="5150", prefijo crudo="(vacío)". Normalizado a UF 5.150. |
| `EDEN-028` | 19871 | Departamento en Estacion central. | Moneda faltante en WP | Precio crudo="1716", prefijo crudo="(vacío)". Normalizado a UF 1.716. |
| `EDEN-031` | 19563 | Proyecto Mirador Del Valle | Moneda faltante en WP | Precio crudo="859", prefijo crudo="(vacío)". Normalizado a UF 859. |
| `EDEN-032` | 19433 | Venta de hermosa casa en Papudo | Moneda faltante en WP | Precio crudo="1790", prefijo crudo="(vacío)". Normalizado a UF 1.790. |
| `EDEN-033` | 19423 | Venta de propiedad en Papudo | Moneda faltante en WP | Precio crudo="1300", prefijo crudo="(vacío)". Normalizado a UF 1.300. |
| `EDEN-035` | 19364 | Proyecto Pinamar en Puchuncavi | Moneda faltante en WP | Precio crudo="368", prefijo crudo="(vacío)". Normalizado a UF 368. |
| `EDEN-036` | 19317 | Condominio campo valle | Moneda faltante en WP | Precio crudo="638", prefijo crudo="(vacío)". Normalizado a UF 638. |
| `EDEN-037` | 19305 | Parcela de 5000 M2 en Pichicuy | Precio con símbolos/puntos en campo numérico | WP guardaba "$54.000.000"; limpiado a entero 54000000 (CLP). |

## 4. Validación Rápida Requerida Antes de Publicar en `eden-propiedades.cl`
1. Revisar columna `Estado` de las 39 propiedades (confirmar cuáles siguen `Disponible` y cuáles ya están `Vendida`/`Arrendada`).
2. Verificar los precios marcados con **Moneda faltante** o **Prefijo erróneo** (ej. `EDEN-001` San Miguel UF 3.255, `EDEN-004` Papudo CLP 63.000.000).
3. Completar columnas nuevas que el sitio viejo no tenía (`Gastos_Comunes_CLP`, `Contribuciones_CLP`, `Mascotas`, `Notas_Internas_NO_COMPARTIR`).
4. Confirmar si `EDEN-001` (que menciona al agente Rodrigo Reyes) debe usar el WhatsApp principal o un contacto particular.
5. Confirmar URL oficial de Instagram y logo original en alta resolución.

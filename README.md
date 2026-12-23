# Eden Propiedades — Sitio Web Oficial V1

Sitio web moderno y publicable para **Eden Propiedades** (`eden-propiedades.cl`), construido con **Astro 5 + Tailwind CSS v4** para alojamiento gratuito comercial en **Cloudflare Pages**, conectado a la **Base Maestra en Google Sheets + Google Drive (vía Cloudflare R2)** y pre-poblado con las **39 propiedades reales migradas** desde el sitio WordPress actual.

---

## Estructura del Proyecto

- `src/config/site.ts`: **Archivo central de configuración** con los 20 supuestos (`S-01` a `S-20`: teléfonos, correo, dirección, redes, servicios). Al validar con la corredora, todo se ajusta aquí.
- `scripts/property-sheet.mjs`: cómo se lee la pestaña `Propiedades`. Busca las columnas por su título, no pide las privadas (`Direccion_Exacta_Privada`, `Notas_Internas_NO_COMPARTIR`, comisiones), oculta lo que no se entiende y, si la hoja parece dañada, detiene la publicación. Es el mismo archivo que `src/propertySheet.mjs` del asistente: si se cambia uno, se copia al otro.
- `src/lib/properties.ts`: Capa dual `DATA_SOURCE=seed` (39 propiedades migradas en `src/data/properties.seed.json`) o `DATA_SOURCE=google` (lectura en vivo desde Google Sheets + fotos R2).
- `src/lib/uf.ts`: Conversor automático **UF ↔ CLP** con el valor oficial del día que publica el SII (respaldo: `findic.cl`).
- `src/config/site.ts` → `MORTGAGE`: tasa y plazo con que parte la calculadora de dividendo, y la tasa con beneficio del Estado. Se cambian a mano: conviene revisarlas de vez en cuando.
- `public/_redirects`: **100 reglas de redirección 301** desde las antiguas URLs de WordPress (`/property/<slug>/`, `/status/venta/`, `/city/...`) hacia las nuevas rutas limpias.
- Estadísticas: `BaseLayout.astro` avisa al agente cada visita, búsqueda y contacto, sin cookies ni datos personales. Se ven en el panel del agente, en `/estadisticas`.
- `scripts/small-photos.mjs`: al sincronizar con Drive crea copias livianas de cada foto. `photoSet()` (`src/lib/photos.ts`) hace que cada pantalla baje la que necesita.
- `src/components/WebChat.astro`: chat de la página, que responde el agente (`CHAT_API_URL`). Informa y recomienda; las visitas, las ofertas y las gestiones siguen por WhatsApp, con el botón que aparece bajo la respuesta. El tope de gasto diario se ajusta en el agente con `WEB_CHAT_DAILY_CLP`; con `0`, el chat invita a escribir por WhatsApp.
- `src/components/FormSender.astro`: envía los formularios (ficha, "Avísame" de la búsqueda, `/vende-o-arrienda` y `/contacto`) al agente (`FORM_API_URL` en `site.ts`), que los anota en la planilla de interesados y avisa a la corredora. Si no responde, ofrece mandar lo mismo por WhatsApp.
- `src/components/SearchNotice.astro`: "Avísame", bajo los resultados de la búsqueda. Parte con los filtros elegidos y queda en la planilla de interesados. El aviso lo da la corredora.
- `src/lib/nearby.ts`: playa, colegio, centro de salud y hospital cercanos a cada propiedad. Los entrega el agente al publicar (`PLACES_API_URL`), solo cuando la descripción no dice la distancia.
- `scripts/sync-drive-to-r2.mjs`: Sincronizador de carpetas de fotos desde **Google Drive → Cloudflare R2** (evita errores 403 por *hotlinking* directo de Drive).
- `scripts/google-apps-script-publicar.gs`: Código para agregar el botón **"🏡 Eden Propiedades → 🚀 Publicar cambios en la página web"** dentro de Google Sheets.
- `data/propiedades_migradas_para_sheets.csv`: Las **39 propiedades reales** listas para importar en la pestaña `Propiedades` de la Base Maestra.
- `docs/reporte_anomalias_migracion.md`: Auditoría detallada de **40 anomalías** detectadas en el WordPress antiguo para validar con la corredora.

---

## Ejecución Local

Si usas el Node.js portátil instalado en `C:\Users\baurra\Proyectos\.tools\node-v26.15.1-win-x64`:

```powershell
$env:Path = "C:\Users\baurra\Proyectos\.tools\node-v26.15.1-win-x64;" + $env:Path
npm.cmd run dev      # Previsualizar en http://localhost:4321
npm.cmd run build    # Generar carpeta estática dist/ lista para producción
```

---

## Publicación

Cada cambio en `main` publica la web, y además se rehace sola con la planilla (`.github/workflows/deploy-github-pages.yml`). Está programada cada 30 minutos, pero GitHub salta muchas ejecuciones: en la práctica pasa cada 4 a 7 horas. Para publicar al tiro: **Actions → Publicar la web → Run workflow**. Hoy la dirección oficial es la de GitHub Pages.

### Copia en Cloudflare Pages

Se activa sola al crear estos datos en GitHub, en **Settings → Secrets and variables → Actions**:

| Tipo | Nombre | Valor |
| --- | --- | --- |
| Secret | `CLOUDFLARE_API_TOKEN` | Token de Cloudflare con el permiso *Account · Cloudflare Pages · Edit* |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | Identificador de la cuenta de Cloudflare |
| Variable | `CLOUDFLARE_PROJECT` | `eden-propiedades` |

Queda en `https://eden-propiedades.pages.dev`, sin aparecer en Google (`public/_headers`). Solo se vuelve a subir si algo cambió.

### Conectar `eden-propiedades.cl`

1. **Proteger el correo.** El dominio y `contacto@eden-propiedades.cl` están en el mismo servidor del hosting antiguo. Respalda los correos y no canceles ese hosting hasta moverlos.
2. En Cloudflare, agrega el dominio y revisa que copie todos los registros. El MX debe apuntar a `mail.eden-propiedades.cl`, sin proxy, y no al dominio raíz.
3. En `nic.cl`, reemplaza los servidores de nombre por los dos que entrega Cloudflare.
4. En **Cloudflare Pages → Custom domains**, agrega `eden-propiedades.cl` y `www`.
5. En GitHub, crea la variable `CLOUDFLARE_SITE_URL` con `https://eden-propiedades.cl`, y en el agente cambia `SITE_URL` a la misma dirección.

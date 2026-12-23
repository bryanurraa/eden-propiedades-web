# Eden Propiedades — Sitio Web Oficial V1

Sitio web moderno y publicable para **Eden Propiedades** (`eden-propiedades.cl`), construido con **Astro 5 + Tailwind CSS v4** para alojamiento gratuito comercial en **Cloudflare Pages**, conectado a la **Base Maestra en Google Sheets + Google Drive (vía Cloudflare R2)** y pre-poblado con las **39 propiedades reales migradas** desde el sitio WordPress actual.

---

## Estructura del Proyecto

- `src/config/site.ts`: **Archivo central de configuración** con los 20 supuestos (`S-01` a `S-20`: teléfonos, correo, dirección, redes, servicios). Al validar con la corredora, todo se ajusta aquí.
- `src/lib/sheets.ts`: Conector oficial a **Google Sheets** (Service Account, API Key o CSV publicado). Descarta en servidor las columnas privadas (`Direccion_Exacta_Privada` y `Notas_Internas_NO_COMPARTIR`) para que **nunca** lleguen al navegador.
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

## Publicación en Cloudflare Pages (Costo USD 0/mes)

1. Sube esta carpeta a un repositorio privado en **GitHub**.
2. En **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, elige el repositorio:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Quedará publicada inmediatamente en una URL de pruebas (`https://eden-propiedades.pages.dev`) para que la corredora valide cada ficha desde su celular.
4. **Conectar Google Sheets + Drive:**
   - Sube `Base_Maestra_Eden_Propiedades.xlsx` a Google Drive, guárdalo como Google Sheets e importa `data/propiedades_migradas_para_sheets.csv` en la pestaña `Propiedades`.
   - Configura las variables de `.env.example` en **Cloudflare Pages → Settings → Environment variables** cambiando `DATA_SOURCE=google`.
   - Crea un **Deploy Hook** en Cloudflare Pages y pégalo en `scripts/google-apps-script-publicar.gs` dentro de Google Sheets (*Extensiones → Apps Script*).
5. **Conectar dominio `eden-propiedades.cl` (IMPORTANTE — proteger correos):**
   - **Antes** de cambiar DNS en NIC Chile (`nic.cl`), audita y respalda el correo `contacto@eden-propiedades.cl` (migrar a Cloudflare Email Routing, Zoho Mail o Google Workspace si hoy vive en el cPanel de Go Creative).
   - Apunta los Name Servers de `nic.cl` a Cloudflare y vincula `eden-propiedades.cl` en **Cloudflare Pages → Custom domains**.

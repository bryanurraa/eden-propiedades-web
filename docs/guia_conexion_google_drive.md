# Guía Paso a Paso: Conectar tu Google Drive y Google Sheets en Vivo (Una Sola Vez · ~10 min)

> **Resultado al terminar estos 4 bloques:**  
> - La corredora **solo usa Google Sheets y Google Drive** (jamás entra a GitHub).  
> - Al cambiar un precio, agregar `EDEN-040` o reemplazar `hero.jpg` en `00_Sitio_Web_Portadas/`, la web `https://bryanurraa.github.io/eden-propiedades-web/` se actualiza **automáticamente cada 30 minutos** o **al instante (~60 s)** con el botón **"🏡 Eden Propiedades → 🚀 Publicar cambios"** dentro de Google Sheets.

---

## Paso 1 — Subir la carpeta preparada a tu Google Drive (2 minutos)

1. Abre **Google Drive** (https://drive.google.com) con tu cuenta (o la cuenta Google de Eden Propiedades).
2. Crea una carpeta nueva llamada **`Eden Propiedades`**.
3. Abre en tu computador la carpeta ya lista:  
   **`C:\Users\baurra\Proyectos\eden-propiedades-web\para_subir_a_google_drive\`**
4. Arrastra los **3 elementos** que hay adentro hacia tu carpeta **`Eden Propiedades`** en Google Drive:
   - `Base_Maestra_Eden_Propiedades_39_Reales.xlsx` *(ya trae las 5 pestañas + las 39 propiedades limpias)*
   - `00_Sitio_Web_Portadas` *(carpeta con `hero.jpg`, `nosotros.jpg`, `logo.png` y subcarpeta `zonas/`)*
   - `Fotos_Propiedades` *(carpeta con `EDEN-001` a `EDEN-039`, 513 fotos ya con portadas mejoradas)*
5. Una vez subido el archivo `.xlsx`, hazle **doble clic** (o clic derecho → *Abrir con Hojas de cálculo de Google*) → menú **Archivo → Guardar como hoja de cálculo de Google**. *(Luego puedes borrar el `.xlsx` original para no confundirlos).*
6. **Anota estos 2 IDs desde la barra de direcciones del navegador:**
   - **`GOOGLE_DRIVE_ROOT_FOLDER_ID`**: entra a tu carpeta raíz `Eden Propiedades` en Drive y copia el código después de `/folders/` *(ej. `1aBcDeFgHiJkLmNoPqRsTuVwXyZ`)*.
   - **`GOOGLE_SHEET_ID`**: abre la hoja de Google Sheets recién guardada y copia el código entre `/d/` y `/edit` *(ej. `1xYzAbCdEf...`)*.
7. **Compartir con la corredora:** clic derecho en la carpeta raíz `Eden Propiedades` → **Compartir** → agrega su correo Gmail como **Editora**.

---

## Paso 2 — Crear el robot lector gratuito en Google Cloud (4 minutos · Sin tarjeta)

Esto permite que tu sitio lea la planilla **manteniéndola 100% privada** (las columnas rojas nunca salen a la web).

1. Entra a https://console.cloud.google.com/ y crea un proyecto nuevo llamado **`eden-propiedades-web`**.
2. En el menú izquierdo ve a **APIs y servicios → Biblioteca** y habilita estas **2 APIs**:
   - **Google Sheets API** → clic en *Habilitar*.
   - **Google Drive API** → clic en *Habilitar*.
3. Ve a **IAM y administración → Cuentas de servicio** → **+ Crear cuenta de servicio**:
   - Nombre: `eden-web-sync` → clic en **Crear y continuar** → **Listo** *(no necesita roles en IAM)*.
4. Haz clic en la cuenta recién creada (`eden-web-sync@...iam.gserviceaccount.com`):
   - **Copia ese correo completo.**
   - Ve a la pestaña **Claves** → **Agregar clave → Crear clave nueva → JSON → Crear**. Se descargará un archivo `.json` en tu PC.
5. Vuelve a **Google Drive** → clic derecho en la carpeta raíz **`Eden Propiedades`** → **Compartir** → pega el correo `eden-web-sync@...iam.gserviceaccount.com` con permiso **Lector** (desmarca *"Notificar a los usuarios"*) → **Compartir**.  
   *(Al compartir la carpeta raíz, el robot hereda automáticamente acceso a la planilla, a `00_Sitio_Web_Portadas` y a todas las carpetas `EDEN-XXX` presentes y futuras).*

---

## Paso 3 — Conectar Google Drive con tu repositorio en GitHub (2 minutos)

1. Primero haz **`Sync Changes`** (o `git push`) en tu **VS Code** para subir el último código al repositorio.
2. Abre la configuración de variables de Actions de tu repo:  
   https://github.com/bryanurraa/eden-propiedades-web/settings/secrets/actions
3. En la pestaña **Variables** → clic en **New repository variable** y crea estas **3 variables**:
   - `DATA_SOURCE` = `google`
   - `GOOGLE_SHEET_ID` = *(el ID que copiaste del Google Sheet)*
   - `GOOGLE_DRIVE_ROOT_FOLDER_ID` = *(el ID que copiaste de la carpeta raíz `Eden Propiedades`)*
4. En la pestaña **Secrets** → clic en **New repository secret** y crea este **1 secret**:
   - `GOOGLE_SERVICE_ACCOUNT_JSON` = *(abre el archivo `.json` descargado con Bloc de notas, copia todo su texto desde `{` hasta `}` y pégalo aquí)*.
5. Prueba en vivo: entra a https://github.com/bryanurraa/eden-propiedades-web/actions/workflows/deploy-github-pages.yml → **`Run workflow`**.  
   En el primer build bajará y optimizará tus 513 fotos a WebP (~1–2 min); los siguientes builds usarán caché y tardarán **~35–45 segundos**!

---

## Paso 4 — Activar el botón "🚀 Publicar cambios" dentro de Google Sheets (2 minutos · Opcional)

Si además del sincronizador automático cada 30 minutos quieres que la corredora pueda publicar un cambio **al instante en 1 clic** sin entrar jamás a GitHub:

1. En GitHub crea un token limitado **solo** a disparar builds de este repo:  
   https://github.com/settings/personal-access-tokens/new
   - **Token name:** `eden-sheets-publicar`
   - **Repository access:** *Only select repositories* → `eden-propiedades-web`
   - **Repository permissions → Actions:** **`Read and write`** *(todo lo demás en No access)* → **Generate token** y cópialo.
2. Abre tu planilla en **Google Sheets** → menú **Extensiones → Apps Script**.
3. Borra el texto que trae, pega el contenido de [google-apps-script-publicar.gs](file:///C:/Users/baurra/Proyectos/eden-propiedades-web/scripts/google-apps-script-publicar.gs) y reemplaza `PEGA_AQUI_TU_TOKEN_GITHUB_CON_SOLO_ACTIONS_WRITE` por el token recién generado.
4. Guarda (`Ctrl+S`) y recarga tu Google Sheet: aparecerá el menú **`🏡 Eden Propiedades`** arriba con los botones **`🚀 Publicar cambios en la página web`** y **`🔎 Validar planilla antes de publicar`**.

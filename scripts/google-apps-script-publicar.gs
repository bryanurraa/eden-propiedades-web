/**
 * GOOGLE APPS SCRIPT — BOTON "PUBLICAR CAMBIOS EN LA WEB" (SIN TOCAR GITHUB)
 * --------------------------------------------------------------------------
 * Instalacion en Google Sheets ("Base Maestra - Eden Propiedades"):
 * 1. Abre tu hoja en Google Sheets > menu Extensiones > Apps Script.
 * 2. Borra el codigo inicial y pega TODO este archivo.
 * 3. Configura abajo segun donde este publicada la web:
 *    - MODO GITHUB PAGES (pruebas actuales): llena GITHUB_TOKEN (Fine-Grained PAT con solo permiso Actions: Write).
 *    - MODO CLOUDFLARE PAGES (produccion): pega CLOUDFLARE_DEPLOY_HOOK_URL y cambia PUBLISH_MODE a 'cloudflare'.
 * 4. Guarda (Ctrl+S) y recarga Google Sheets: aparecera el menu "🏡 Eden Propiedades".
 */

const PUBLISH_MODE = 'github'; // 'github' (pruebas actuales) o 'cloudflare' (produccion definitiva)

// Opcion A: GitHub Pages (pruebas actuales en bryanurraa.github.io/eden-propiedades-web)
const GITHUB_OWNER = 'bryanurraa';
const GITHUB_REPO = 'eden-propiedades-web';
const GITHUB_WORKFLOW = 'deploy-github-pages.yml';
const GITHUB_TOKEN = 'PEGA_AQUI_TU_TOKEN_GITHUB_CON_SOLO_ACTIONS_WRITE';

// Opcion B: Cloudflare Pages (produccion eden-propiedades.cl)
const CLOUDFLARE_DEPLOY_HOOK_URL = 'PEGA_AQUI_TU_CLOUDFLARE_DEPLOY_HOOK_URL';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏡 Eden Propiedades')
    .addItem('🚀 Publicar cambios en la página web', 'publicarCambiosWeb')
    .addItem('🔎 Validar planilla antes de publicar', 'validarPlanilla')
    .addToUi();
}

function publicarCambiosWeb() {
  const ui = SpreadsheetApp.getUi();

  try {
    let res;
    if (PUBLISH_MODE === 'cloudflare') {
      if (!CLOUDFLARE_DEPLOY_HOOK_URL || CLOUDFLARE_DEPLOY_HOOK_URL.indexOf('https://api.cloudflare.com/') !== 0) {
        ui.alert('Falta configurar', 'Pega tu CLOUDFLARE_DEPLOY_HOOK_URL en Extensiones > Apps Script.', ui.ButtonSet.OK);
        return;
      }
      res = UrlFetchApp.fetch(CLOUDFLARE_DEPLOY_HOOK_URL, { method: 'post', muteHttpExceptions: true });
    } else {
      if (!GITHUB_TOKEN || GITHUB_TOKEN.indexOf('PEGA_AQUI') === 0) {
        ui.alert('Falta configurar', 'Pega tu GITHUB_TOKEN (permiso solo Actions: Write) en Extensiones > Apps Script.', ui.ButtonSet.OK);
        return;
      }
      const url = 'https://api.github.com/repos/' + GITHUB_OWNER + '/' + GITHUB_REPO + '/actions/workflows/' + GITHUB_WORKFLOW + '/dispatches';
      res = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        headers: {
          Authorization: 'Bearer ' + GITHUB_TOKEN,
          Accept: 'application/vnd.github+json',
        },
        payload: JSON.stringify({ ref: 'main' }),
        muteHttpExceptions: true,
      });
    }

    const code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      ui.alert(
        '¡Publicación iniciada!',
        'Los cambios de tu planilla y fotos de Drive se están publicando. En aproximadamente 60 segundos aparecerán actualizados en la página web.',
        ui.ButtonSet.OK
      );
    } else {
      ui.alert('No se pudo iniciar la publicación', 'Código ' + code + ': ' + res.getContentText(), ui.ButtonSet.OK);
    }
  } catch (err) {
    ui.alert('Error de conexión', String(err), ui.ButtonSet.OK);
  }
}

function validarPlanilla() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Propiedades');
  if (!sheet) {
    ui.alert('No se encontró la pestaña "Propiedades".');
    return;
  }
  const values = sheet.getDataRange().getValues();
  const seenIds = {};
  const issues = [];
  for (let i = 1; i < values.length; i++) {
    const [id, estado, operacion, tipo, titulo, comuna, , precio, moneda] = values[i];
    if (!id && !titulo) continue;
    const rowNum = i + 1;
    if (!id) issues.push('Fila ' + rowNum + ': falta ID (ej. EDEN-040)');
    else if (seenIds[id]) issues.push('Fila ' + rowNum + ': ID duplicado (' + id + ')');
    else seenIds[id] = true;

    if (!titulo) issues.push('Fila ' + rowNum + ': falta Título');
    if (!comuna) issues.push('Fila ' + rowNum + ' (' + id + '): falta Comuna');
    if (!precio || isNaN(Number(precio))) issues.push('Fila ' + rowNum + ' (' + id + '): Precio debe ser solo número sin $ ni puntos');
    if (moneda !== 'UF' && moneda !== 'CLP') issues.push('Fila ' + rowNum + ' (' + id + '): Moneda debe ser UF o CLP');
    if (!estado || !operacion || !tipo) issues.push('Fila ' + rowNum + ' (' + id + '): falta Estado, Operación o Tipo');
  }
  if (issues.length === 0) {
    ui.alert('¡Planilla impecable!', 'Todas las filas tienen ID único, título, comuna, precio numérico y moneda válidos.', ui.ButtonSet.OK);
  } else {
    ui.alert('Se encontraron ' + issues.length + ' detalles por corregir:', issues.slice(0, 15).join('\n'), ui.ButtonSet.OK);
  }
}

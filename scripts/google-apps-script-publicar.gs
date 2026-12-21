/**
 * GOOGLE APPS SCRIPT — BOTON "PUBLICAR CAMBIOS EN LA WEB"
 * -------------------------------------------------------
 * Instrucciones de instalacion en Google Sheets (Base Maestra Eden Propiedades):
 * 1. Abre tu hoja de calculo en Google Sheets.
 * 2. Ve al menu: Extensiones > Apps Script.
 * 3. Borra el contenido de ejemplo y pega todo este archivo.
 * 4. Reemplaza CLOUDFLARE_DEPLOY_HOOK_URL con el Deploy Hook generado en:
 *    Cloudflare Pages > tu proyecto > Settings > Builds & deployments > Deploy hooks.
 * 5. Guarda y recarga Google Sheets: aparecera el menu "Eden Propiedades".
 */

const CLOUDFLARE_DEPLOY_HOOK_URL = 'PEGA_AQUI_TU_CLOUDFLARE_DEPLOY_HOOK_URL';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏡 Eden Propiedades')
    .addItem('🚀 Publicar cambios en la página web', 'publicarCambiosWeb')
    .addItem('🔎 Validar filas obligatorias', 'validarPlanilla')
    .addToUi();
}

function publicarCambiosWeb() {
  const ui = SpreadsheetApp.getUi();
  if (!CLOUDFLARE_DEPLOY_HOOK_URL || CLOUDFLARE_DEPLOY_HOOK_URL.indexOf('https://api.cloudflare.com/') !== 0) {
    ui.alert(
      'Falta configurar el enlace de publicación',
      'Abre Extensiones > Apps Script y reemplaza CLOUDFLARE_DEPLOY_HOOK_URL por el Deploy Hook de Cloudflare Pages.',
      ui.ButtonSet.OK
    );
    return;
  }

  try {
    const res = UrlFetchApp.fetch(CLOUDFLARE_DEPLOY_HOOK_URL, {
      method: 'post',
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
      ui.alert(
        '¡Publicación iniciada!',
        'Los cambios de tu planilla se están publicando en eden-propiedades.cl. En 45–60 segundos estarán visibles en la web.',
        ui.ButtonSet.OK
      );
    } else {
      ui.alert('Error al publicar', 'Cloudflare respondió código ' + res.getResponseCode() + ': ' + res.getContentText(), ui.ButtonSet.OK);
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
  const issues = [];
  for (let i = 1; i < values.length; i++) {
    const [id, estado, operacion, tipo, titulo, comuna, , precio, moneda] = values[i];
    if (!id && !titulo) continue;
    if (!id) issues.push('Fila ' + (i + 1) + ': falta ID (ej. EDEN-040)');
    if (!titulo) issues.push('Fila ' + (i + 1) + ': falta Título');
    if (!comuna) issues.push('Fila ' + (i + 1) + ' (' + id + '): falta Comuna');
    if (!precio || isNaN(Number(precio))) issues.push('Fila ' + (i + 1) + ' (' + id + '): Precio debe ser numérico sin símbolos');
    if (moneda !== 'UF' && moneda !== 'CLP') issues.push('Fila ' + (i + 1) + ' (' + id + '): Moneda debe ser UF o CLP');
    if (!estado || !operacion || !tipo) issues.push('Fila ' + (i + 1) + ' (' + id + '): falta Estado, Operación o Tipo');
  }
  if (issues.length === 0) {
    ui.alert('¡Planilla impecable!', 'Todas las filas tienen ID, título, comuna, precio numérico y moneda válidos.', ui.ButtonSet.OK);
  } else {
    ui.alert('Se encontraron ' + issues.length + ' detalles por corregir:', issues.slice(0, 12).join('\n'), ui.ButtonSet.OK);
  }
}

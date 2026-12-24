const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const servicePath = path.join(root, 'Backend/Gestor de intranet SUNARP/DirectoryMovementsService.js');
const movementUiPath = path.join(root, 'Backend/Gestor de intranet SUNARP/DirectoryMovementsScripts.html');
const directoryUiPath = path.join(root, 'Backend/Gestor de intranet SUNARP/DirectoryScripts.html');
const viewPath = path.join(root, 'Backend/Gestor de intranet SUNARP/ViewDirectorios.html');
const indexPath = path.join(root, 'Backend/Gestor de intranet SUNARP/Index.html');
const sunarpUiScriptsPath = path.join(root, 'Backend/SUNARP UI/UIScripts.html');

const serviceSource = fs.readFileSync(servicePath, 'utf8');
const movementUiSource = fs.readFileSync(movementUiPath, 'utf8');
const directoryUiSource = fs.readFileSync(directoryUiPath, 'utf8');
const viewSource = fs.readFileSync(viewPath, 'utf8');
const indexSource = fs.readFileSync(indexPath, 'utf8');
const sunarpUiScriptsSource = fs.readFileSync(sunarpUiScriptsPath, 'utf8');

function extractScript(source, label) {
  const startTag = source.indexOf('<script>');
  assert.notEqual(startTag, -1, label + ' debe incluir un bloque script.');
  const start = startTag + '<script>'.length;
  const end = source.indexOf('</script>', start);
  assert.notEqual(end, -1, label + ' debe cerrar el bloque script.');
  return source.slice(start, end);
}

test('el servicio y las interfaces de movimientos tienen sintaxis JavaScript válida', () => {
  assert.doesNotThrow(() => new vm.Script(serviceSource));
  assert.doesNotThrow(() => new vm.Script(extractScript(movementUiSource, 'DirectoryMovementsScripts')));
  assert.doesNotThrow(() => new vm.Script(extractScript(directoryUiSource, 'DirectoryScripts')));
  assert.doesNotThrow(() => new vm.Script(extractScript(sunarpUiScriptsSource, 'SUNARP UI')));
});

test('el servidor exige una observación no vacía al cambiar la solicitud a OBSERVADA', () => {
  assert.match(serviceSource, /targetState === 'OBSERVADA' && !note/);
  assert.match(serviceSource, /if \(note\.length > 1000\)/);
});

test('observar captura el texto mediante SweetAlert2 centralizado en SUNARP UI', () => {
  const start = movementUiSource.indexOf('async function changeStatus(request,nextState)');
  const end = movementUiSource.indexOf('async function executeRequest(request)', start);
  const changeStatusSource = movementUiSource.slice(start, end);
  assert.match(changeStatusSource, /SUNARPUI\.requestText\(/);
  assert.doesNotMatch(changeStatusSource, /window\.prompt|window\.alert/);
  assert.match(sunarpUiScriptsSource, /async function requestText\(options = \{\}\)/);
  assert.match(sunarpUiScriptsSource, /window\.Swal\.fire\(config\)/);
  assert.match(sunarpUiScriptsSource, /requestText,/);
  assert.match(changeStatusSource, /maxLength:1000/);
  assert.match(changeStatusSource, /requiredMessage:/);
});

test('la hoja de solicitudes utiliza exactamente los 16 encabezados acordados', () => {
  const context = vm.createContext({});
  vm.runInContext(
    serviceSource + '\nthis.movementHeaders = Array.from(DIRECTORY_MOVEMENT_HEADERS);',
    context,
    { filename: 'DirectoryMovementsService.js' }
  );
  const headers = Array.from(context.movementHeaders);
  assert.deepEqual(headers, [
    'solicitud_id',
    'persona_id',
    'tipo_movimiento_id',
    'asignacion_origen_id',
    'estructura_local_destino_id',
    'local_destino_id',
    'cargo_destino_id',
    'condicion_cargo_destino',
    'anexo_destino',
    'fecha_inicio',
    'fecha_fin_prevista',
    'motivo',
    'documento_sustento',
    'estado',
    'observaciones',
    'asignacion_destino_id'
  ]);
  for (const excluded of [
    'canal_solicitud',
    'sede_destino_id',
    'solicitante_persona_id',
    'fecha_solicitud',
    'revisor_persona_id',
    'fecha_revision',
    'fecha_ejecucion',
    'solicitud_relacionada_id'
  ]) {
    assert.equal(headers.includes(excluded), false, excluded + ' no debe duplicar auditoría ni datos derivados.');
  }
});

test('los identificadores de tipo solo admiten destaque, rotación y concurso', () => {
  const context = vm.createContext({});
  vm.runInContext(
    serviceSource + '\nthis.movementTypes = Array.from(DIRECTORY_MOVEMENT_TYPES);',
    context,
    { filename: 'DirectoryMovementsService.js' }
  );
  assert.deepEqual(Array.from(context.movementTypes), ['DESTAQUE', 'ROTACION', 'CONCURSO']);
  assert.equal(context.movementTypes.includes('TRASLADO'), false);
  assert.equal(context.movementTypes.includes('RETORNO'), false);
});

test('la normalización de fechas admite los valores reales de Sheets y rechaza fechas imposibles', () => {
  const context = vm.createContext({
    _directoryText_: value => String(value === null || value === undefined ? '' : value).trim(),
    Utilities: {
      formatDate: (date) => date.toISOString().slice(0, 10)
    },
    Session: { getScriptTimeZone: () => 'America/Lima' }
  });
  vm.runInContext(
    serviceSource + '\nthis.normalizeMovementDate = _directoryMovementNormalizeDate_; this.dateForList = _directoryMovementDateForList_;',
    context,
    { filename: 'DirectoryMovementsService.js' }
  );
  assert.equal(context.normalizeMovementDate('2026-12-16', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('16/12/2026', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('16-12-2026 00:00:00', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('16.12.2026', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('2026-12-16T05:00:00.000Z', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('16 de diciembre de 2026', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('Wed Dec 16 2026 00:00:00 GMT-0500 (Peru Standard Time)', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('12/16/2026', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('11/12/2026', 'Fecha', false), '2026-12-11');

  const dateObject = vm.runInContext('new Date("2026-12-16T05:00:00.000Z")', context);
  assert.equal(context.normalizeMovementDate(dateObject, 'Fecha', false), '2026-12-16');
  const serial = (Date.UTC(2026, 11, 16) - Date.UTC(1899, 11, 30)) / 86400000;
  assert.equal(context.normalizeMovementDate(serial, 'Fecha', false), '2026-12-16');

  assert.throws(() => context.normalizeMovementDate('31/02/2026', 'Fecha', false), /no es una fecha válida/);
  assert.equal(context.normalizeMovementDate('', 'Fecha opcional', true), '');
  assert.throws(() => context.normalizeMovementDate('', 'Fecha obligatoria', false), /es obligatoria/);
  const invalidListDate = context.dateForList('fecha desconocida', 'Fecha', false);
  assert.equal(invalidListDate.valid, false);
  assert.equal(invalidListDate.display, 'Fecha no válida');
});

test('la lectura de la bandeja usa los valores visibles de Sheets y una fecha anómala no oculta la lista', () => {
  const start = serviceSource.indexOf('function _directoryMovementRows_()');
  const end = serviceSource.indexOf('\n}', start) + 2;
  const reader = serviceSource.slice(start, end);
  assert.match(reader, /valueMode:\s*'display'/);
  assert.match(serviceSource, /function _directoryMovementDateForList_\(/);
  assert.match(serviceSource, /fecha_inicio_display:\s*startDate\.display/);
  assert.match(serviceSource, /fecha_inicio_invalida:\s*!startDate\.valid/);
  assert.match(movementUiSource, /request\.fecha_inicio_display\|\|dateValue\(request\.fecha_inicio\)/);
});

test('la ejecución ordinaria opera sobre el identificador de asignación seleccionado, no sobre todas las asignaciones de la persona', () => {
  assert.match(serviceSource, /_directoryMovementFindAssignment_\(request\.asignacion_origen_id\)/);
  assert.match(serviceSource, /saveDirectoryAssignment\(\{\s*persona_id:\s*request\.persona_id/);
  assert.match(serviceSource, /setDirectoryAssignmentActive\(sourceAssignment\.asignacion_id,\s*false\)/);
  assert.doesNotMatch(serviceSource, /personAssignments\.length\s*>\s*1/);
  assert.doesNotMatch(serviceSource, /una sola asignación activa por persona/i);
});

test('el retorno de destaque o rotación desactiva la asignación temporal y reactiva la original', () => {
  assert.match(serviceSource, /createDirectoryPersonnelMovementReturn/);
  assert.match(serviceSource, /setDirectoryAssignmentActive\(sourceAssignment\.asignacion_id,\s*false\)/);
  assert.match(serviceSource, /setDirectoryAssignmentActive\(returnOriginalAssignment\.asignacion_id,\s*true\)/);
  assert.match(serviceSource, /asignacion_destino_id:\s*_directoryKey_\(returnOriginalAssignment\.asignacion_id\)/);
  assert.match(serviceSource, /!\['DESTAQUE', 'ROTACION'\]/);
});

test('los movimientos usan los bloqueos centrales de escritura de Core y conservan el vínculo del retorno', () => {
  assert.doesNotMatch(serviceSource, /LockService\.getScriptLock\(\)/);
  assert.doesNotMatch(serviceSource, /_directoryMovementWithLock_/);
  assert.match(serviceSource, /existingReturnReference/);
  assert.match(serviceSource, /updatedReturnReference/);
  assert.match(serviceSource, /saveDirectoryAssignment\(/);
  assert.match(serviceSource, /setDirectoryAssignmentActive\(/);
});

test('el permiso de movimientos se asigna únicamente a ROL_ADMIN', () => {
  assert.match(serviceSource, /INFORMACION_PERSONAL_MOVIMIENTOS_ADMINISTRAR/);
  const start = serviceSource.indexOf('function initializeDirectoryPersonnelMovementsPermission()');
  assert.notEqual(start, -1);
  const initializer = serviceSource.slice(start);
  assert.match(initializer, /_accessRequirePermission_\('PERMISOS_ADMINISTRAR'\)/);
  assert.match(initializer, /rol_id:\s*'ROL_ADMIN'/);
  assert.doesNotMatch(initializer, /ROL_EDITOR|ROL_CONSULTA/);
  assert.match(serviceSource, /_directoryAssertScope_\(\s*authorization/);
});

test('Movimientos presenta un solo formulario con selector semántico de tipo de solicitud', () => {
  assert.match(viewSource, /id="directoryMovementsTab"/);
  assert.match(viewSource, /id="directoryMovementsPanel"/);
  assert.match(viewSource, /id="directoryMovementRequestType"/);
  assert.match(viewSource, /id="directoryMovementRequestSection"/);
  assert.match(viewSource, /id="directoryMovementPersonSection"/);
  assert.match(viewSource, /id="directoryMovementDestinationSection"/);
  assert.match(viewSource, /id="directoryMovementDetailsSection"/);
  assert.match(movementUiSource, /Nueva solicitud/);
  assert.match(movementUiSource, /searchDirectoryPersonByDocument/);
  assert.match(movementUiSource, /request\.canReview===true/);
  assert.match(indexSource, /include\('DirectoryMovementsScripts'\)/);
  assert.doesNotMatch(movementUiSource, /Solicitar desde el origen|Solicitar desde el destino/);
  assert.doesNotMatch(movementUiSource, /directory:request-movement/);
  assert.doesNotMatch(directoryUiSource, /Solicitar movimiento|directory:request-movement|canRequestMovement/);
});


test('Movimientos reutiliza el loader localizado de SUNARP UI en las operaciones asíncronas', () => {
  assert.match(movementUiSource, /function beginMovementLoading\(target,message\)/);
  assert.match(movementUiSource, /SUNARPUI\.beginSectionLoading\(target/);
  assert.match(movementUiSource, /async function withMovementLoading\(/);
  for (const action of [
    /async function loadData\(force,loadingActive\)/,
    /withMovementLoading\(byId\('directoryMovementsPanel'/,
    /withMovementLoading\(byId\('directoryMovementPersonSection'/,
    /withMovementLoading\(byId\('directoryMovementDestinationSection'/
  ]) assert.match(movementUiSource, action);
  assert.match(movementUiSource, /await loadData\(true,true\)/);
});

test('el formulario reutiliza los componentes visuales y la jerarquía institucional de SUNARP', () => {
  assert.match(viewSource, /class="sunarp-form-field"/);
  assert.match(viewSource, /class="sunarp-select"/);
  assert.match(viewSource, /class="sunarp-input"/);
  assert.match(viewSource, /class="sunarp-textarea"/);
  assert.match(viewSource, /class="directory-form-section"/);
  assert.doesNotMatch(viewSource, /directory-movement-form-field|directory-movement-form-grid|style="margin-top:14px"/);
  assert.match(movementUiSource, /SUNARPUI\.createSelect/);
  assert.match(movementUiSource, /SUNARPUI\.createField/);
  assert.match(movementUiSource, /SUNARPUI\.createButton/);
  assert.match(movementUiSource, /getDirectoryPersonnelMovementFormBootstrap/);
  assert.match(movementUiSource, /getDirectorySiteData/);
  assert.match(movementUiSource, /_directoryBuildCoreHierarchyIndex_/);
  assert.match(movementUiSource, /_directoryGetHierarchyNodesForContext_/);
  assert.match(directoryUiSource, /function _directoryGetHierarchyNodesForContext_/);
  assert.match(directoryUiSource, /SUNARPCore\.buildOrganizationHierarchy|organizationHierarchy/);
});

test('las opciones de asignación de origen no mezclan nombres personales ni oficinas', () => {
  assert.match(serviceSource, /display:\s*\[\s*_directoryText_\(cargo && cargo\.name\)[\s\S]*?_directoryKey_\(assignment\.asignacion_id\)/);
  assert.doesNotMatch(movementUiSource, /item\.display\s*\|\|/);
  assert.match(movementUiSource, /text\(item\.cargo_name\)\|\|'Cargo sin especificar'/);
});

test('Administración puede revisar desde destino, pero editar o ejecutar requiere ambos ámbitos', () => {
  assert.match(serviceSource, /const canReviewRequest = canManage && destinationAllowed/);
  assert.match(serviceSource, /const canManageBothEnds = canReviewRequest[\s\S]*?sourceAllowed/);
  assert.match(serviceSource, /canEdit: Boolean\(canEditRequest\)/);
  assert.match(serviceSource, /canExecute: Boolean\(canExecuteRequest\)/);
  assert.match(movementUiSource, /request\.canReview===true/);
  assert.match(movementUiSource, /request\.canEdit===true/);
  assert.match(movementUiSource, /request\.canExecute===true/);
  const statusStart = serviceSource.indexOf('function setDirectoryPersonnelMovementStatus(');
  const returnStart = serviceSource.indexOf('function createDirectoryPersonnelMovementReturn(', statusStart);
  const statusSource = serviceSource.slice(statusStart, returnStart);
  assert.match(statusSource, /targetState === 'CANCELADA' && !canManage/);
  assert.match(statusSource, /INFORMACION_PERSONAL_CREAR/);
  assert.match(statusSource, /!sourceAllowed && !destinationAllowed/);
  assert.match(statusSource, /El destino está fuera de tus ámbitos de acceso/);
  assert.match(serviceSource, /const canCancelRequest = !canManage && canRequest/);
  assert.match(serviceSource, /canCancel: Boolean\(canCancelRequest\)/);
  assert.match(movementUiSource, /request\.canCancel===true/);
});

test('el servicio entrega el bootstrap de catálogos y Core reutilizado por el formulario', () => {
  assert.match(serviceSource, /function getDirectoryPersonnelMovementFormBootstrap\(\)/);
  assert.match(serviceSource, /_directoryBuildFormCatalogPayload_\(auth/);
  assert.match(movementUiSource, /catalogs\.organizationHierarchy/);
});


test('la cascada conserva el árbol Core completo y filtra los nodos mediante el contrato de ámbitos', () => {
  assert.match(movementUiSource, /catalogs:Object\.assign\(\{\},state\.bootstrap\.catalogs/);
  assert.match(movementUiSource, /filterContract:scopedSnapshot\.catalogs\.filterContract/);
  assert.match(movementUiSource, /root\.descendantIds/);
  assert.match(movementUiSource, /_directoryGetHierarchyNodesForContext_/);
  assert.match(movementUiSource, /scope\.includeDescendants===true/);
  assert.match(movementUiSource, /getAvailableLocals/);
  assert.match(serviceSource, /destinations: \[\],\s*requestDestinations: \[\]/);
  assert.doesNotMatch(serviceSource, /_directoryBuildRelations_\(context, true\)/);
});


test('una solicitud sigue visible cuando el solicitante solo tiene ámbito en el origen', () => {
  const destinationStart = serviceSource.indexOf('let destinationLocation = null;');
  const visibilityEnd = serviceSource.indexOf('if (!sourceAllowed && !destinationAllowed) return;', destinationStart);
  assert.ok(destinationStart >= 0 && visibilityEnd > destinationStart);
  const destinationResolution = serviceSource.slice(destinationStart, visibilityEnd);
  assert.ok(destinationResolution.includes('destinationAllowed = false;'));
  assert.ok(destinationResolution.includes('destinationLocation = null;'));
  assert.equal(destinationResolution.includes('return;'), false);
  assert.ok(serviceSource.includes('const destinationCargo = destinationAllowed ? cargoMap.get(_directoryKey_(request.cargo_destino_id)) : null;'));
});

test('las acciones de la bandeja usan iconos semánticos, tooltips y etiquetas accesibles', () => {
  const tableStart = movementUiSource.indexOf('function renderTable()');
  const tableEnd = movementUiSource.indexOf('function resetPersonLookup()', tableStart);
  const tableRenderer = movementUiSource.slice(tableStart, tableEnd);
  assert.ok(movementUiSource.includes('function appendIconAction(host,label,icon,variant,handler)'));
  assert.ok(movementUiSource.includes("control.setAttribute('aria-label',label)"));
  for (const action of [
    "appendIconAction(actions,'Revisar solicitud','edit_document'",
    "appendIconAction(actions,'Identificar origen','person_search'",
    "appendIconAction(actions,'Volver a pendiente','replay'",
    "appendIconAction(actions,'Ejecutar','play_arrow'",
    "appendIconAction(actions,'Observar','rate_review'",
    "appendIconAction(actions,'Rechazar','block'",
    "appendIconAction(actions,'Cancelar','cancel'",
    "appendIconAction(actions,'Cancelar solicitud','cancel'",
    "appendIconAction(actions,'Registrar retorno','assignment_return'"
  ]) assert.ok(tableRenderer.includes(action), action);
  assert.equal(tableRenderer.includes('appendAction(actions,'), false);
});

test('el resolver compartido puede resolver las raíces desde el ámbito global de la página', () => {
  const sharedRootsStart = directoryUiSource.indexOf('function _directoryGetHierarchyScopeRoots_(');
  const directoryPageStart = directoryUiSource.indexOf('const DirectoryPage =');
  assert.ok(sharedRootsStart >= 0 && sharedRootsStart < directoryPageStart);
  const sharedRootsEnd = directoryUiSource.indexOf('function _directoryGetHierarchyNodesForContext_(', sharedRootsStart);
  const sharedRootsSource = directoryUiSource.slice(sharedRootsStart, sharedRootsEnd);
  assert.match(sharedRootsSource, /_directoryMatchesHierarchySubtree_/);
  assert.match(directoryUiSource.slice(sharedRootsEnd, directoryUiSource.indexOf('function _directoryGetHierarchyLabel_(', sharedRootsEnd)), /_directoryGetHierarchyScopeRoots_/);
  assert.match(directoryUiSource, /return descendants\.length \? descendants : \[roots\[0\]\.node\]/);
});

test('el selector Local no modifica state.destination antes de inicializarlo', () => {
  const start = movementUiSource.indexOf('function renderLocalOptions(');
  const end = movementUiSource.indexOf('async function loadDestinationSite(', start);
  const localOptions = movementUiSource.slice(start, end);
  assert.doesNotMatch(localOptions, /state\.destination\.localId/);
  assert.match(localOptions, /selectedLocalId:selected/);
  const initializerStart = movementUiSource.indexOf('const destination={', end);
  const initializerEnd = movementUiSource.indexOf('};', initializerStart);
  assert.match(movementUiSource.slice(initializerStart, initializerEnd), /localId:localInfo\.selectedLocalId/);
});

test('el formulario de movimientos mantiene separación visual entre encabezado, campos y secciones', () => {
  assert.match(viewSource, /class="directory-movement-form-heading"/);
  assert.match(viewSource, /class="directory-movement-form-subtitle"/);
  assert.match(viewSource, /directory-movement-form-panel\{display:flex;flex-direction:column;gap:22px/);
  assert.match(viewSource, /directory-movement-form-panel \.directory-form\{gap:26px\}/);
  assert.match(viewSource, /directory-movement-form-panel \.directory-form-section\{gap:16px/);
  assert.match(viewSource, /directory-movement-form-panel \.directory-form-document-fields[\s\S]*?gap:16px 20px/);
  assert.match(viewSource, /directory-movements-table-container\{margin-top:22px\}/);
  assert.match(viewSource, /directory-movement-icon-button\{width:34px;min-width:34px;height:34px;min-height:34px/);
  assert.doesNotMatch(viewSource, /Presenta solicitudes desde el origen o desde la unidad/);
});

test('la hoja solicitudes_movimientos_personal está configurada en la fuente DIRECTORY', () => {
  assert.match(serviceSource, /sourceKey:\s*'DIRECTORY'/);
  assert.match(serviceSource, /sheet:\s*'solicitudes_movimientos_personal'/);
  assert.doesNotMatch(serviceSource, /sourceKey:\s*'APP_DATA'/);
  assert.match(serviceSource, /INFORMACION_PERSONAL_CREAR/);
  assert.match(serviceSource, /INFORMACION_PERSONAL_MOVIMIENTOS_ADMINISTRAR/);
});

test('la respuesta de solicitudes no expone los identificadores del extremo fuera de ámbito', () => {
  assert.match(serviceSource, /if \(!sourceAllowed\) safeRequest\.asignacion_origen_id = ''/);
  assert.match(serviceSource, /if \(!destinationAllowed\) \{/);
  assert.match(serviceSource, /safeRequest\.estructura_local_destino_id = ''/);
  assert.match(serviceSource, /safeRequest\.asignacion_destino_id = ''/);
});

test('una solicitud desde destino puede esperar la identificación de la asignación de origen', () => {
  assert.match(serviceSource, /asignacion_origen_id:\s*\{ label: 'Asignación de origen', type: 'string'/);
  assert.match(serviceSource, /mode === 'DESTINO' && originId/);
  assert.match(serviceSource, /Pendiente de identificar por Administración/);
  assert.match(movementUiSource, /Identificar origen/);
  assert.match(movementUiSource, /request\.canCompleteOrigin===true/);
  assert.match(serviceSource, /canCompleteOrigin: Boolean/);
  assert.match(serviceSource, /Antes de ejecutarla, Administración debe identificar y validar la asignación de origen/);
  assert.match(serviceSource, /mode === 'ADMINISTRACION'/);
});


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

const serviceSource = fs.readFileSync(servicePath, 'utf8');
const movementUiSource = fs.readFileSync(movementUiPath, 'utf8');
const directoryUiSource = fs.readFileSync(directoryUiPath, 'utf8');
const viewSource = fs.readFileSync(viewPath, 'utf8');
const indexSource = fs.readFileSync(indexPath, 'utf8');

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

test('la validación de fechas admite fechas reales y rechaza fechas imposibles', () => {
  const context = vm.createContext({
    _directoryText_: value => String(value === null || value === undefined ? '' : value).trim()
  });
  vm.runInContext(
    serviceSource + '\nthis.normalizeMovementDate = _directoryMovementNormalizeDate_;',
    context,
    { filename: 'DirectoryMovementsService.js' }
  );
  assert.equal(context.normalizeMovementDate('2026-12-16', 'Fecha', false), '2026-12-16');
  assert.equal(context.normalizeMovementDate('', 'Fecha opcional', true), '');
  assert.throws(() => context.normalizeMovementDate('2026-02-30', 'Fecha', false), /no es una fecha válida/);
  assert.throws(() => context.normalizeMovementDate('', 'Fecha obligatoria', false), /es obligatoria/);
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

test('Movimientos de personal es una pestaña única para usuarios con permiso de consulta', () => {
  assert.match(viewSource, /id="directoryMovementsTab"/);
  assert.match(viewSource, /id="directoryMovementsPanel"/);
  assert.match(movementUiSource, /canViewMovements/);
  assert.match(movementUiSource, /Solicitar desde el origen/);
  assert.match(movementUiSource, /Solicitar desde el destino/);
  assert.match(movementUiSource, /searchDirectoryPersonByDocument/);
  assert.match(movementUiSource, /requestDestinations/);
  assert.match(movementUiSource, /request\.canAdminister===true/);
  assert.match(indexSource, /include\('DirectoryMovementsScripts'\)/);
  assert.doesNotMatch(movementUiSource, /directory:request-movement/);
  assert.doesNotMatch(directoryUiSource, /Solicitar movimiento|directory:request-movement|canRequestMovement/);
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
  assert.match(movementUiSource, /Completar origen/);
  assert.match(movementUiSource, /request\.canCompleteOrigin===true/);
  assert.match(serviceSource, /canCompleteOrigin: Boolean/);
  assert.match(serviceSource, /Antes de ejecutarla, Administración debe identificar y validar la asignación de origen/);
  assert.match(serviceSource, /mode === 'ADMINISTRACION'/);
});


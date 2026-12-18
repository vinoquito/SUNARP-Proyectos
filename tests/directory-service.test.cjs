const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const servicePath = path.join(root, 'Backend/Gestor de intranet SUNARP/DirectoryService.js');
const frontendPath = path.join(root, 'Backend/Gestor de intranet SUNARP/DirectoryScripts.html');
const viewPath = path.join(root, 'Backend/Gestor de intranet SUNARP/ViewDirectorios.html');
const coreTestsPath = path.join(root, 'Backend/SUNARP Core/DataCoreTests.js');
const coreRepositoryPath = path.join(root, 'Backend/SUNARP Core/DataRepository.js');
const coreOrganizationHierarchyPath = path.join(root, 'Backend/SUNARP Core/CoreOrganizationHierarchy.js');
const uiDataTablePath = path.join(root, 'Backend/SUNARP UI/UIDataTableScripts.html');
const uiServerPath = path.join(root, 'Backend/SUNARP UI/UI.js');
const uiServerSource = fs.readFileSync(uiServerPath, 'utf8');
const uiScriptsPath = path.join(root, 'Backend/SUNARP UI/UIScripts.html');
const uiStylesPath = path.join(root, 'Backend/SUNARP UI/UIStyles.html');

const serviceSource = fs.readFileSync(servicePath, 'utf8');
const accessServicePath = path.join(root, 'Backend/Gestor de intranet SUNARP/AccessManagementService.js');
const accessServiceSource = fs.readFileSync(accessServicePath, 'utf8');
const frontendSource = fs.readFileSync(frontendPath, 'utf8');
const viewSource = fs.readFileSync(viewPath, 'utf8');
const coreTestsSource = fs.readFileSync(coreTestsPath, 'utf8');
const coreRepositorySource = fs.readFileSync(coreRepositoryPath, 'utf8');
const coreOrganizationHierarchySource = fs.readFileSync(coreOrganizationHierarchyPath, 'utf8');
const uiDataTableSource = fs.readFileSync(uiDataTablePath, 'utf8');
const uiScriptsSource = fs.readFileSync(uiScriptsPath, 'utf8');
const uiStylesSource = fs.readFileSync(uiStylesPath, 'utf8');
const historySourceForDirectoryTest = fs.readFileSync(path.join(root, 'Backend/Gestor de intranet SUNARP/AccessManagementScripts.html'), 'utf8');

const scriptStart = frontendSource.split('<script>')[1];
assert.ok(scriptStart, 'DirectoryScripts.html debe contener el bloque JavaScript principal');
const frontendScript = scriptStart.split('</script>')[0];

test('SUNARP UI conserva el loader global y ofrece un loader translúcido localizado', () => {
  assert.match(uiScriptsSource, /function beginLoading\(options = \{\}\)/);
  assert.match(uiScriptsSource, /function beginSectionLoading\(target, options = \{\}\)/);
  assert.match(uiScriptsSource, /const sectionLoadingStates = new WeakMap\(\)/);
  assert.match(uiScriptsSource, /beginSectionLoading,/);
  const sectionLoaderCss = uiStylesSource.slice(
    uiStylesSource.indexOf('.sunarp-section-loader {'),
    uiStylesSource.indexOf('.sunarp-section-loader-content {')
  );
  assert.match(sectionLoaderCss, /position: absolute/);
  assert.match(sectionLoaderCss, /background: rgba\(/);
  assert.doesNotMatch(sectionLoaderCss, /position: fixed/);
});


test('el loader localizado utiliza SUNARP UI cuando está disponible y no bloquea si falta', () => {
  const helperStart = frontendScript.indexOf('function beginDirectorySectionLoading(');
  const helperEnd = frontendScript.indexOf('function getDirectoryFormBootstrap(', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart);
  const helperSource = frontendScript.slice(helperStart, helperEnd) +
    '\nthis.beginDirectorySectionLoading = beginDirectorySectionLoading;';

  const calls = [];
  const host = {
    attributes: {},
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; },
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; }
  };
  const availableContext = vm.createContext({
    window: { SUNARPUI: { beginSectionLoading(target, options) {
      calls.push({ target, options });
      return () => calls.push({ finished: true });
    } } },
    document: { getElementById() { return host; } },
    console: { warn() {} }
  });
  vm.runInContext(helperSource, availableContext);
  const finishAvailable = availableContext.beginDirectorySectionLoading('documentAlert', { message: 'Buscando' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].target, host);
  assert.equal(calls[0].options.message, 'Buscando');
  finishAvailable();
  assert.equal(calls[1].finished, true);

  const fallbackContext = vm.createContext({
    window: { SUNARPUI: {} },
    document: { getElementById() { return host; } },
    console: { warn() {}, error() {} }
  });
  vm.runInContext(helperSource, fallbackContext);
  const finishFallback = fallbackContext.beginDirectorySectionLoading('documentAlert');
  assert.equal(host.getAttribute('aria-busy'), 'true');
  finishFallback();
  assert.equal(host.getAttribute('aria-busy'), null);
});

test('Nuevo servidor y Editar reutilizan catálogos precargados y muestran el modal antes de esperar el detalle', () => {
  const start = frontendSource.indexOf('async function openDirectoryForm(record)');
  const end = frontendSource.indexOf('const form=document.getElementById(\'directoryForm\')', start);
  assert.ok(start >= 0 && end > start);
  const implementation = frontendSource.slice(start, end);
  const modalIndex = implementation.indexOf('SUNARPUI.openModal({title:modalTitle');
  const catalogIndex = implementation.indexOf('getDirectoryFormBootstrap()');
  const detailIndex = implementation.indexOf("callServer('getDirectoryPersonById',record.persona_id)");
  const parallelIndex = implementation.indexOf('await Promise.all([catalogsPromise,detailPromise])');
  assert.ok(modalIndex >= 0 && catalogIndex > modalIndex && parallelIndex > catalogIndex);
  assert.ok(detailIndex > catalogIndex);
  assert.match(implementation, /beginDirectorySectionLoading\(modalBody/);
  assert.match(implementation, /Recuperando la ficha del servidor/);
  assert.doesNotMatch(implementation, /loadingContent\.textContent/);
  assert.doesNotMatch(implementation, /SUNARPUI\.beginSectionLoading\(/);
  assert.doesNotMatch(implementation, /SUNARPUI\.beginLoading\(/);
  assert.match(implementation, /formRequestId/);
  assert.match(implementation, /catalogsCacheHit/);
  assert.match(implementation, /catalogsRoundTripMs/);
  assert.match(implementation, /personRoundTripMs/);
});

test('la carga de Información de personal no espera precargas; el formulario se carga bajo demanda', () => {
  assert.match(frontendSource, /DIRECTORY_FORM_BOOTSTRAP_CACHE_TTL_MS = 300000/);
  assert.match(frontendSource, /function getDirectoryFormBootstrap\(force = false\)/);
  assert.match(frontendSource, /callServer\('getDirectoryFormBootstrap'\)/);
  assert.doesNotMatch(frontendSource, /startDirectoryFormBootstrap/);
  assert.doesNotMatch(frontendSource, /startDirectoryContextWarmup/);
  assert.doesNotMatch(frontendSource, /warmDirectoryContextCache/);
  assert.doesNotMatch(frontendSource, /contextWarmupPromise/);

  const loadStart = frontendSource.indexOf('async function load(force = false)');
  const loadEnd = frontendSource.indexOf('/* =====================================================\\n     15. NAVEGACIÓN', loadStart);
  const pageLoad = frontendSource.slice(loadStart, loadEnd);
  assert.doesNotMatch(pageLoad, /getDirectoryFormBootstrap|warmDirectoryContextCache|contextWarmup/);

  const formStart = frontendSource.indexOf('async function openDirectoryForm(record)');
  const formEnd = frontendSource.indexOf('const form=document.getElementById', formStart);
  const openForm = frontendSource.slice(formStart, formEnd);
  assert.match(openForm, /getDirectoryFormBootstrap\(\)/);

  const bootstrapStart = frontendSource.indexOf('function getDirectoryFormBootstrap(force = false)');
  const bootstrapEnd = frontendSource.indexOf('function notify(', bootstrapStart);
  const bootstrap = frontendSource.slice(bootstrapStart, bootstrapEnd);
  assert.match(bootstrap, /callServer\('getDirectoryFormBootstrap'\)/);
  assert.match(bootstrap, /state\.formBootstrapPromise/);
  assert.match(bootstrap, /DIRECTORY_FORM_BOOTSTRAP_CACHE_TTL_MS/);
  assert.doesNotMatch(bootstrap, /contextWarmup/);
});

test('el bootstrap de formulario verifica capacidades y mantiene la autorización del detalle de edición', () => {
  const bootstrapStart = serviceSource.indexOf('function getDirectoryFormBootstrap()');
  const bootstrapEnd = serviceSource.indexOf('function getDirectoryFormData(', bootstrapStart);
  const bootstrap = serviceSource.slice(bootstrapStart, bootstrapEnd);
  assert.match(bootstrap, /requirePermission_\('INFORMACION_PERSONAL_VER', moduleId\)/);
  assert.match(bootstrap, /INFORMACION_PERSONAL_CREAR/);
  assert.match(bootstrap, /INFORMACION_PERSONAL_EDITAR/);
  assert.match(bootstrap, /if \(!canCreate && !canEdit\)/);
  const helperStart = serviceSource.indexOf('function _directoryBuildFormCatalogPayload_(');
  const helperEnd = serviceSource.indexOf('function getDirectoryFormBootstrap()', helperStart);
  const helper = serviceSource.slice(helperStart, helperEnd);
  assert.match(helper, /includeDocumentTypes: false/);
  assert.match(helper, /includePeople: false/);
  assert.match(helper, /key: 'documentTypes'/);
  assert.match(helper, /key: 'conditionCargo'/);
  assert.match(helper, /supplementalCatalogMs/);
  const builderStart = serviceSource.indexOf('function _directoryBuildPersonDetail_(');
  const personStart = serviceSource.indexOf('function _directoryGetPersonDetailForPermission_(');
  const builderEnd = serviceSource.indexOf('function _directoryGetPersonDetailForPermission_(', builderStart);
  const personEnd = serviceSource.indexOf('\nfunction ', personStart + 10);
  const personBuilder = serviceSource.slice(builderStart, builderEnd);
  const personDetail = serviceSource.slice(personStart, personEnd);
  assert.match(personBuilder, /includePeople: false/);
  assert.match(personBuilder, /includeDocumentTypes: true/);
  assert.match(personBuilder, /_directoryFormatDateInput_\(rawPersonalData\.fecha_nacimiento\)/);
  assert.match(personBuilder, /_directoryEnrichAssignment_\(/);
  assert.match(personBuilder, /assignmentQueryMs/);
  assert.match(personDetail, /Person detail timing/);
  assert.match(personDetail, /_directoryAuthorizationContext_\(permissionCode\)/);
  assert.match(serviceSource, /function getDirectoryPersonViewById\(personaId\)/);
  assert.match(serviceSource, /'INFORMACION_PERSONAL_VER'/);
  assert.match(personDetail, /_directoryAuthorizationCacheFingerprint_\(authorization\)/);
  assert.match(personDetail, /SUNARPCore\.getOrBuildCachedValue/);
  assert.match(personDetail, /_directoryGetSiteDataCacheSources_\(\)/);
  assert.match(personDetail, /DIRECTORY_PERSON_DETAIL_CACHE_TTL/);
  assert.match(frontendSource, /personServerStages/);
});

test('Información de personal presenta el encabezado y carga el contenido con loader localizado', () => {
  assert.match(frontendSource, /function beginDirectorySectionLoading\(target, options = \{\}\)/);
  assert.match(frontendSource, /ui && typeof ui\.beginSectionLoading === 'function'/);
  assert.match(frontendSource, /beginDirectorySectionLoading\(documentAlert/);
  assert.match(frontendSource, /beginDirectorySectionLoading\(location/);
  assert.match(frontendSource, /beginDirectorySectionLoading\(modalBody\|\|form/);
  assert.doesNotMatch(frontendSource, /SUNARPUI\.beginSectionLoading\(/);
  const loadStart = frontendSource.indexOf('async function load(force');
  const loadEnd = frontendSource.indexOf('/* =====================================================', loadStart);
  const pageLoad = frontendSource.slice(loadStart, loadEnd);
  assert.match(pageLoad, /beginDirectorySectionLoading\(\s*elements\.table/);
  assert.doesNotMatch(pageLoad, /SUNARPUI\.beginLoading/);
  assert.match(frontendSource, /showDocumentAlert\('info','Consultando documento'/);
  assert.match(frontendSource, /finishSearchLoading\(\)/);
  assert.match(frontendSource, /finishLocationLoading\(\)/);
  assert.match(frontendSource, /finishSaveLoading\(\)/);
});





test('el formulario consulta el catálogo activo de condiciones del cargo y expone su capacidad de retiro', () => {
  assert.match(serviceSource, /condicionCargo: 'condicion_cargo'/);
  assert.match(serviceSource, /requiredHeaders: DIRECTORY_REQUIRED_HEADERS\.condicionCargo/);
  assert.match(serviceSource, /condicionCargo: \(conditionCatalog\.conditionCargo \|\| \[\]\)\.filter\(_directoryIsActive_\)/);
  assert.match(serviceSource, /capabilities: \{[\s\S]*?deleteAssignments: canDeleteAssignments === true/);
});

test('el guardado compuesto retira únicamente las asignaciones de la persona indicada', () => {
  assert.match(serviceSource, /payload\.removedAssignmentIds/);
  assert.match(serviceSource, /La asignación .* no pertenece a la persona que se está editando/);
  assert.match(serviceSource, /deleteDirectoryAssignment\(id\)/);
  assert.match(serviceSource, /deletedSet\.has\(_directoryText_\(item\.asignacion_id\)\)/);
  assert.match(serviceSource, /SUNARPCore\.insertRecord\([\s\S]*?_directoryGetAssignmentSchema_\(\)/);
});

test('el formulario distribuye dos campos por fila y conserva las fechas en tres columnas', () => {
  assert.match(frontendSource, /directory-form-document-fields/);
  assert.match(frontendSource, /directory-form-personal-grid/);
  assert.match(frontendSource, /directoryFormTipoDocumento/);
  assert.match(frontendSource, /directoryFormNumeroDocumento/);
  assert.match(frontendSource, /directoryFormNombres/);
  assert.match(frontendSource, /directoryFormApellidos/);
  assert.match(frontendSource, /directory-form-dates-grid/);
  assert.match(frontendSource, /directoryFormImageId/);
  assert.match(frontendSource, /directoryPhotoPreview/);
  assert.match(frontendSource, /resolveDirectoryPhotoUrl/);
  assert.match(frontendSource, /resolveDirectoryDocumentTypeId/);
  assert.ok(viewSource.includes('.directory-form-document-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))'));
  assert.ok(viewSource.includes('.directory-form-personal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))'));
  assert.ok(viewSource.includes('.directory-form-personal-grid>.directory-form-document-fields{grid-column:1/-1'));
  assert.ok(viewSource.includes('.directory-form-dates-grid{display:grid;grid-column:1/-1;grid-template-columns:repeat(3,minmax(0,1fr))'));
  assert.ok(viewSource.includes('.directory-person-view-assignment{'));
  assert.ok(viewSource.includes('.directory-photo-preview-image{'));
  assert.ok(viewSource.includes('.directory-form-field-full{grid-column:1/-1'));
  assert.match(frontendSource, /SUNARPUI\.showAlert\(/);
  assert.match(frontendSource, /Buscar persona/);
  assert.doesNotMatch(frontendSource, /Buscar DNI|Relación con local|Local directamente asignado/);
  assert.match(frontendSource, /scope\.includeDescendants===true/);
  assert.match(frontendSource, /locationTitle\.hidden=hierarchyHost\.childElementCount===0\|\|!hasAuthorizedChildren/);
  assert.match(frontendSource, /locationTitle\.hidden=true/);
});

test('la inicialización del modal enlaza los botones y valida el fieldset correcto', () => {
  const start = frontendSource.indexOf('async function openDirectoryForm(record)');
  const end = frontendSource.indexOf('// El guardado compuesto se gestiona', start);
  assert.ok(start >= 0 && end > start);
  const implementation = frontendSource.slice(start, end);
  const guard = implementation.indexOf('if(!form||!personalFieldset||!assignmentsFieldset||');
  assert.ok(guard >= 0, 'El guard debe validar las referencias declaradas del formulario.');
  assert.ok(implementation.includes('!documentVerified||!documentSearch||!documentClear||!documentAlert'), 'El alta debe validar todos los controles documentales antes de enlazarlos.');
  assert.equal(implementation.includes('!assignmentFieldset'), false);
  for (const binding of [
    "documentSearch.addEventListener('click'",
    "documentClear.addEventListener('click'",
    "addButton.addEventListener('click'",
    "cancelButton.addEventListener('click'",
    "form.addEventListener('submit'"
  ]) {
    const position = implementation.indexOf(binding);
    assert.ok(position > guard, binding + ' debe enlazarse después de validar el formulario.');
  }
});

test('la búsqueda documental devuelve coincidencia y ausencia de duplicados', () => {
  assert.ok(serviceSource.includes('return { found: false'));
  assert.ok(serviceSource.includes('found: true'));
  assert.ok(serviceSource.includes('person: {'));
});

test('las asignaciones se administran desde una tabla editable y un editor único', () => {
  assert.match(frontendSource, /directoryAssignmentEditorHost/);
  assert.match(frontendSource, /directoryAssignmentsTableHost/);
  assert.match(frontendSource, /getDirectoryPersonPersonalDataBySite/);
  assert.match(frontendSource, /state\.records \|\| \[\]/);
  assert.doesNotMatch(
    frontendSource.slice(
      frontendSource.indexOf('async function openDirectoryPersonView(record)'),
      frontendSource.indexOf('function buildDirectoryForm(record', frontendSource.indexOf('async function openDirectoryPersonView(record)'))
    ),
    /getDirectoryPersonViewById/
  );
  assert.match(frontendSource, /directory-person-view-assignment/);
  assert.match(frontendSource, /label: 'Ver'/);
  assert.match(frontendSource, /directory-assignment-table/);
  assert.match(frontendSource, /openAssignmentEditor\(index\)/);
  assert.match(frontendSource, /removedAssignmentIds:Array\.from\(removedIds\)/);
  assert.doesNotMatch(frontendSource, /firstAssignmentRow\.cloneNode\(true\)/);
  assert.doesNotMatch(frontendSource, /directoryAssignmentRow/);
});

test('cargo y condición del cargo son selectores SUNARP alimentados por catálogos activos', () => {
  assert.match(frontendSource, /makeSelect\(cargos\.map/);
  assert.match(frontendSource, /makeSelect\(conditions\.map/);
  assert.match(frontendSource, /directoryEditorCondition/);
  assert.match(serviceSource, /condicionCargo: 'condicion_cargo'/);
  assert.match(serviceSource, /requiredHeaders: DIRECTORY_REQUIRED_HEADERS\.condicionCargo/);
  assert.match(serviceSource, /conditionCatalog\.conditionCargo/);
});

test('la cascada de asignaciones reutiliza el mismo resolver jerárquico que usa el listado', () => {
  assert.match(frontendSource, /function getHierarchyNodesForContext\(parentId, siteId, hierarchyIndex, selectableIds, filterContract\)/);
  assert.match(frontendSource, /return getHierarchyNodesForContext\(/);
  assert.match(frontendSource, /nodes:\s*parentId\s*=>\s*_directoryGetHierarchyNodesForContext_\(\s*parentId,\s*siteId,\s*index,\s*selectableIds,\s*contract\s*\)/);
  assert.match(frontendSource, /_directoryBuildHierarchyFilterSets_\(/);
  assert.match(frontendSource, /_directoryBuildLocalHierarchyFilterSets_\(/);
  assert.match(frontendSource, /_directoryBuildCoreHierarchyIndex_\(/);
  assert.match(frontendSource, /_directoryGetHierarchyNodesForContext_\(/);
  assert.match(frontendSource, /_directoryGetHierarchyScopeRoots_\(/);
  assert.match(frontendSource, /_directoryGetSelectableHierarchyChildren_\(/);
  assert.doesNotMatch(frontendSource, /function getFormHierarchyNodes\(/);
  assert.doesNotMatch(frontendSource, /function renderFormHierarchy\(/);
});

const sandbox = vm.createContext({});
vm.runInContext(coreOrganizationHierarchySource, sandbox, {
  filename: 'CoreOrganizationHierarchy.js'
});
vm.runInContext('this.SUNARPCore = { buildOrganizationHierarchy };', sandbox);
vm.runInContext(
  serviceSource + String.fromCharCode(10) + 'this.directoryTestApi = {' +
    'normalizeDocument: _directoryNormalizeDocument_,' +
    'normalizeDate: _directoryNormalizeDateInput_,' +
    'formatDateInput: _directoryFormatDateInput_,' +
    'normalizeImageId: _directoryNormalizeImageId_,' +
    'publicImageBaseUrl: _directoryGetPublicImageBaseUrl_,' +
    'assertDocumentAvailable: _directoryAssertDocumentAvailable_,' +
    'generateId: _directoryGenerateId_,' +
    'getNextOrder: _directoryGetNextOrder_,' +
    'normalizeInteger: _directoryNormalizeInteger_,' +
    'normalizeBoolean: _directoryNormalizeBoolean_,' +
    'resolveAssignmentLocation: _directoryResolveAssignmentLocation_,' +
    'validateSnapshot: _directoryValidateSnapshot_,' +
    'assignmentSchema: _directoryGetAssignmentSchema_,' +
    'enrichAssignment: _directoryEnrichAssignment_,' +
    'buildView: _directoryBuildView_,' +
    'createPersonalDataMap: _directoryCreatePersonalDataMap_,' +
    'resolveDocumentTypesSource: _directoryResolveDocumentTypesSource_,' +
    'buildFilterContract: _directoryBuildFilterContract_,' +
    'sortAssignments: _directorySortAssignments_,' +
    'sortLocalCatalog: _directorySortLocalCatalog_,' +
    'getAuthorizedSedeIds: _directoryGetAuthorizedSedeIds_,' +
    'buildAssignmentQuery: _directoryBuildAssignmentQuery_,' +
    'executeAssignmentQuery: _directoryExecuteAssignmentQuery_' +
  '};',
  sandbox,
  { filename: 'DirectoryService.js' }
);

const api = sandbox.directoryTestApi;

function extractFrontendFunction(functionName) {
  const start = frontendScript.indexOf('function ' + functionName + '(');
  if (start < 0) return '';
  const bodyStart = frontendScript.indexOf('{', start);
  if (bodyStart < 0) return '';
  let depth = 0;
  let quote = '';
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let index = bodyStart; index < frontendScript.length; index++) {
    const current = frontendScript[index];
    const next = frontendScript[index + 1];
    if (lineComment) {
      if (current === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (current === '*' && next === '/') {
        blockComment = false;
        index++;
      }
      continue;
    }
    if (quote) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (current === '\\') {
        escaped = true;
        continue;
      }
      if (current === quote) quote = '';
      continue;
    }
    if (current === '/' && next === '/') {
      lineComment = true;
      index++;
      continue;
    }
    if (current === '/' && next === '*') {
      blockComment = true;
      index++;
      continue;
    }
    if (current === "'" || current === '"' || current === String.fromCharCode(96)) {
      quote = current;
      continue;
    }
    if (current === '{') depth++;
    else if (current === '}') {
      depth--;
      if (depth === 0) return frontendScript.slice(start, index + 1);
    }
  }
  return '';
}
const hierarchyIndexSource = extractFrontendFunction('_directoryBuildCoreHierarchyIndex_');
const hierarchyFilterSource = extractFrontendFunction('_directoryBuildHierarchyFilterSets_');
const localHierarchySource = extractFrontendFunction('_directoryBuildLocalHierarchyFilterSets_');
const hierarchyChildrenSource = extractFrontendFunction('_directoryGetSelectableHierarchyChildren_');
const hierarchySubtreeSource = extractFrontendFunction('_directoryMatchesHierarchySubtree_');
const hierarchyScopeRootsSource = extractFrontendFunction('_directoryGetHierarchyScopeRoots_');
const hierarchySelectionSource = extractFrontendFunction('_directoryMatchesHierarchySelection_');
const accessFilterPlanSource = extractFrontendFunction('_directoryGetAccessFilterPlan_');

test('Información de personal consume el árbol e índices entregados por SUNARP Core', () => {
  assert.ok(hierarchyIndexSource, 'La página debe indexar la respuesta de Core, no reconstruir la jerarquía.');
  assert.ok(hierarchyFilterSource, 'La selección de rutas debe usar metadatos de Core.');
  assert.ok(localHierarchySource, 'El filtro LOCAL debe derivar rutas desde ancestorIds de Core.');
  assert.ok(hierarchyChildrenSource, 'La cascada debe leer los hijos entregados por Core.');
  assert.ok(hierarchySubtreeSource, 'La selección de subárbol debe consultar ancestorIds de Core.');

  assert.match(serviceSource, /SUNARPCore\.buildOrganizationHierarchy\(/);
  assert.match(serviceSource, /node\.ancestorIds/);
  assert.match(serviceSource, /hierarchyNode\.orderPath/);
  assert.doesNotMatch(serviceSource, /function _directoryGetStructurePath_\(/);
  assert.doesNotMatch(serviceSource, /function _directoryGetStructureOrderPath_\(/);
  assert.doesNotMatch(serviceSource, /function _directoryGetStructurePath_\(/);
  assert.doesNotMatch(serviceSource, /function _directoryGetStructureOrderPath_\(/);
  // Los recorridos de locales.parent_id son otra dimensión física y no se sustituyen por la API orgánica.

  assert.match(frontendSource, /catalogs\.organizationHierarchy/);
  assert.match(frontendSource, /_directoryBuildCoreHierarchyIndex_\(/);
  assert.match(frontendSource, /parent\.children/);
  assert.match(frontendSource, /node\.ancestorIds/);
  assert.doesNotMatch(frontendSource, /parent_id/);
  assert.doesNotMatch(frontendSource, /_directoryBuildHierarchyClientIndex_/);
  assert.doesNotMatch(frontendSource, /subtreeIntervalsByStructureId/);
  assert.doesNotMatch(frontendSource, /structurePathById/);
});

assert.ok(hierarchyScopeRootsSource, 'El selector debe respetar las raíces de los ámbitos.');
assert.ok(hierarchySelectionSource, 'La selección exacta debe respetar incluir_descendientes.');
assert.ok(accessFilterPlanSource, 'La página debe determinar el nivel de inicio según el ámbito.');
const hierarchySandbox = vm.createContext({
  key: value => String(value === null || value === undefined ? '' : value).trim()
});
vm.runInContext(coreOrganizationHierarchySource, hierarchySandbox, {
  filename: 'CoreOrganizationHierarchy.js hierarchy fixture'
});
vm.runInContext(
  hierarchyIndexSource + '\n' + hierarchyFilterSource + '\n' +
    localHierarchySource + '\n' + hierarchyChildrenSource + '\n' +
    hierarchySubtreeSource + '\n' + hierarchyScopeRootsSource + '\n' +
    hierarchySelectionSource + '\n' + accessFilterPlanSource +
    '\nthis.buildCoreHierarchyIndex = _directoryBuildCoreHierarchyIndex_;' +
    '\nthis.buildHierarchyFilterSets = _directoryBuildHierarchyFilterSets_;' +
    '\nthis.buildLocalHierarchyFilterSets = _directoryBuildLocalHierarchyFilterSets_;' +
    '\nthis.getSelectableChildren = _directoryGetSelectableHierarchyChildren_;' +
    '\nthis.matchesSubtree = _directoryMatchesHierarchySubtree_;' +
    '\nthis.getHierarchyScopeRoots = _directoryGetHierarchyScopeRoots_;' +
    '\nthis.matchesHierarchySelection = _directoryMatchesHierarchySelection_;' +
    '\nthis.getAccessFilterPlan = _directoryGetAccessFilterPlan_;',
  hierarchySandbox,
  { filename: 'DirectoryCoreHierarchyConsumer.js' }
);

test('los filtros de sede, estructura y local reutilizan ancestorIds y children de Core', () => {
  const structures = [
    { id: 'ROOT', name: 'Órgano', parent_id: '', sede_id: 'SITE_1', order: 1, active: true },
    { id: 'OFFICE', name: 'Oficina', parent_id: 'ROOT', sede_id: 'SITE_1', order: 1, active: true },
    { id: 'UNIT_A', name: 'Unidad A', parent_id: 'OFFICE', sede_id: 'SITE_1', order: 1, active: true },
    { id: 'UNIT_B', name: 'Unidad B', parent_id: 'OFFICE', sede_id: 'SITE_1', order: 2, active: true }
  ];
  const coreHierarchy = hierarchySandbox.buildOrganizationHierarchy(structures, {
    sites: [{ id: 'SITE_1', name: 'Sede', active: true }]
  });
  const index = hierarchySandbox.buildCoreHierarchyIndex(coreHierarchy);
  const records = [
    { estructura_id: 'UNIT_A', filter_sede_id: 'SITE_1', filter_local_id: 'LOCAL_A' },
    { estructura_id: 'UNIT_B', filter_sede_id: 'SITE_1', filter_local_id: 'LOCAL_B' }
  ];

  const broad = hierarchySandbox.buildHierarchyFilterSets(records, index, {
    scopes: [{ type: 'SEDE', referenceId: 'SITE_1', includeDescendants: false }]
  }, 'SITE_1');
  assert.deepEqual(Array.from(broad).sort(), ['OFFICE', 'ROOT', 'UNIT_A', 'UNIT_B']);

  const structureScoped = hierarchySandbox.buildHierarchyFilterSets(records, index, {
    scopes: [{ type: 'ESTRUCTURA_ORG', referenceId: 'OFFICE', includeDescendants: true }]
  }, 'SITE_1');
  assert.deepEqual(Array.from(structureScoped).sort(), ['OFFICE', 'UNIT_A', 'UNIT_B']);
  assert.equal(structureScoped.has('ROOT'), false);

  const localScoped = hierarchySandbox.buildLocalHierarchyFilterSets(
    records, index, 'LOCAL_A', 'SITE_1'
  );
  assert.deepEqual(Array.from(localScoped).sort(), ['OFFICE', 'ROOT', 'UNIT_A']);
  assert.equal(localScoped.has('UNIT_B'), false);

  const officeChildren = hierarchySandbox.getSelectableChildren('OFFICE', index, structureScoped);
  assert.deepEqual(Array.from(officeChildren, node => node.id), ['UNIT_A', 'UNIT_B']);
  assert.equal(hierarchySandbox.matchesSubtree('UNIT_A', 'OFFICE', index), true);
  assert.equal(hierarchySandbox.matchesSubtree('UNIT_B', 'ROOT', index), true);
  assert.equal(hierarchySandbox.matchesSubtree('ROOT', 'OFFICE', index), false);
});

test('el catálogo de locales ordena por order entre hermanos y respeta parent_id', () => {
  const sourceRows = [
    { id: 'ZR_IX_CALLAO', sede_id: 'ZR_IX', parent_id: '', order: 20 },
    { id: 'ZR_IX_LIMA', sede_id: 'ZR_IX', parent_id: '', order: 10 },
    { id: 'ZR_IX_LIMA_B', sede_id: 'ZR_IX', parent_id: 'ZR_IX_LIMA', order: 80 },
    { id: 'ZR_IX_LIMA_A', sede_id: 'ZR_IX', parent_id: 'ZR_IX_LIMA', order: 15 },
    { id: 'ZR_X_CUSCO', sede_id: 'ZR_X', parent_id: '', order: 5 }
  ];
  const result = api.sortLocalCatalog(sourceRows);
  assert.equal(result.orderConfigured, true);
  assert.deepEqual(
    Array.from(result.records, item => item.id),
    ['ZR_IX_LIMA', 'ZR_IX_LIMA_A', 'ZR_IX_LIMA_B', 'ZR_IX_CALLAO', 'ZR_X_CUSCO']
  );
});

test('locales sin order o con órdenes parcialmente vacíos siguen visibles y conservan orden recibido', () => {
  const allBlank = api.sortLocalCatalog([
    { id: 'SC_PRIMAVERA', sede_id: 'SEDE_CENTRAL', parent_id: '', order: '' },
    { id: 'SC_PARDO', sede_id: 'SEDE_CENTRAL', parent_id: '', order: '' }
  ]);
  assert.equal(allBlank.orderConfigured, false);
  assert.equal(allBlank.missingOrderCount, 2);
  assert.deepEqual(Array.from(allBlank.records, item => item.id), ['SC_PRIMAVERA', 'SC_PARDO']);

  const partial = api.sortLocalCatalog([
    { id: 'ZR_IX_LIMA', sede_id: 'ZR_IX', parent_id: '', order: '' },
    { id: 'ZR_IX_CALLAO', sede_id: 'ZR_IX', parent_id: '', order: 20 }
  ]);
  assert.equal(partial.orderConfigured, false);
  assert.equal(partial.missingOrderCount, 1);
  assert.deepEqual(Array.from(partial.records, item => item.id), ['ZR_IX_LIMA', 'ZR_IX_CALLAO']);

  const noHeader = api.sortLocalCatalog([
    { id: 'LOC_A', sede_id: 'SEDE_A', parent_id: '' },
    { id: 'LOC_B', sede_id: 'SEDE_A', parent_id: '' }
  ]);
  assert.equal(noHeader.orderConfigured, false);
  assert.equal(noHeader.missingOrderCount, 2);
});

test('locales.order rechaza valores explícitos inválidos, duplicados y parent_id incoherentes', () => {
  assert.throws(() => api.sortLocalCatalog([
    { id: 'LOCAL_A', sede_id: 'SEDE_A', parent_id: '', order: 1 },
    { id: 'LOCAL_B', sede_id: 'SEDE_A', parent_id: '', order: 1 }
  ]), /repiten order=1/);
  assert.throws(() => api.sortLocalCatalog([
    { id: 'LOCAL_A', sede_id: 'SEDE_A', parent_id: '', order: 'NO_ES_NUMERO' }
  ]), /order entero positivo/);
  assert.throws(() => api.sortLocalCatalog([
    { id: 'PARENT', sede_id: 'SEDE_A', parent_id: '', order: 1 },
    { id: 'CHILD', sede_id: 'SEDE_B', parent_id: 'PARENT', order: 1 }
  ]), /padre de otra sede/);
  assert.throws(() => api.sortLocalCatalog([
    { id: 'A', sede_id: 'SEDE_A', parent_id: 'B', order: 1 },
    { id: 'B', sede_id: 'SEDE_A', parent_id: 'A', order: 2 }
  ]), /ciclo en locales.parent_id/);
});


test('los selectores comienzan en el nivel del ámbito y no muestran sus ancestros', () => {
  const structureScope = hierarchySandbox.getAccessFilterPlan({
    scopes: [{ type: 'ESTRUCTURA_ORG', referenceId: 'ORG_1', includeDescendants: true }]
  }, 'SEDE_A');
  assert.equal(structureScope.entryScope, 'ESTRUCTURA_ORG');
  assert.equal(structureScope.localMode, 'hidden');
  assert.equal(structureScope.hierarchyMode, 'structure-scope');

  const broadSiteScope = hierarchySandbox.getAccessFilterPlan({
    scopes: [{ type: 'SEDE', referenceId: 'SEDE_A', includeDescendants: false }]
  }, 'SEDE_A');
  assert.equal(broadSiteScope.localMode, 'selectable');
  assert.equal(broadSiteScope.hierarchyMode, 'local');

  const totalScope = hierarchySandbox.getAccessFilterPlan({
    scopes: [{ type: 'TOTAL', referenceId: '', includeDescendants: false }]
  }, 'SEDE_A');
  assert.equal(totalScope.localMode, 'selectable');

  const oneLocalScope = hierarchySandbox.getAccessFilterPlan({
    scopes: [{ type: 'LOCAL', referenceId: 'LOCAL_A', includeDescendants: false }]
  }, 'SEDE_A');
  assert.equal(oneLocalScope.localMode, 'fixed');
  assert.deepEqual(Array.from(oneLocalScope.localScopeIds), ['LOCAL_A']);

  const multipleLocalScopes = hierarchySandbox.getAccessFilterPlan({
    scopes: [
      { type: 'LOCAL', referenceId: 'LOCAL_B', includeDescendants: false },
      { type: 'LOCAL', referenceId: 'LOCAL_A', includeDescendants: false }
    ]
  }, 'SEDE_A');
  assert.equal(multipleLocalScopes.localMode, 'selectable-scoped');
  assert.deepEqual(Array.from(multipleLocalScopes.localScopeIds), ['LOCAL_B', 'LOCAL_A']);
});

test('el ámbito ESTRUCTURA_ORG inicia en los descendientes de la raíz concedida', () => {
  const structures = [
    { id: 'ORG_COM', name: 'Comunicaciones', sede_id: 'SEDE_A', parent_id: '', order: 4, active: true },
    { id: 'ORG_IMAGEN', name: 'Imagen Institucional', sede_id: 'SEDE_A', parent_id: 'ORG_COM', order: 2, active: true },
    { id: 'ORG_PRENSA', name: 'Prensa', sede_id: 'SEDE_A', parent_id: 'ORG_IMAGEN', order: 1, active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures);
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const records = [{
    asignacion_id: 'COM_001',
    estructura_id: 'ORG_PRENSA',
    filter_sede_id: 'SEDE_A',
    filter_local_id: 'LOCAL_PARDO'
  }];
  const contract = {
    scopes: [{ type: 'ESTRUCTURA_ORG', referenceId: 'ORG_COM', includeDescendants: true }]
  };
  const selectable = hierarchySandbox.buildHierarchyFilterSets(records, index, contract, 'SEDE_A');
  assert.deepEqual([...selectable].sort(), ['ORG_COM', 'ORG_IMAGEN', 'ORG_PRENSA']);

  const roots = hierarchySandbox.getHierarchyScopeRoots(contract.scopes, index, selectable, 'SEDE_A');
  assert.equal(roots.length, 1);
  assert.equal(roots[0].referenceId, 'ORG_COM');
  assert.deepEqual(
    Array.from(hierarchySandbox.getSelectableChildren('ORG_COM', index, selectable), node => node.id),
    ['ORG_IMAGEN']
  );
  assert.deepEqual(
    Array.from(hierarchySandbox.getSelectableChildren('ORG_IMAGEN', index, selectable), node => node.id),
    ['ORG_PRENSA']
  );

  const exactContract = {
    scopes: [{ type: 'ESTRUCTURA_ORG', referenceId: 'ORG_COM', includeDescendants: false }]
  };
  const exactSelectable = hierarchySandbox.buildHierarchyFilterSets(
    [{ estructura_id: 'ORG_COM', filter_sede_id: 'SEDE_A' }],
    index,
    exactContract,
    'SEDE_A'
  );
  assert.deepEqual([...exactSelectable], ['ORG_COM']);
  const exactRoots = hierarchySandbox.getHierarchyScopeRoots(
    exactContract.scopes, index, exactSelectable, 'SEDE_A'
  );
  assert.equal(exactRoots.length, 1);
  assert.equal(exactRoots[0].includeDescendants, false);
});

test('el ámbito LOCAL filtra por adscripción física y no asigna sede o estructura a registros local-only', () => {
  const structures = [
    { id: 'UNIT_REG', name: 'Unidad Registral', sede_id: 'ZR_IX', parent_id: '', order: 12, active: true },
    { id: 'BASE_GRAFICA', name: 'Base Gráfica', sede_id: 'ZR_IX', parent_id: 'UNIT_REG', order: 6, active: true },
    { id: 'CATASTRO_HUACHO', name: 'Catastro Huacho', sede_id: 'ZR_IX', parent_id: 'BASE_GRAFICA', order: 1, active: true },
    { id: 'JEFATURA_ZONAL', name: 'Jefatura Zonal', sede_id: 'ZR_IX', parent_id: '', order: 1, active: true },
    { id: 'AREA_CALLAO', name: 'Área Registral', sede_id: 'ZR_IX', parent_id: '', order: 1, active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures);
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const records = [
    { asignacion_id: 'A1', estructura_id: 'JEFATURA_ZONAL', filter_sede_id: 'ZR_IX', filter_local_id: 'LOCAL_LIMA' },
    { asignacion_id: 'A2', estructura_id: 'CATASTRO_HUACHO', filter_sede_id: 'ZR_IX', filter_local_id: 'LOCAL_HUACHO' },
    { asignacion_id: 'A3', estructura_id: 'AREA_CALLAO', filter_sede_id: 'ZR_IX', filter_local_id: 'LOCAL_CALLAO' },
    { asignacion_id: 'A4', estructura_id: '', filter_sede_id: 'ZR_IX', filter_local_id: 'LOCAL_RECEPTORA' }
  ];
  const huachoIds = hierarchySandbox.buildLocalHierarchyFilterSets(
    records, index, 'LOCAL_HUACHO', 'ZR_IX'
  );
  assert.deepEqual([...huachoIds].sort(), ['BASE_GRAFICA', 'CATASTRO_HUACHO', 'UNIT_REG']);
  assert.deepEqual(
    Array.from(hierarchySandbox.getSelectableChildren('UNIT_REG', index, huachoIds), node => node.id),
    ['BASE_GRAFICA']
  );
  assert.deepEqual(
    Array.from(hierarchySandbox.getSelectableChildren('BASE_GRAFICA', index, huachoIds), node => node.id),
    ['CATASTRO_HUACHO']
  );

  const callaoIds = hierarchySandbox.buildLocalHierarchyFilterSets(
    records, index, 'LOCAL_CALLAO', 'ZR_IX'
  );
  assert.deepEqual([...callaoIds], ['AREA_CALLAO']);
  const receptionIds = hierarchySandbox.buildLocalHierarchyFilterSets(
    records, index, 'LOCAL_RECEPTORA', 'ZR_IX'
  );
  assert.deepEqual([...receptionIds], []);
});

test('las raíces múltiples se ordenan por estructura_org.order, no por orden de los permisos', () => {
  const structures = [
    { id: 'ORG_30', name: 'Órgano tercero', parent_id: '', sede_id: 'ZR_IX', order: 30, active: true },
    { id: 'ORG_10', name: 'Órgano primero', parent_id: '', sede_id: 'ZR_IX', order: 10, active: true },
    { id: 'ORG_20', name: 'Órgano segundo', parent_id: '', sede_id: 'ZR_IX', order: 20, active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures);
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const scopes = [
    { type: 'ESTRUCTURA_ORG', referenceId: 'ORG_30', includeDescendants: false },
    { type: 'ESTRUCTURA_ORG', referenceId: 'ORG_10', includeDescendants: false },
    { type: 'ESTRUCTURA_ORG', referenceId: 'ORG_20', includeDescendants: false }
  ];
  const records = structures.map(node => ({
    estructura_id: node.id,
    filter_sede_id: 'ZR_IX',
    filter_local_id: 'LOCAL_IX'
  }));
  const selectable = hierarchySandbox.buildHierarchyFilterSets(records, index, { scopes }, 'ZR_IX');
  const roots = hierarchySandbox.getHierarchyScopeRoots(scopes, index, selectable, 'ZR_IX');
  assert.deepEqual(
    Array.from(roots, item => item.referenceId),
    ['ORG_10', 'ORG_20', 'ORG_30']
  );
});

test('un ámbito TOTAL solo ofrece jerarquía de la sede seleccionada', () => {
  const structures = [
    { id: 'UNIT_A', name: 'Unidad A', parent_id: '', sede_id: 'SEDE_A', active: true },
    { id: 'CHILD_A', name: 'Hijo A', parent_id: 'UNIT_A', sede_id: 'SEDE_A', active: true },
    { id: 'UNIT_B', name: 'Unidad B', parent_id: '', sede_id: 'SEDE_B', active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures);
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const records = [
    { estructura_id: 'CHILD_A', filter_sede_id: 'SEDE_A' },
    { estructura_id: 'UNIT_B', filter_sede_id: 'SEDE_B' }
  ];
  const totalForSiteA = hierarchySandbox.buildHierarchyFilterSets(
    records,
    index,
    { scopes: [{ type: 'TOTAL', referenceId: '', includeDescendants: false }] },
    'SEDE_A'
  );
  assert.deepEqual([...totalForSiteA].sort(), ['CHILD_A', 'UNIT_A']);
  assert.equal(totalForSiteA.has('UNIT_B'), false);
  const noSite = hierarchySandbox.buildHierarchyFilterSets(
    records,
    index,
    { scopes: [{ type: 'SEDE', referenceId: 'SEDE_A', includeDescendants: false }] },
    ''
  );
  assert.deepEqual([...noSite], []);
});

test('el ámbito TOTAL exige elegir sede y no carga registros agregados al entrar', () => {
  const loadStart = frontendSource.indexOf('async function load(force = false)');
  const loadEnd = frontendSource.indexOf('/* =====================================================\n     15. NAVEGACIÓN', loadStart);
  const load = frontendSource.slice(loadStart, loadEnd);
  const siteFilterStart = frontendSource.indexOf('function populateSedeFilter()');
  const siteFilterEnd = frontendSource.indexOf('function populateCargoFilter()', siteFilterStart);
  const siteFilter = frontendSource.slice(siteFilterStart, siteFilterEnd);
  const siteChangeStart = frontendSource.indexOf('function bindEvents()');
  const siteChangeEnd = frontendSource.indexOf('function clearDirectoryTable(', siteChangeStart);
  const siteChange = frontendSource.slice(siteChangeStart, siteChangeEnd);

  assert.ok(load.includes('state.hasTotalScope = Boolean(result.scopeSummary && result.scopeSummary.total === true)'));
  assert.ok(load.includes('populateSedeFilter();'));
  assert.ok(load.includes('if (!state.hasTotalScope && state.authorizedSedes.length === 1)'));
  assert.doesNotMatch(load, /getDirectoryAuthorizedData|autoLoadedAllSites|__ALL__/);
  assert.match(siteFilter, /const placeholder = isTotalSelection\s*\?\s*'Seleccione una opción'/);
  assert.match(siteFilter, /if \(isTotalSelection\) select\.value = ''/);
  assert.match(siteFilter, /wrapper\.hidden = fixedSingleSede/);
  assert.match(siteChange, /loadSelectedSede\(key\(elements\.sedeFilter\.value\)\)/);
  assert.match(frontendSource, /clearDirectoryTable\(''\)/);
  assert.doesNotMatch(frontendSource, /Selecciona una sede y un local para consultar la información de personal/);
  assert.doesNotMatch(frontendSource, /Cargando únicamente la información de tus ámbitos autorizados/);
});

test('la interfaz usa las raíces y los hijos anidados que entrega Core', () => {
  const structures = [
    { id: 'ROOT_A', name: 'Área A', parent_id: '', sede_id: 'SEDE_A', order: 1, active: true },
    { id: 'A_CHILD', name: 'Dependencia A', parent_id: 'ROOT_A', sede_id: 'SEDE_A', order: 1, active: true },
    { id: 'ROOT_B', name: 'Área B', parent_id: '', sede_id: 'SEDE_A', order: 2, active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures, {
    sites: [{ id: 'SEDE_A', name: 'Sede A', active: true }]
  });
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const scopes = [
    { type: 'ESTRUCTURA_ORG', referenceId: 'ROOT_A', includeDescendants: true },
    { type: 'ESTRUCTURA_ORG', referenceId: 'A_CHILD', includeDescendants: true },
    { type: 'ESTRUCTURA_ORG', referenceId: 'ROOT_B', includeDescendants: false }
  ];
  const records = [
    { estructura_id: 'A_CHILD', filter_sede_id: 'SEDE_A' },
    { estructura_id: 'ROOT_B', filter_sede_id: 'SEDE_A' }
  ];
  const selectable = hierarchySandbox.buildHierarchyFilterSets(
    records, index, { scopes }, 'SEDE_A'
  );
  const roots = hierarchySandbox.getHierarchyScopeRoots(scopes, index, selectable, 'SEDE_A');
  assert.deepEqual(Array.from(roots, item => item.referenceId), ['ROOT_A', 'ROOT_B']);
  assert.deepEqual(
    Array.from(hierarchySandbox.getSelectableChildren('ROOT_A', index, selectable), node => node.id),
    ['A_CHILD']
  );
  assert.equal(hierarchy.length, undefined);
  assert.equal(hierarchy.total, 3);
  assert.equal(hierarchy.nodes.find(node => node.id === 'A_CHILD').path,
    'Área A / Dependencia A');
});

test('un ámbito sin descendientes no se amplía por otro permiso sobre un hijo', () => {
  const structures = [
    { id: 'PARENT', name: 'Padre', parent_id: '', sede_id: 'SEDE_A', active: true },
    { id: 'CHILD', name: 'Hijo', parent_id: 'PARENT', sede_id: 'SEDE_A', active: true },
    { id: 'GRANDCHILD', name: 'Nieto', parent_id: 'CHILD', sede_id: 'SEDE_A', active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures);
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const records = [
    { estructura_id: 'PARENT', filter_sede_id: 'SEDE_A' },
    { estructura_id: 'CHILD', filter_sede_id: 'SEDE_A' },
    { estructura_id: 'GRANDCHILD', filter_sede_id: 'SEDE_A' }
  ];
  const scopes = [
    { type: 'ESTRUCTURA_ORG', referenceId: 'PARENT', includeDescendants: false },
    { type: 'ESTRUCTURA_ORG', referenceId: 'CHILD', includeDescendants: true }
  ];
  assert.equal(
    hierarchySandbox.matchesHierarchySelection('PARENT', ['PARENT'], scopes, index),
    true
  );
  assert.equal(
    hierarchySandbox.matchesHierarchySelection('CHILD', ['PARENT'], scopes, index),
    false
  );
  assert.equal(
    hierarchySandbox.matchesHierarchySelection('CHILD', ['CHILD'], scopes, index),
    true
  );
  assert.equal(
    hierarchySandbox.matchesHierarchySelection('GRANDCHILD', ['CHILD'], scopes, index),
    true
  );
});

test('el árbol Core conserva rutas y nodos intermedios no seleccionables sin inventar estructuras', () => {
  const structures = [
    { id: 'GG', name: 'Gerencia General', parent_id: '', sede_id: 'SEDE_A', order: 1, active: true },
    { id: 'UF_INT', name: 'UF Integridad', parent_id: 'GG', sede_id: 'SEDE_A', order: 1, active: true },
    { id: 'UF_GD', name: 'UF Gestión Documental', parent_id: 'GG', sede_id: 'SEDE_A', order: 2, active: true },
    { id: 'TD', name: 'Trámite Documentario', parent_id: 'UF_GD', sede_id: 'SEDE_A', order: 1, active: true },
    { id: 'AC', name: 'Archivo Central', parent_id: 'UF_GD', sede_id: 'SEDE_A', order: 2, active: true },
    { id: 'DTR', name: 'Dirección Técnica Registral', parent_id: '', sede_id: 'SEDE_A', order: 2, active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures);
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const records = [
    { estructura_id: 'GG', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_A' },
    { estructura_id: 'UF_INT', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_A' },
    { estructura_id: 'TD', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_A' },
    { estructura_id: 'AC', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_A' },
    { estructura_id: 'DTR', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_A' },
    { estructura_id: '', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_B' }
  ];
  const selected = hierarchySandbox.buildLocalHierarchyFilterSets(records, index, 'LOCAL_A', 'SEDE_A');
  assert.deepEqual([...selected].sort(), ['AC', 'DTR', 'GG', 'TD', 'UF_GD', 'UF_INT']);
  assert.equal(selected.has('UF_GD'), true, 'El ancestro real se conserva para navegar hasta los nietos con asignaciones');
  const gg = index.structureById.get('GG');
  assert.deepEqual(Array.from(gg.children, node => node.id), ['UF_INT', 'UF_GD']);
  assert.deepEqual(
    Array.from(index.structureById.get('TD').ancestorIds),
    ['GG', 'UF_GD']
  );
  assert.equal(index.structureById.get('TD').path, 'Gerencia General / UF Gestión Documental / Trámite Documentario');
  assert.equal(hierarchySandbox.matchesSubtree('TD', 'GG', index), true);
  assert.equal(hierarchySandbox.matchesSubtree('DTR', 'GG', index), false);
  assert.equal(hierarchySandbox.matchesSubtree('UF_INT', 'UF_GD', index), false);
  assert.equal(records.filter(item => item.local_id === 'LOCAL_B').length, 0,
    'Una asignación local-only no crea una estructura organizacional.');
});

test('los filtros basados en Core aíslan sedes y el local seleccionado', () => {
  const structures = [
    { id: 'ROOT_A', name: 'Gerencia A', parent_id: '', sede_id: 'SEDE_A', active: true },
    { id: 'UNIT_A', name: 'Unidad A', parent_id: 'ROOT_A', sede_id: 'SEDE_A', active: true },
    { id: 'ROOT_B', name: 'Gerencia B', parent_id: '', sede_id: 'SEDE_B', active: true },
    { id: 'UNIT_B', name: 'Unidad B', parent_id: 'ROOT_B', sede_id: 'SEDE_B', active: true }
  ];
  const hierarchy = hierarchySandbox.buildOrganizationHierarchy(structures);
  const index = hierarchySandbox.buildCoreHierarchyIndex(hierarchy);
  const records = [
    { estructura_id: 'UNIT_A', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_A' },
    { estructura_id: 'UNIT_B', filter_sede_id: 'SEDE_B', filter_local_id: 'LOCAL_B' },
    { estructura_id: 'UNIT_A', filter_sede_id: 'SEDE_A', filter_local_id: 'LOCAL_OTHER' }
  ];
  const bySite = hierarchySandbox.buildHierarchyFilterSets(records, index, {
    scopes: [{ type: 'SEDE', referenceId: 'SEDE_A', includeDescendants: false }]
  }, 'SEDE_A');
  assert.deepEqual([...bySite].sort(), ['ROOT_A', 'UNIT_A']);
  const byLocal = hierarchySandbox.buildLocalHierarchyFilterSets(records, index, 'LOCAL_A', 'SEDE_A');
  assert.deepEqual([...byLocal].sort(), ['ROOT_A', 'UNIT_A']);
  assert.equal(bySite.has('ROOT_B'), false);
  assert.equal(byLocal.has('UNIT_B'), false);
});

test('la interfaz limita la cascada a los hijos y raíces que entrega Core', () => {
  assert.equal(frontendScript.includes('contextualIds'), false);
  assert.equal(frontendScript.includes('(contexto)'), false);
  assert.equal(frontendScript.includes('option.disabled'), false);
  assert.ok(frontendScript.includes('SUNARPUI.createSelect('));
  assert.ok(frontendScript.includes('label: key(node.name) || id'));
  assert.ok(frontendScript.includes('parent.children'));
  assert.ok(frontendScript.includes('hierarchyIndex.hierarchy.roots'));
  assert.ok(frontendScript.includes('scope.includeDescendants === true'));
  assert.ok(frontendScript.includes('state.hierarchySelectableIds = _directoryBuildHierarchyFilterSets_'));
  assert.ok(frontendScript.includes('_directoryGetSelectableHierarchyChildren_('));

  const getHierarchyStart = frontendScript.indexOf('function _directoryGetHierarchyNodesForContext_(');
  const getHierarchyEnd = frontendScript.indexOf('function _directoryGetHierarchyLabel_(', getHierarchyStart);
  const getHierarchySource = frontendScript.slice(getHierarchyStart, getHierarchyEnd);
  assert.ok(getHierarchySource.includes('_directoryGetHierarchyScopeRoots_'));
  assert.ok(getHierarchySource.includes('_directoryGetSelectableHierarchyChildren_'));
  assert.equal(getHierarchySource.includes('collectChildren'), false);
  assert.equal(frontendScript.includes('selectableIds.add(keyOf(node.id)'), false);
  assert.equal(frontendScript.includes('parent_id'), false);
});

test('las asignaciones se agrupan por jerarquía, respetan order por unidad y conservan un desempate estable', () => {
  const structures = [
    { id: 'GG', name: 'Gerencia General', parent_id: '', sede_id: 'SEDE_A', order: 1 },
    { id: 'UF_INT', name: 'UF Integridad', parent_id: 'GG', sede_id: 'SEDE_A', order: 1 },
    { id: 'UF_GD', name: 'UF Gestión Documental', parent_id: 'GG', sede_id: 'SEDE_A', order: 2 },
    { id: 'TD', name: 'Trámite Documentario', parent_id: 'UF_GD', sede_id: 'SEDE_A', order: 1 },
    { id: 'AC', name: 'Archivo Central', parent_id: 'UF_GD', sede_id: 'SEDE_A', order: 2 },
    { id: 'DTR', name: 'Dirección Técnica Registral', parent_id: '', sede_id: 'SEDE_A', order: 2 }
  ];
  const relations = structures.map(node => ({
    id: 'REL_' + node.id,
    estructura_id: node.id,
    local_id: 'LOCAL_A',
    active: true
  }));
  relations.push({
    id: 'REL_GG_C', estructura_id: 'GG', local_id: 'LOCAL_C', active: true
  });
  const context = {
    estructuraOrg: structures,
    estructuraLocal: relations,
    locales: [
      { id: 'LOCAL_A', name: 'Edificio administrativo Primavera', sede_id: 'SEDE_A', active: true },
      { id: 'LOCAL_B', name: 'Local sin estructura', sede_id: 'SEDE_A', active: true },
      { id: 'LOCAL_C', name: 'AAA Local secundario', sede_id: 'SEDE_A', active: true }
    ],
    sedes: [{ id: 'SEDE_A', name: 'Sede Central' }],
    cargos: []
  };
  const records = [
    { asignacion_id: 'AC_01', estructura_local_id: 'REL_AC', local_id: 'LOCAL_A', order: 1 },
    { asignacion_id: 'DTR_01', estructura_local_id: 'REL_DTR', local_id: 'LOCAL_A', order: 1 },
    { asignacion_id: 'TD_01', estructura_local_id: 'REL_TD', local_id: 'LOCAL_A', order: 1 },
    { asignacion_id: 'UF_INT_01', estructura_local_id: 'REL_UF_INT', local_id: 'LOCAL_A', order: 1 },
    { asignacion_id: 'GG_02', estructura_local_id: 'REL_GG', local_id: 'LOCAL_A', order: 2 },
    { asignacion_id: 'GG_01', estructura_local_id: 'REL_GG', local_id: 'LOCAL_A', order: 1 },
    { asignacion_id: 'GG_03', estructura_local_id: 'REL_GG_C', local_id: 'LOCAL_C', order: 3 },
    { asignacion_id: 'LOCAL_ONLY_01', estructura_local_id: '', local_id: 'LOCAL_B', order: 1 }
  ];
  const ordered = api.sortAssignments(records, context);
  assert.deepEqual(
    ordered.map(record => record.asignacion_id),
    ['GG_01', 'GG_02', 'GG_03', 'UF_INT_01', 'TD_01', 'AC_01', 'DTR_01', 'LOCAL_ONLY_01']
  );
});
test('el servicio, el frontend y las pruebas Core tienen sintaxis válida', () => {
  assert.doesNotThrow(() => new vm.Script(serviceSource));
  assert.doesNotThrow(() => new vm.Script(frontendScript));
  assert.doesNotThrow(() => new vm.Script(coreTestsSource));
  assert.doesNotThrow(() => new vm.Script(coreRepositorySource));
});


test('SUNARP Core ofrece lectura limitada desde el final de una fuente', () => {
  const start = coreRepositorySource.indexOf('function listTailRecords(source, options) {');
  const end = coreRepositorySource.indexOf('function getRecordById(', start);
  const implementation = coreRepositorySource.slice(start, end);
  assert.ok(implementation.includes('sheet.getRange('));
  assert.ok(implementation.includes('startRow, 1, numberOfRows, lastColumn'));
  assert.ok(implementation.includes('const startRow = Math.max(dataStartRow, endRow - limit + 1)'));
  assert.ok(!implementation.includes('getDataRange'));
});
test('SUNARP Core limita la lectura agrupada al rango realmente ocupado de cada pestaña', () => {
  const start = coreRepositorySource.indexOf('function listRecordsFromSources(requests) {');
  const end = coreRepositorySource.indexOf('function ', start + 20);
  const implementation = coreRepositorySource.slice(start, end);
  assert.match(implementation, /const lastRow = sheet\.getLastRow\(\)/);
  assert.match(implementation, /const lastColumn = sheet\.getLastColumn\(\)/);
  assert.match(implementation, /sheet\.getRange\(1, 1, lastRow, lastColumn\)\.getValues\(\)/);
  assert.doesNotMatch(implementation, /sheet\.getDataRange\(\)/);
});

test('SUNARP Core no contiene definiciones globales duplicadas en DataRepository', () => {
  const declarations = [...coreRepositorySource.matchAll(/^function\s+([A-Za-z0-9_$]+)\s*\(/gm)]
    .map(match => match[1]);
  const counts = new Map();
  declarations.forEach(name => counts.set(name, (counts.get(name) || 0) + 1));
  const duplicates = [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([name]) => name);
  assert.deepEqual(duplicates, []);
  assert.match(coreRepositorySource, /ignoreWhitespace/);
});

test('las lecturas del Directorio no ejecutan validación integral de todas las asignaciones', () => {
  for (const name of [
    'getDirectorySiteData',
    'listDirectoryPeople',
    'listDirectoryAssignments'
  ]) {
    const start = serviceSource.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'Debe existir ' + name);
    const next = serviceSource.indexOf('\nfunction ', start + 10);
    const implementation = serviceSource.slice(start, next < 0 ? serviceSource.length : next);
    assert.match(implementation, /validateSnapshot:\s*false/);
  }

  const personBuilderStart = serviceSource.indexOf('function _directoryBuildPersonDetail_(');
  const personBuilderEnd = serviceSource.indexOf('function getDirectoryPersonById(', personBuilderStart);
  const personBuilder = serviceSource.slice(personBuilderStart, personBuilderEnd);
  assert.ok(personBuilderStart >= 0 && personBuilderEnd > personBuilderStart);
  assert.match(personBuilder, /validateSnapshot:\s*false/);

  const initialStart = serviceSource.indexOf('function getDirectoryInitialData(');
  const siteStart = serviceSource.indexOf('function getDirectorySiteData(', initialStart);
  const initial = serviceSource.slice(initialStart, siteStart);
  assert.doesNotMatch(initial, /_directoryLoadContext_|queryRecords|_directoryExecuteAssignmentQuery_/);

  const saveStart = serviceSource.indexOf('function saveDirectoryAssignment(');
  const saveEnd = serviceSource.indexOf('function setDirectoryAssignmentActive(', saveStart);
  const saveImplementation = serviceSource.slice(saveStart, saveEnd);
  assert.match(saveImplementation, /validateSnapshot:\s*false/);
  assert.match(saveImplementation, /_directoryGetNextOrderForLocation_\(/);
  assert.doesNotMatch(saveImplementation, /_directoryGetNextOrder_\(/);
});

test('el catálogo de tipos de documento se resuelve exclusivamente desde Global parameters', () => {
  const requested = [];
  sandbox.getIntranetDataSource = (sourceKey, sheetName, headerRow) => {
    requested.push({ sourceKey, sheetName, headerRow });
    return { sourceKey, sheetName, headerRow };
  };
  sandbox.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    getSourceInfoCached: source => ({
      headers: ['id', 'name']
    })
  };

  const source = api.resolveDocumentTypesSource();

  assert.deepEqual(requested, [{
    sourceKey: 'MASTER_DATA',
    sheetName: 'tipo_documento_identidad',
    headerRow: 1
  }]);
  assert.equal(source.sourceKey, 'MASTER_DATA');
  assert.equal(source.sheetName, 'tipo_documento_identidad');
});

test('las fotos usan la ruta pública de la intranet y no el origen del iframe', () => {
  const context = vm.createContext({
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: name => name === 'INTRANET_PUBLIC_ORIGIN'
          ? 'https://intranet.ejemplo.gob.pe'
          : ''
      })
    }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  assert.equal(context._directoryGetPublicImageBaseUrl_(), 'https://intranet.ejemplo.gob.pe/intranet/');
  const resolver = extractFrontendFunction('resolveDirectoryPhotoUrl');
  const uiContext = vm.createContext({ key: value => String(value || ''), URL });
  vm.runInContext(resolver + '\nthis.resolvePhoto = resolveDirectoryPhotoUrl;', uiContext);
  assert.equal(
    uiContext.resolvePhoto('imagenes/upload/foto.jpg', 'https://intranet.ejemplo.gob.pe/intranet/'),
    'https://intranet.ejemplo.gob.pe/intranet/imagenes/upload/foto.jpg'
  );
  assert.equal(uiContext.resolvePhoto('imagenes/upload/foto.jpg', 'https://script.googleusercontent.com/'), '');
});

test('Ver presenta las fechas como dd/mm/aaaa incluso cuando RPC devuelve objetos Date', () => {
  const formatter = extractFrontendFunction('formatDirectoryDisplayDate');
  const context = vm.createContext({ Date });
  vm.runInContext(formatter + '\nthis.formatDate = formatDirectoryDisplayDate;', context);
  assert.equal(context.formatDate('1971-12-03'), '03/12/1971');
  assert.equal(context.formatDate(new Date('2025-12-02T05:00:00.000Z')), '02/12/2025');
  assert.equal(
    context.formatDate('Fri Dec 03 1971 00:00:00 GMT-0500 (hora estándar de Perú)'),
    '03/12/1971'
  );
});

test('Ver muestra documento y fotografía; distribuye los campos de asignaciones en dos columnas', () => {
  assert.match(frontendSource, /personalData\.tipo_documento_name \|\| personalData\.tipo_documento/);
  assert.match(frontendSource, /personalData\.numero_documento \|\| detail\.numero_documento/);
  assert.match(frontendSource, /renderDirectoryPhotoPreview\(imageId, photo, detail\.photoBaseUrl\)/);
  assert.match(frontendSource, /formatDirectoryDisplayDate/);
  assert.match(frontendSource, /directory-person-view-profile/);
  assert.match(viewSource, /directory-person-view-fields\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test('normaliza fechas de Sheets serializadas como texto y fechas dd/mm/aaaa', () => {
  const context = vm.createContext({
    Utilities: {
      formatDate: date => date.toISOString().slice(0, 10)
    },
    Session: { getScriptTimeZone: () => 'America/Lima' }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  assert.equal(context._directoryFormatDateInput_('2026-12-13'), '2026-12-13');
  assert.equal(context._directoryFormatDateInput_('03/12/1971'), '1971-12-03');
  assert.equal(
    context._directoryFormatDateInput_('Fri Dec 03 1971 00:00:00 GMT-0500 (hora estándar de Perú)'),
    '1971-12-03'
  );
  assert.equal(context._directoryFormatDateInput_('2026-02-30'), '');
});

test('la exportación solo devuelve asignaciones de la instantánea autorizada y campos del formulario', () => {
  const context = vm.createContext({
    Utilities: { formatDate: date => date.toISOString().slice(0, 10) },
    Session: { getScriptTimeZone: () => 'America/Lima' },
    SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  context._directorySource_ = name => name;
  context._directoryResolveDocumentTypesSource_ = () => 'tipo_documento_identidad';
  context.getDirectorySiteData = siteId => {
    assert.equal(siteId, 'SEDE_1');
    return {
      records: [{
        asignacion_id: 'ASG_001',
        persona_id: 'PER_001',
        nombres: 'Ana',
        apellidos: 'Pérez',
        correo_institucional: 'ana@sunarp.gob.pe',
        cargo_name: 'Analista',
        condicion_cargo_name: 'Designado',
        sede_name: 'Sede Central',
        local_name: 'Edificio principal',
        estructura_path: 'Gerencia General / Oficina de Comunicaciones',
        referencia: 'Piso 2',
        anexo: 1234,
        observaciones: 'Observación'
      }]
    };
  };
  context.SUNARPCore.listRecordsFromSourcesCached = requests => {
    assert.deepEqual(JSON.parse(JSON.stringify(requests.map(item => item.key))), ['personalData', 'documentTypes']);
    return {
      personalData: [{
        servidor_id: 'PER_001',
        tipo_documento: 'TD_001',
        numero_documento: '12345678',
        fecha_nacimiento: '03/12/1971',
        fecha_inicio_servicios: '2020-01-02',
        fecha_cese: '',
        image_id: 'imagenes/foto.jpg'
      }],
      documentTypes: [{ id: 'TD_001', name: 'DNI' }]
    };
  };

  const rows = context.getDirectoryExportData('SEDE_1', ['ASG_001']);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].tipo_documento, 'DNI');
  assert.equal(rows[0].fecha_nacimiento, '1971-12-03');
  assert.equal(rows[0].cargo, 'Analista');
  assert.equal(rows[0].dependencia, 'Gerencia General / Oficina de Comunicaciones');
  assert.equal(rows[0].anexo, 1234);
  assert.equal(rows[0].image_id, 'imagenes/foto.jpg');
  assert.equal(Object.prototype.hasOwnProperty.call(rows[0], 'persona_id'), false);
  assert.throws(
    () => context.getDirectoryExportData('SEDE_1', ['ASG_NO_AUTORIZADA']),
    /no pertenece al conjunto autorizado/i
  );
});

test('Información de personal exporta los campos de edición y agrupa el PDF por sede, local y dependencia', () => {
  assert.match(frontendSource, /recordFields:\s*\[/);
  assert.match(frontendSource, /getDirectoryExportData/);
  assert.match(frontendSource, /exportPdfColumns/);
  assert.match(frontendSource, /exportPdfBody/);
  assert.match(frontendSource, /DEPENDENCIA:/);
  assert.match(uiDataTableSource, /const filteredRows = getFilteredData\(\)/);
  assert.match(uiDataTableSource, /options\.exportData\(\{/);
  assert.match(uiDataTableSource, /options\.exportPdfBody/);
  assert.match(uiDataTableSource, /fillColor:\s*\[232,\s*232,\s*232\]/);
  assert.match(uiDataTableSource, /FF000000/);
  assert.match(uiDataTableSource, /FFFFFFFF/);
  assert.match(uiServerSource, /xlsx-js-style@1\.2\.0\/dist\/xlsx\.min\.js/);
});

test('acepta fechas ISO válidas y campos de fecha vacíos', () => {
  assert.equal(api.normalizeDate('2026-02-28', 'Fecha'), '2026-02-28');
  assert.equal(api.normalizeDate('', 'Fecha'), '');
});

test('rechaza fechas inexistentes y formatos ambiguos', () => {
  assert.throws(() => api.normalizeDate('2026-02-30', 'Fecha'), /calendario/i);
  assert.throws(() => api.normalizeDate('28/02/2026', 'Fecha'), /AAAA-MM-DD/i);
});

test('normaliza tipo y número documental eliminando espacios y convirtiendo a mayúsculas', () => {
  assert.equal(api.normalizeDocument(' d n i ', 'Tipo'), 'DNI');
  assert.equal(api.normalizeDocument(' 12 345 678 ', 'Número'), '12345678');
});

test('normaliza image_id y rechaza rutas absolutas, traversal y formatos no admitidos', () => {
  const imagePath = 'imagenes/upload/fotografias-personal/sedes/sede-central/PER_001-foto.jpg';
  assert.equal(api.normalizeImageId(imagePath), imagePath);
  assert.equal(api.normalizeImageId(''), '');
  assert.throws(() => api.normalizeImageId('../imagenes/foto.jpg'), /ruta relativa segura/i);
  assert.throws(() => api.normalizeImageId('/imagenes/foto.jpg'), /ruta relativa segura/i);
  assert.throws(() => api.normalizeImageId('imagenes/upload/foto.svg'), /JPG, PNG o WebP/i);
});

test('formatea fechas ISO recibidas con componente de hora para inputs date', () => {
  assert.equal(api.formatDateInput('2026-02-28T00:00:00.000Z'), '2026-02-28');
  assert.equal(api.formatDateInput('2026-02-28'), '2026-02-28');
  assert.equal(api.formatDateInput(''), '');
});

test('rechaza valores documentales que exceden el máximo de 30 caracteres', () => {
  assert.throws(() => api.normalizeDocument('D'.repeat(31), 'Tipo'), /30 caracteres/);
});

test('rechaza un documento duplicado aunque el registro existente tenga espacios', () => {
  assert.throws(
    () => api.assertDocumentAvailable(
      'DNI',
      '12345678',
      [{ servidor_id: 'PER_001', tipo_documento: 'dni', numero_documento: '12 345 678' }],
      'PER_002'
    ),
    /documento ya está registrado/i
  );
});

test('permite el mismo número cuando el tipo documental es distinto', () => {
  assert.doesNotThrow(() => api.assertDocumentAvailable(
    'CE',
    '12345678',
    [{ servidor_id: 'PER_001', tipo_documento: 'DNI', numero_documento: '12345678' }],
    'PER_002'
  ));
});

test('permite conservar el documento de la misma persona durante una edición', () => {
  assert.doesNotThrow(() => api.assertDocumentAvailable(
    'DNI',
    '12345678',
    [{ servidor_id: 'PER_001', tipo_documento: 'DNI', numero_documento: '12345678' }],
    'PER_001'
  ));
});

test('genera el siguiente identificador sin reutilizar los existentes', () => {
  assert.equal(
    api.generateId(
      [{ persona_id: 'PER_001' }, { persona_id: 'PER_009' }, { persona_id: 'otro' }],
      { field: 'persona_id', prefix: 'PER_', digits: 3 }
    ),
    'PER_010'
  );
});

test('calcula el orden por unidad orgánica en todas sus ubicaciones y por local para asignaciones local-only', () => {
  const context = assignmentContext();
  context.estructuraLocal.push({
    id: 'REL_2', estructura_id: 'EST_1', local_id: 'LOC_1'
  });
  context.estructuraOrg.push({
    id: 'EST_2', name: 'Otra oficina', parent_id: '', sede_id: 'SEDE_1', tipo_estructura_id: 'TE_1'
  });
  context.locales.push({
    id: 'LOC_2', name: 'Otro local', sede_id: 'SEDE_1', tipo_local_id: 'TL_1'
  });
  context.estructuraLocal.push({
    id: 'REL_3', estructura_id: 'EST_2', local_id: 'LOC_1'
  }, {
    id: 'REL_4', estructura_id: 'EST_1', local_id: 'LOC_2'
  });

  const records = [
    { estructura_local_id: 'REL_1', local_id: '', order: 3 },
    { estructura_local_id: 'REL_2', local_id: 'LOC_1', order: 8 },
    { estructura_local_id: 'REL_3', local_id: '', order: 90 },
    { estructura_local_id: '', local_id: 'LOC_1', order: 50 },
    { estructura_local_id: 'REL_4', local_id: '', order: 70 }
  ];
  const structuredTarget = api.resolveAssignmentLocation(
    { estructura_local_id: 'REL_2', local_id: 'LOC_1' }, context, true
  );
  const localOnlyTarget = api.resolveAssignmentLocation(
    { estructura_local_id: '', local_id: 'LOC_1' }, context, true
  );
  const otherLocalTarget = api.resolveAssignmentLocation(
    { estructura_local_id: 'REL_4', local_id: '' }, context, true
  );

  assert.equal(api.getNextOrder(records, structuredTarget, context), 71);
  assert.equal(api.getNextOrder(records, localOnlyTarget, context), 51);
  assert.equal(api.getNextOrder(records, otherLocalTarget, context), 71);
});

test('normaliza estados booleanos y rechaza valores ambiguos', () => {
  assert.equal(api.normalizeBoolean('true'), true);
  assert.equal(api.normalizeBoolean('0'), false);
  assert.throws(() => api.normalizeBoolean('desconocido'), /verdadero o falso/i);
});

test('admite anexo vacío y valida anexos enteros', () => {
  assert.equal(api.normalizeInteger('', 'Anexo', true), '');
  assert.equal(api.normalizeInteger('1234', 'Anexo', true), 1234);
  assert.throws(() => api.normalizeInteger('12A', 'Anexo', true), /número entero/i);
});


test('la creación de personas no está expuesta como operación independiente', () => {
  assert.ok(serviceSource.includes('function _saveDirectoryPerson_('));
  assert.equal(serviceSource.includes('function saveDirectoryPerson('), false);
});

test('la edición coordinada impide usar una asignación perteneciente a otra persona', () => {
  assert.match(serviceSource, /La asignación seleccionada no pertenece a la persona indicada/);
});

test('la eliminación de persona comprueba la ficha en el snapshot de datos personales', () => {
  assert.match(serviceSource, /const personalData = _directoryFindPersonalDataById_\(id\)/);
  assert.doesNotMatch(serviceSource, /_directoryLoadPersonalDataLinks_/);
});


function createDirectorySandbox() {
  const context = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  context._directoryAssertAllowedFields_ = () => true;
  context._directoryLoadContext_ = () => ({ datosPersonales: [] });
  context._directoryAuthorizationContext_ = permissionCode => ({
    auth: {},
    moduleId: 'MOD_INFO_PERSONAL',
    permissionCode,
    structures: [],
    locals: []
  });
  context._directoryFindAuthorizedAssignmentById_ = (snapshot, _authorization, id) =>
    (snapshot.asignaciones || []).find(item =>
      String(item.asignacion_id) === String(id)
    ) || null;
  context._directoryAssertDocumentAvailable_ = (type, number) => ({
    tipo_documento: String(type).toUpperCase(),
    numero_documento: String(number)
  });
  context._directoryInvalidateCache_ = () => {};
  context._directorySource_ = name => name;
  context.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: (source, filters) => {
      const snapshot = context._directoryLoadContext_() || {};
      const field = Object.keys(filters)[0];
      const rows = field === 'persona_id'
        ? (snapshot.personas || [])
        : field === 'servidor_id'
          ? (snapshot.datosPersonales || [])
          : [];
      const records = rows.filter(item => String(item[field] || '') === String(filters[field] || ''));
      return { records, total: records.length };
    },
    searchRecordsByFields: (source, query, fields) => {
      const snapshot = context._directoryLoadContext_() || {};
      const expected = String(query || '').toLowerCase();
      const records = (snapshot.personas || []).filter(item =>
        fields.some(field => String(item[field] || '').toLowerCase().includes(expected))
      );
      return { records, total: records.length };
    },
    listRecordsFromSourcesCached: () => ({
      people: (context._directoryLoadContext_().personas || [])
    })
  };
  return context;
}

test('el alta coordinada crea persona, ficha y primera asignación en ese orden', () => {
  const context = createDirectorySandbox();
  const calls = [];
  context._saveDirectoryPerson_ = payload => {
    calls.push('persona');
    return { person: { persona_id: 'PER_001' } };
  };
  context._saveDirectoryPersonalData_ = payload => {
    calls.push('ficha');
    return { personalData: { servidor_id: payload.servidor_id } };
  };
  context.saveDirectoryAssignment = payload => {
    calls.push('asignacion');
    return { assignment: { asignacion_id: 'ASG_001' } };
  };

  const result = context.saveDirectoryEntry({
    nombres: 'Ana',
    apellidos: 'Pérez',
    tipo_documento: 'DNI',
    numero_documento: '12345678',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_001'
  });

  assert.deepEqual(calls, ['persona', 'ficha', 'asignacion']);
  assert.equal(result.person.persona_id, 'PER_001');
  assert.equal(result.personalData.servidor_id, 'PER_001');
  assert.equal(result.assignment.asignacion_id, 'ASG_001');
});

test('si falla la primera asignación, el alta coordinada compensa persona y ficha', () => {
  const context = createDirectorySandbox();
  const deleted = [];
  context._saveDirectoryPerson_ = () => ({ person: { persona_id: 'PER_002' } });
  context._saveDirectoryPersonalData_ = () => ({ personalData: { servidor_id: 'PER_002' } });
  context.saveDirectoryAssignment = () => { throw new Error('fallo de asignación'); };
  context.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    deleteRecord: (source, field, id) => {
      deleted.push([source, field, id]);
      return { success: true };
    }
  };

  assert.throws(() => context.saveDirectoryEntry({
    nombres: 'Luis',
    apellidos: 'Díaz',
    tipo_documento: 'DNI',
    numero_documento: '87654321',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_001'
  }), /fallo de asignación/);

  assert.deepEqual(deleted, [
    ['servidores datos personales', 'servidor_id', 'PER_002'],
    ['personas', 'persona_id', 'PER_002']
  ]);
});

test('el guardado no admite un flujo separado para registrar asignaciones adicionales', () => {
  const context = createDirectorySandbox();
  assert.throws(() => context.saveDirectoryEntry({
    persona_id: 'PER_009',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_001'
  }), /deben enviarse juntas desde el formulario del servidor/);
});


test('la edición coordinada recupera la asignación anterior por ID sin cargar toda la tabla', () => {
  const context = createDirectorySandbox();
  const person = {
    persona_id: 'PER_012', nombres: 'Ana', apellidos: 'Pérez',
    correo_institucional: 'ana@sunarp.gob.pe'
  };
  const personalData = {
    servidor_id: 'PER_012', tipo_documento: 'DNI', numero_documento: '12345678',
    fecha_nacimiento: '', fecha_inicio_servicios: '', fecha_cese: ''
  };
  const previousAssignment = {
    asignacion_id: 'ASG_012', persona_id: 'PER_012', cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1', local_id: '', active: true, order: 2
  };
  let loadOptions = null;
  let lookupId = '';

  context._directoryLoadContext_ = options => {
    if (options) loadOptions = options;
    return {
      personas: [person],
      datosPersonales: [personalData],
      asignaciones: [],
      estructuraLocal: [],
      estructuraOrg: [],
      locales: []
    };
  };
  context._directoryFindAuthorizedAssignmentById_ = (_snapshot, _authorization, id) => {
    lookupId = id;
    return previousAssignment;
  };
  context._directoryAssertDocumentAvailable_ = () => ({
    tipo_documento: 'DNI',
    numero_documento: '12345678'
  });
  context._saveDirectoryPerson_ = () => ({ person });
  context.saveDirectoryPersonalData = () => ({ personalData });
  context.saveDirectoryAssignment = () => ({
    assignment: { asignacion_id: 'ASG_012' }
  });

  const result = context.saveDirectoryEntry({
    persona_id: 'PER_012',
    asignacion_id: 'ASG_012',
    nombres: 'Ana',
    apellidos: 'Pérez',
    tipo_documento: 'DNI',
    numero_documento: '12345678',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1'
  });

  assert.equal(loadOptions.includeAssignments, false);
  assert.equal(loadOptions.validateSnapshot, false);
  assert.equal(lookupId, 'ASG_012');
  assert.equal(result.success, true);
});

test('la edición rechaza una asignación que pertenece a otra persona antes de escribir', () => {
  const context = createDirectorySandbox();
  let writes = 0;
  context._directoryLoadContext_ = () => ({
    personas: [{ persona_id: 'PER_001', nombres: 'Ana', apellidos: 'Pérez' }],
    datosPersonales: [],
    asignaciones: [{ asignacion_id: 'ASG_002', persona_id: 'PER_002' }]
  });
  context._directoryAssertDocumentAvailable_ = () => ({
    tipo_documento: 'DNI',
    numero_documento: '12345678'
  });
  context._saveDirectoryPerson_ = () => { writes++; };
  context.saveDirectoryPersonalData = () => { writes++; };
  context.saveDirectoryAssignment = () => { writes++; };

  assert.throws(() => context.saveDirectoryEntry({
    persona_id: 'PER_001',
    asignacion_id: 'ASG_002',
    nombres: 'Ana',
    apellidos: 'Pérez',
    tipo_documento: 'DNI',
    numero_documento: '12345678'
  }), /no pertenece a la persona indicada/i);
  assert.equal(writes, 0);
});


test('guardar datos personales consulta únicamente las asignaciones de la persona', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const person = {
    persona_id: 'PER_015',
    nombres: 'Ana',
    apellidos: 'Pérez',
    correo_institucional: 'ana@sunarp.gob.pe'
  };
  const linkedAssignment = {
    asignacion_id: 'ASG_015',
    persona_id: 'PER_015',
    estructura_local_id: 'REL_1',
    local_id: ''
  };
  const lookupCalls = [];
  let loadOptions = null;
  let scopeAssignments = null;
  let permissionRequested = '';

  vmContext._directoryAssertAllowedFields_ = () => true;
  vmContext._directoryLoadContext_ = options => {
    loadOptions = options;
    return { asignaciones: [], estructuraLocal: [], estructuraOrg: [], locales: [] };
  };
  vmContext._directorySource_ = name => name;
  vmContext.getIntranetDataSource = (_key, sheetName) => ({ sheetName });
  vmContext._directoryAuthorizationContext_ = permission => {
    permissionRequested = permission;
    return { auth: {}, structures: [], locals: [] };
  };
  vmContext._directoryAssertPersonMutationScope_ = (_authorization, _person, assignments, context) => {
    scopeAssignments = assignments;
    assert.equal(context.asignaciones.length, 0);
  };
  vmContext._directoryAssertDocumentAvailable_ = () => ({
    tipo_documento: 'DNI',
    numero_documento: '12345678'
  });
  vmContext._accessRunAudited_ = (_auth, _event, callback) => callback().value;
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: (source, filters) => {
      lookupCalls.push({ source, filters });
      if (source === 'personas') return { records: [person], total: 1 };
      if (source === 'asignaciones') return { records: [linkedAssignment], total: 1 };
      if (source === 'servidores datos personales') return { records: [], total: 0 };
      throw new Error('Fuente inesperada: ' + source);
    },
    assertValidRecord: () => true,
    insertRecord: (source, record) => ({ success: true, record })
  };

  const result = vmContext._saveDirectoryPersonalData_({
    servidor_id: 'PER_015',
    tipo_documento: 'DNI',
    numero_documento: '12345678'
  }, false);

  assert.equal(loadOptions.includeAssignments, false);
  assert.equal(loadOptions.includePersonalData, false);
  assert.equal(permissionRequested, 'INFORMACION_PERSONAL_EDITAR');
  assert.equal(scopeAssignments.length, 1);
  assert.equal(scopeAssignments[0].asignacion_id, 'ASG_015');
  assert.deepEqual(JSON.parse(JSON.stringify(lookupCalls)), [
    { source: 'personas', filters: { persona_id: 'PER_015' } },
    { source: 'asignaciones', filters: { persona_id: 'PER_015' } },
    { source: 'servidores datos personales', filters: { servidor_id: 'PER_015' } }
  ]);
  assert.equal(result.success, true);
});

test('la edición de datos personales conserva image_id cuando el payload no lo incluye', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const person = {
    persona_id: 'PER_015', nombres: 'Ana', apellidos: 'Pérez',
    correo_institucional: 'ana@sunarp.gob.pe'
  };
  const assignment = {
    asignacion_id: 'ASG_015', persona_id: 'PER_015',
    estructura_local_id: 'REL_1', local_id: ''
  };
  const existing = {
    servidor_id: 'PER_015', tipo_documento: 'DNI', numero_documento: '12345678',
    fecha_nacimiento: '1990-01-02', fecha_inicio_servicios: '2020-02-03',
    fecha_cese: '', image_id: 'imagenes/upload/fotografias-personal/sedes/sede-central/PER_015-foto.jpg'
  };
  let writtenPatch = null;
  vmContext._directoryLoadContext_ = () => ({
    asignaciones: [], estructuraLocal: [], estructuraOrg: [], locales: []
  });
  vmContext._directoryAuthorizationContext_ = () => ({ auth: {} });
  vmContext._directoryAssertPersonMutationScope_ = () => {};
  vmContext._directoryAssertDocumentAvailable_ = (type, number) => ({
    tipo_documento: type, numero_documento: number
  });
  vmContext._accessRunAudited_ = (_auth, _event, callback) => callback().value;
  vmContext._directorySource_ = name => name;
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: source => {
      if (source === 'personas') return { records: [person], total: 1 };
      if (source === 'asignaciones') return { records: [assignment], total: 1 };
      if (source === 'servidores datos personales') return { records: [existing], total: 1 };
      throw new Error('Fuente inesperada: ' + source);
    },
    updateRecord: (_source, _field, _id, patch) => {
      writtenPatch = patch;
      return { success: true, record: patch };
    }
  };
  const result = vmContext._saveDirectoryPersonalData_({
    servidor_id: 'PER_015',
    tipo_documento: 'DNI',
    numero_documento: '12345678',
    fecha_nacimiento: '1990-01-02',
    fecha_inicio_servicios: '2020-02-03',
    fecha_cese: ''
  }, false);
  assert.equal(writtenPatch.image_id, existing.image_id);
  assert.equal(result.personalData.image_id, existing.image_id);
});

test('el guardado directo de ficha personal aplica la unicidad documental normalizada', () => {
  const start = serviceSource.indexOf('function _saveDirectoryPersonalData_(');
  const end = serviceSource.indexOf('function saveDirectoryEntry(', start);
  const implementation = serviceSource.slice(start, end);
  assert.ok(implementation.includes('_directoryAssertDocumentAvailable_('));
});


test('el editor guarda observaciones y condición dentro del borrador de la asignación', () => {
  assert.ok(frontendSource.includes("observations.id='directoryEditorObservations'"));
  assert.ok(frontendSource.includes("observaciones:key(observations.value)"));
  assert.ok(frontendSource.includes("condicion_cargo:key(condition.value)"));
  assert.ok(frontendSource.includes('directoryAssignmentsTableHost'));
});

test('el formulario usa búsqueda documental y administra asignaciones en una tabla única', () => {
  assert.match(frontendSource, /callServer\('getDirectoryFormBootstrap'\)/);
  assert.ok(frontendSource.includes("callServer('searchDirectoryPersonByDocument'"));
  assert.ok(frontendSource.includes('directoryAssignmentEditorHost'));
  assert.ok(frontendSource.includes('directoryAssignmentsTableHost'));
  assert.ok(frontendSource.includes('directoryAddAssignment'));
  assert.ok(frontendSource.includes('directoryFormTipoDocumento'));
  assert.ok(frontendSource.includes('openDirectoryForm(null)'));
  assert.ok(frontendSource.includes('removedAssignmentIds:Array.from(removedIds)'));
  assert.ok(frontendSource.includes('Conserva al menos una asignación registrada'));
  assert.ok(frontendSource.includes('Primero agrega o cancela la asignación que estás editando'));
  assert.doesNotMatch(frontendSource,/firstAssignmentRow\\.cloneNode\\(true\\)/);
});

test('saveDirectoryEntry coordina todas las asignaciones dentro del formulario de persona', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  let firstPayload = null;
  const extraAssignments = [];
  vmContext._saveDirectoryEntrySingle_ = payload => {
    firstPayload = payload;
    return {
      success: true,
      person: { persona_id: 'PER_701' },
      assignment: { assignment: { asignacion_id: 'ASG_701', persona_id: 'PER_701' } }
    };
  };
  vmContext.saveDirectoryAssignment = payload => {
    extraAssignments.push(payload);
    return { assignment: { asignacion_id: 'ASG_702', persona_id: payload.persona_id } };
  };
  const result = vmContext.saveDirectoryEntry({
    nombres: 'Ana',
    apellidos: 'Pérez',
    assignments: [
      { cargo_id: 'CAR_1', estructura_local_id: 'REL_1', local_id: '' },
      { cargo_id: 'CAR_2', estructura_local_id: '', local_id: 'LOC_2' }
    ]
  });
  assert.equal(firstPayload.assignments, undefined);
  assert.equal(firstPayload.cargo_id, 'CAR_1');
  assert.equal(extraAssignments.length, 1);
  assert.equal(extraAssignments[0].persona_id, 'PER_701');
  assert.equal(extraAssignments[0].cargo_id, 'CAR_2');
  assert.equal(result.assignments.length, 2);
  assert.equal(result.assignments[1].asignacion_id, 'ASG_702');
});



function assignmentContext() {
  return {
    personas: [{ persona_id: 'PER_001', nombres: 'Ana', apellidos: 'Pérez' }],
    datosPersonales: [],
    asignaciones: [],
    cargos: [{ id: 'CAR_001', name: 'Analista' }],
    sedes: [{ id: 'SEDE_1', name: 'Lima' }],
    locales: [{ id: 'LOC_1', name: 'Local Lima', sede_id: 'SEDE_1', tipo_local_id: 'TL_1' }],
    estructuraOrg: [{ id: 'EST_1', name: 'Oficina', parent_id: '', sede_id: 'SEDE_1', tipo_estructura_id: 'TE_1' }],
    estructuraLocal: [{ id: 'REL_1', estructura_id: 'EST_1', local_id: 'LOC_1' }],
    tiposLocal: [{ id: 'TL_1', name: 'Sede' }],
    tiposEstructura: [{ id: 'TE_1', name: 'Oficina' }]
  };
}

function createDirectoryQueryAuthorization(context, scopes) {
  return {
    auth: {
      authenticated: true,
      personaId: 'PER_ADMIN',
      moduleAccess: [{
        modulo_id: 'MOD_INFO_PERSONAL',
        permissionCodes: ['INFORMACION_PERSONAL_VER'],
        scopes
      }]
    },
    moduleId: 'MOD_INFO_PERSONAL',
    structures: context.estructuraOrg,
    locals: context.locales
  };
}

test('la consulta del Directorio traduce SEDE en relaciones y adscripciones directas al local', () => {
  sandbox.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow, spreadsheetId: 'SPREADSHEET_' + sourceKey
  });
  sandbox.SUNARPCore = { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy };
  const context = assignmentContext();
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', incluir_descendientes: false }
  ]);
  const descriptor = api.buildAssignmentQuery(context, authorization, { active: 'all' });
  const groups = JSON.parse(JSON.stringify(descriptor.queryOptions.anyOf));
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0], { estructura_local_id: ['REL_1'] });
  assert.deepEqual(groups[1], { local_id: ['LOC_1'], estructura_local_id: '' });
  assert.equal(
    descriptor.queryOptions.authorization.scopeRecordLookups[0].values.REL_1.estructura_id,
    'EST_1'
  );
  assert.equal(descriptor.queryOptions.authorization.scopeRecordLookups[0].requireEqualFields[0], 'local_id');
  assert.equal(descriptor.queryOptions.authorization.scopeRecordLookups[0].required, true);
  assert.equal(descriptor.queryOptions.authorization.scopeRecordLookups[1].required, true);
  assert.ok(descriptor.queryOptions.authorization.catalogSources.some(item =>
    item.sourceKey === 'SECURITY' && item.sheetName === 'EstructuraOrg'
  ));
});

test('la consulta de ESTRUCTURA_ORG incluye descendientes pero no asignaciones directas a locales', () => {
  sandbox.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow, spreadsheetId: 'SPREADSHEET_' + sourceKey
  });
  sandbox.SUNARPCore = { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy };
  const context = assignmentContext();
  context.estructuraOrg.push({
    id: 'EST_CHILD', name: 'Unidad hija', parent_id: 'EST_1',
    sede_id: 'SEDE_1', tipo_estructura_id: 'TE_1'
  });
  context.estructuraLocal.push({
    id: 'REL_CHILD', estructura_id: 'EST_CHILD', local_id: 'LOC_1'
  });
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'ESTRUCTURA_ORG', referencia_id: 'EST_1', incluir_descendientes: true }
  ]);
  const descriptor = api.buildAssignmentQuery(context, authorization, { active: 'all' });
  const groups = JSON.parse(JSON.stringify(descriptor.queryOptions.anyOf));
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0], { estructura_local_id: ['REL_1', 'REL_CHILD'] });
});

test('la consulta de orden local-only excluye todas las asignaciones vinculadas a estructura_local', () => {
  sandbox.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow, spreadsheetId: 'SPREADSHEET_' + sourceKey
  });
  sandbox.SUNARPCore = { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy };
  const context = assignmentContext();
  context.asignaciones = [
    { asignacion_id: 'ASG_LOCAL', estructura_local_id: '', local_id: 'LOC_1' },
    { asignacion_id: 'ASG_ORG', estructura_local_id: 'REL_1', local_id: '' }
  ];
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', incluir_descendientes: false }
  ]);
  const descriptor = api.buildAssignmentQuery(context, authorization, {
    active: 'all', sedeId: 'SEDE_1', localId: 'LOC_1', localOnly: true
  });
  assert.deepEqual(JSON.parse(JSON.stringify(descriptor.queryOptions.anyOf)), [
    { local_id: ['LOC_1'], estructura_local_id: '' }
  ]);
});

test('la consulta de LOCAL incluye asignaciones por relación y asignaciones directas al local', () => {
  sandbox.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow, spreadsheetId: 'SPREADSHEET_' + sourceKey
  });
  sandbox.SUNARPCore = { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy };
  const context = assignmentContext();
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'LOCAL', referencia_id: 'LOC_1', incluir_descendientes: false }
  ]);
  const descriptor = api.buildAssignmentQuery(context, authorization, { active: 'all' });
  const groups = JSON.parse(JSON.stringify(descriptor.queryOptions.anyOf));
  assert.deepEqual(groups, [
    { estructura_local_id: ['REL_1'] },
    { local_id: ['LOC_1'], estructura_local_id: '' }
  ]);
  assert.equal(
    descriptor.queryOptions.authorization.scopeRecordLookups[0].values.REL_1.local_id,
    'LOC_1',
    'La autorización puede resolver el local efectivo aunque asignaciones.local_id esté vacío'
  );
});

test('listDirectoryPeople consulta personas distintas y recupera solo las asignaciones de la página', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });

  vmContext.getIntranetDataSource = (_key, sheetName) => ({ sheetName });
  const calls = [];
  const context = {
    personas: [],
    asignaciones: [],
    datosPersonales: [],
    sedes: [{ id: 'S1', name: 'Sede' }],
    tiposLocal: [],
    locales: [{ id: 'L1', name: 'Local', sede_id: 'S1' }],
    tiposEstructura: [],
    estructuraOrg: [{ id: 'E1', sede_id: 'S1' }],
    estructuraLocal: [{ id: 'R1', estructura_id: 'E1', local_id: 'L1', active: true }],
    cargos: [{ id: 'C1', name: 'Cargo', active: true }]
  };
  vmContext._directoryAuthorizationContext_ = () => ({
    auth: {
      moduleAccess: [{
        modulo_id: 'MOD_INFO_PERSONAL',
        scopes: [{ tipo_ambito_id: 'TOTAL', referencia_id: '' }]
      }]
    },
    moduleId: 'MOD_INFO_PERSONAL',
    permissionCode: 'INFORMACION_PERSONAL_VER',
    structures: [],
    locals: []
  });
  vmContext._directoryLoadContext_ = options => {
    assert.equal(options.includePeople, false);
    assert.equal(options.includeAssignments, false);
    assert.equal(options.includePersonalData, false);
    return context;
  };
  vmContext._directoryExecuteAssignmentQuery_ = (
    _context, _authorization, options, _idField, offset, limit,
    _enrich, distinctBy
  ) => {
    calls.push({ options, offset, limit, distinctBy });
    if (distinctBy === 'persona_id') {
      return {
        records: [
          { asignacion_id: 'A2', persona_id: 'PER_002' },
          { asignacion_id: 'A3', persona_id: 'PER_003' }
        ],
        total: 3,
        hasMore: true
      };
    }
    assert.deepEqual(Array.from(options.personaIds), ['PER_002', 'PER_003']);
    return {
      records: [
        { asignacion_id: 'A2', persona_id: 'PER_002', cargo_id: 'C1', estructura_local_id: 'R1', local_id: 'L1', active: true, order: 1 },
        { asignacion_id: 'A2B', persona_id: 'PER_002', cargo_id: 'C1', estructura_local_id: 'R1', local_id: 'L1', active: false, order: 2 },
        { asignacion_id: 'A3', persona_id: 'PER_003', cargo_id: 'C1', estructura_local_id: 'R1', local_id: 'L1', active: true, order: 1 }
      ],
      total: 3
    };
  };
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: (source, filters, options) => {
      assert.equal(source.sheetName, 'personas');
      assert.equal(options.searchField, 'persona_id');
      assert.deepEqual(Array.from(filters.persona_id), ['PER_002', 'PER_003']);
      return {
        records: [
          { persona_id: 'PER_002', nombres: 'Ana', apellidos: 'Beta' },
          { persona_id: 'PER_003', nombres: 'Bea', apellidos: 'Gamma' }
        ],
        total: 2
      };
    }
  };
  vmContext._directoryCreateMap_ = (records, field = 'id') =>
    new Map((records || []).map(item => [String(item[field]), item]));
  vmContext._directoryBuildRelations_ = () => [{
    id: 'R1', estructura_id: 'E1', local_id: 'L1',
    estructura_name: 'Unidad', estructura_path: 'Unidad',
    sede_name: 'Sede', referencia: 'Referencia', display_name: 'Unidad - Local',
    active: true
  }];
  vmContext._directoryResolveAssignmentLocation_ = () => ({
    estructura_id: 'E1', sede_id: 'S1',
    relation: { id: 'R1' },
    local: { id: 'L1', name: 'Local' }
  });
  vmContext._directoryEnrichAssignment_ = (item, _context, _relations, people) =>
    Object.assign({}, item, {
      nombres: people.get(item.persona_id).nombres
    });

  const result = vmContext.listDirectoryPeople({
    active: true,
    search: 'ana',
    offset: 10,
    limit: 2
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].distinctBy, 'persona_id');
  assert.equal(calls[0].offset, 10);
  assert.equal(calls[0].limit, 2);
  assert.equal(calls[0].options.sortBy, 'persona_id');
  assert.equal(calls[0].options.search, 'ana');
  assert.equal(calls[1].options.active, 'all');
  assert.equal(calls[1].limit, 1000);
  assert.equal(result.total, 3);
  assert.equal(result.offset, 10);
  assert.equal(result.limit, 2);
  assert.equal(result.hasMore, true);
  assert.deepEqual(Array.from(result.records, item => item.persona_id), ['PER_002', 'PER_003']);
  assert.equal(result.records[0].assignments.length, 2);
  assert.equal(result.records[1].assignments.length, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(result.records[0], 'personalData'), false);
});

test('listDirectoryAssignments pagina mediante Core y no carga asignaciones completas', () => {
  const context = assignmentContext();
  const pagePerson = { persona_id: 'PER_001', nombres: 'Ana', apellidos: 'Pérez' };
  context.personas = [];
  context.asignaciones = [];
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', incluir_descendientes: false }
  ]);
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow
  });
  vmContext._directoryAuthorizationContext_ = () => authorization;
  vmContext._directoryLoadContext_ = options => {
    assert.equal(options.includeAssignments, false);
    return context;
  };
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow, spreadsheetId: 'SPREADSHEET_' + sourceKey
  });
  let query;
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    queryRecords: (source, options) => {
      query = { source, options };
      return {
        records: [{
          asignacion_id: 'ASG_001', persona_id: 'PER_001', cargo_id: 'CAR_001',
          estructura_local_id: 'REL_1', local_id: '', active: true, order: 1
        }],
        total: 21,
        offset: options.offset,
        limit: options.limit,
        hasMore: true
      };
    },
    findRecordsByFields: (source, filters) => {
      const ids = Array.isArray(filters.persona_id) ? Array.from(filters.persona_id) : [filters.persona_id];
      const records = ids.includes('PER_001') ? [pagePerson] : [];
      return { records, total: records.length };
    }
  };
  const result = vmContext.listDirectoryAssignments({ page: 2, pageSize: 10 });
  assert.equal(query.options.offset, 10);
  assert.equal(query.options.limit, 10);
  assert.equal(query.options.idField, 'asignacion_id');
  assert.equal(result.total, 21);
  assert.equal(result.offset, 10);
  assert.equal(result.records[0].asignacion_id, 'ASG_001');
  assert.equal(result.records[0].sede_id, 'SEDE_1');
});

test('el ámbito TOTAL exclusivo omite catálogos de estructura y locales al autorizar Información de personal', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const requests = [];
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow
  });
  vmContext._directorySource_ = sheetName => ({ sourceKey: 'DIRECTORY', sheetName });
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    listRecordsFromSourcesCached: items => {
      requests.push(items);
      return { estructuraOrg: [], locales: [] };
    }
  };

  const result = vmContext._directoryLoadAuthorizationCatalog_({
    moduleAccess: [{
      modulo_id: 'MOD_INFO_PERSONAL',
      scopes: [{ tipo_ambito_id: 'TOTAL', referencia_id: '' }]
    }]
  });

  assert.equal(requests.length, 0, 'TOTAL exclusivo no requiere ninguna lectura de catálogo de autorización.');
  assert.deepEqual(Array.from(result.estructuraOrg), []);
  assert.deepEqual(Array.from(result.locales), []);
});


test('los ámbitos SEDE y ESTRUCTURA_ORG cargan solo estructura orgánica y locales, sin releer Sedes', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  let requested = null;
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow
  });
  vmContext._directorySource_ = sheetName => ({ sourceKey: 'DIRECTORY', sheetName });
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    listRecordsFromSourcesCached: items => {
      requested = items;
      return {
        estructuraOrg: [{ id: 'ORG_1', active: true }],
        locales: [{ id: 'LOCAL_1', active: true }]
      };
    }
  };

  const result = vmContext._directoryLoadAuthorizationCatalog_({
    moduleAccess: [{
      modulo_id: 'MOD_INFO_PERSONAL',
      scopes: [{ tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1' }]
    }]
  });

  assert.deepEqual(
    Array.from(requested, item => item.key),
    ['estructuraOrg', 'locales']
  );
  assert.equal(requested[0].source.sheetName, 'EstructuraOrg');
  assert.equal(requested[1].source.sheetName, 'locales');
  assert.equal(result.estructuraOrg.length, 1);
  assert.equal(result.locales.length, 1);
});


test('el ámbito LOCAL carga únicamente el catálogo de locales', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  let requested = null;
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow
  });
  vmContext._directorySource_ = sheetName => ({ sourceKey: 'DIRECTORY', sheetName });
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    listRecordsFromSourcesCached: items => {
      requested = items;
      return { locales: [{ id: 'LOCAL_1', active: true }] };
    }
  };

  const result = vmContext._directoryLoadAuthorizationCatalog_({
    moduleAccess: [{
      modulo_id: 'MOD_INFO_PERSONAL',
      scopes: [{ tipo_ambito_id: 'LOCAL', referencia_id: 'LOCAL_1' }]
    }]
  });

  assert.equal(requested.length, 1);
  assert.equal(requested[0].key, 'locales');
  assert.equal(result.estructuraOrg.length, 0);
  assert.equal(result.locales.length, 1);
});


test('getDirectoryInitialData devuelve sedes autorizadas sin consultar asignaciones ni cargar catálogos completos', () => {
  const context = assignmentContext();
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'TOTAL', referencia_id: '', incluir_descendientes: false }
  ]);
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext.requirePermission_ = (permissionCode, moduleId) => {
    assert.equal(permissionCode, 'INFORMACION_PERSONAL_VER');
    assert.equal(moduleId, 'MOD_INFO_PERSONAL');
    return authorization.auth;
  };
  vmContext._directoryLoadContext_ = () => {
    throw new Error('El selector inicial no debe cargar el contexto completo de Directorios.');
  };
  vmContext._directoryAuthorizationCacheFingerprint_ = () => 'AUTH_FP_TEST';
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow, spreadsheetId: 'SPREADSHEET_' + sourceKey
  });

  let queryCalls = 0;
  let catalogRequests = null;
  const allSedes = [
    { id: 'SEDE_1', name: 'Lima', active: true },
    { id: 'SEDE_2', name: 'Piura', active: true },
    { id: 'SEDE_3', name: 'Inactiva', active: false }
  ];
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    authorizationHasPermission: () => false,
    listRecordsFromSourcesCached: (requests, ttl) => {
      catalogRequests = { requests, ttl };
      return { sedes: allSedes };
    },
    queryRecords: () => { queryCalls++; throw new Error('No debe consultar asignaciones al ingresar.'); }
  };

  const result = vmContext.getDirectoryInitialData();
  assert.equal(queryCalls, 0);
  assert.equal(catalogRequests.requests.length, 1);
  assert.equal(catalogRequests.requests[0].key, 'sedes');
  assert.equal(result.catalogs.sedes.length, 2);
  assert.equal(catalogRequests.requests[0].key, 'sedes');
  assert.equal(catalogRequests.requests[0].source.sheetName, 'sede');
  assert.deepEqual(result.catalogs.sedes.map(item => item.id), ['SEDE_1', 'SEDE_2']);
  assert.equal(result.records.length, 0);
  assert.equal(result.summary.people, 0);
  assert.equal(result.summary.assignments, 0);
  assert.equal(result.authorizationCacheFingerprint, 'AUTH_FP_TEST');
});

test('la lista de sedes deriva ámbitos SEDE, ESTRUCTURA_ORG y LOCAL sin ampliar permisos', () => {
  const context = assignmentContext();
  context.sedes.push({ id: 'SEDE_2', name: 'Piura', active: true });
  context.estructuraOrg.push({
    id: 'EST_CHILD', name: 'Unidad hija', parent_id: 'EST_1',
    sede_id: 'SEDE_1', tipo_estructura_id: 'TE_1'
  });
  context.locales.push({ id: 'LOC_2', name: 'Local Piura', sede_id: 'SEDE_2' });

  const structureAuth = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'ESTRUCTURA_ORG', referencia_id: 'EST_1', incluir_descendientes: true }
  ]);
  assert.deepEqual(
    Array.from(api.getAuthorizedSedeIds(structureAuth, context.sedes)),
    ['SEDE_1']
  );

  const localAuth = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'LOCAL', referencia_id: 'LOC_2', incluir_descendientes: false }
  ]);
  assert.deepEqual(
    Array.from(api.getAuthorizedSedeIds(localAuth, context.sedes)),
    ['SEDE_2']
  );

  const invalidTotalAuth = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'TOTAL', referencia_id: '', incluir_descendientes: false },
    { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', incluir_descendientes: false }
  ]);
  assert.deepEqual(
    Array.from(api.getAuthorizedSedeIds(invalidTotalAuth, context.sedes)),
    []
  );
});

test('una relación estructura_local no puede vincular una estructura y un local de sedes distintas', () => {
  const context = assignmentContext();
  context.sedes.push({ id: 'SEDE_2', name: 'Piura', active: true });
  context.locales.push({
    id: 'LOC_2', name: 'Local Piura', sede_id: 'SEDE_2',
    tipo_local_id: 'TL_1', active: true
  });
  context.estructuraLocal.push({
    id: 'REL_CROSS_SITE', estructura_id: 'EST_1', local_id: 'LOC_2',
    active: true
  });
  assert.throws(
    () => sandbox._directoryResolveAssignmentLocation_({
      estructura_local_id: 'REL_CROSS_SITE', local_id: ''
    }, context, false),
    /no es coherente.*sede/i
  );
  assert.equal(
    sandbox._directoryBuildRelations_(context, false).some(item => item.id === 'REL_CROSS_SITE'),
    false
  );
});

test('la consulta TOTAL excluye relaciones estructura_local incoherentes entre sedes', () => {
  const context = assignmentContext();
  context.sedes.push({ id: 'SEDE_2', name: 'Piura', active: true });
  context.locales.push({
    id: 'LOC_2', name: 'Local Piura', sede_id: 'SEDE_2',
    tipo_local_id: 'TL_1', active: true
  });
  context.estructuraLocal.push({
    id: 'REL_CROSS_SITE', estructura_id: 'EST_1', local_id: 'LOC_2',
    active: true
  });
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'TOTAL', referencia_id: '', incluir_descendientes: false }
  ]);
  const descriptor = api.buildAssignmentQuery(context, authorization, { active: 'all' });
  const relationCandidates = descriptor.queryOptions.anyOf
    .filter(group => Object.prototype.hasOwnProperty.call(group, 'estructura_local_id'))
    .flatMap(group => group.estructura_local_id);
  const scopeValues = descriptor.queryOptions.authorization.scopeRecordLookups[0].values;
  assert.equal(relationCandidates.includes('REL_CROSS_SITE'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(scopeValues, 'REL_CROSS_SITE'), false);
  assert.equal(relationCandidates.includes('REL_1'), true);
});


test('getDirectoryAuthorizedData agrega todas las sedes solo bajo un ámbito TOTAL exclusivo', () => {
  const context = assignmentContext();
  context.sedes.push({ id: 'SEDE_2', name: 'Piura', active: true });
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'TOTAL', referencia_id: '', incluir_descendientes: false }
  ]);
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext._directoryAuthorizationContext_ = () => authorization;
  vmContext._directoryAuthorizationCacheFingerprint_ = () => 'authorized-fingerprint';
  vmContext._directoryGetSiteDataCacheSources_ = () => ['authorized-sources'];
  let requestedSiteId = null;
  vmContext._directoryBuildSiteData_ = (siteId) => {
    requestedSiteId = siteId;
    return {
      catalogs: { sedes: context.sedes },
      records: [
        { asignacion_id: 'ASG_A', filter_sede_id: 'SEDE_1' },
        { asignacion_id: 'ASG_B', filter_sede_id: 'SEDE_2' }
      ],
      summary: { assignments: 2 },
      diagnostics: { serverMs: 5, stages: {} }
    };
  };
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    getOrBuildCachedValue: (key, sources, builder, ttl) => {
      assert.match(key, /^directory-authorized-snapshot:v3:/);
      assert.deepEqual(Array.from(sources), ['authorized-sources']);
      assert.ok(ttl > 0);
      return { value: builder(), cacheHit: false, cacheStored: true };
    }
  };
  const result = vmContext.getDirectoryAuthorizedData();
  assert.equal(requestedSiteId, '');
  assert.deepEqual(Array.from(result.catalogs.sedes, item => item.id), ['SEDE_1', 'SEDE_2']);
  assert.deepEqual(Array.from(result.records, item => item.filter_sede_id), ['SEDE_1', 'SEDE_2']);
  assert.equal(result.summary.assignments, 2);

  const restrictedAuthorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_A', incluir_descendientes: false }
  ]);
  vmContext._directoryAuthorizationContext_ = () => restrictedAuthorization;
  assert.throws(
    () => vmContext.getDirectoryAuthorizedData(),
    /ámbito TOTAL exclusivo/i
  );
});

test('getDirectorySiteData entrega catálogos exclusivos de la sede elegida incluso con ámbito TOTAL', () => {
  const context = assignmentContext();
  context.sedes.push({ id: 'SEDE_2', name: 'Piura', active: true });
  context.locales.push({
    id: 'LOC_2', name: 'Local Piura', sede_id: 'SEDE_2',
    tipo_local_id: 'TL_1', active: true
  });
  context.estructuraOrg.push({
    id: 'EST_2', name: 'Oficina Piura', parent_id: '',
    sede_id: 'SEDE_2', tipo_estructura_id: 'TE_1', active: true
  });
  context.estructuraLocal.push({
    id: 'REL_2', estructura_id: 'EST_2', local_id: 'LOC_2', active: true
  });
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'TOTAL', referencia_id: '', incluir_descendientes: false }
  ]);
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow
  });
  vmContext._directoryAuthorizationContext_ = () => authorization;
  vmContext._directoryLoadContext_ = () => context;
  vmContext._accessRecordIsAllowed_ = () => true;
  vmContext._directoryEnrichAssignmentRecords_ = records => records.slice();
  vmContext._directoryExecuteAssignmentQuery_ = () => ({
    records: [{
      asignacion_id: 'ASG_001', persona_id: 'PER_001', cargo_id: 'CAR_001',
      estructura_local_id: 'REL_1', local_id: '', active: true, order: 1,
      nombres: 'Ana', apellidos: 'Pérez', cargo_name: 'Analista',
      estructura_id: 'EST_1', estructura_name: 'Oficina',
      sede_id: 'SEDE_1', filter_sede_id: 'SEDE_1',
      filter_local_id: 'LOC_1', local_name: 'Local Lima'
    }],
    total: 1, hasMore: false
  });
  const result = vmContext.getDirectorySiteData('SEDE_1');
  assert.deepEqual(Array.from(result.catalogs.locales, item => item.id), ['LOC_1']);
  assert.deepEqual(Array.from(result.catalogs.estructuraOrg, item => item.id), ['EST_1']);
  assert.deepEqual(Array.from(result.catalogs.estructuraLocal, item => item.id), ['REL_1']);
  assert.deepEqual(Array.from(result.catalogs.sedes, item => item.id), ['SEDE_1']);
});


test('el snapshot agregado vuelve a verificar TOTAL y limita estructuras, locales y relaciones a sedes autorizadas', () => {
  const start = serviceSource.indexOf('function _directoryBuildSiteData_(');
  const end = serviceSource.indexOf('function listDirectoryPeople(', start);
  const implementation = serviceSource.slice(start, end);
  assert.ok(implementation.includes('const allAuthorizedSites = !selectedSedeId'));
  assert.ok(implementation.includes('hasExclusiveTotalScope'));
  assert.ok(implementation.includes('authorizedSedeIds.has(recordSedeId)'));
  assert.ok(implementation.includes('authorizedSedeIds.has(nodeSedeId)'));
  assert.ok(implementation.includes('authorizedSedeIds.has(relationSedeId)'));
  assert.ok(implementation.includes('authorizedSedeIds.has(_directoryKey_(local.sede_id))'));
  assert.ok(implementation.includes('allAuthorizedSites && scopedSedes.length > 1'));
});

test('el enriquecimiento de asignaciones resuelve personas en una sola búsqueda proyectada por lote', () => {
  const context = assignmentContext();
  context.personas = [];
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext._directorySource_ = name => name;
  const lookups = [];
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: (source, filters, options) => {
      lookups.push({ source, filters, options });
      return {
        total: 2,
        records: [
          { persona_id: 'PER_001', nombres: 'Ana', apellidos: 'Pérez', correo_institucional: 'ana@sunarp.gob.pe' },
          { persona_id: 'PER_002', nombres: 'Luis', apellidos: 'Rojas', correo_institucional: 'luis@sunarp.gob.pe' }
        ]
      };
    }
  };
  const assignments = [
    {
      asignacion_id: 'ASG_001', persona_id: 'PER_001', cargo_id: 'CAR_001',
      estructura_local_id: 'REL_1', local_id: 'LOC_1', active: true, order: 1
    },
    {
      asignacion_id: 'ASG_002', persona_id: 'PER_002', cargo_id: 'CAR_001',
      estructura_local_id: '', local_id: 'LOC_1', active: true, order: 2
    }
  ];
  const enriched = vmContext._directoryEnrichAssignmentRecords_(assignments, context);
  assert.equal(lookups.length, 1);
  assert.equal(lookups[0].source, 'personas');
  assert.deepEqual(
    JSON.parse(JSON.stringify(lookups[0].filters)),
    { persona_id: ['PER_001', 'PER_002'] }
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(lookups[0].options.projectionFields)),
    ['persona_id', 'nombres', 'apellidos', 'correo_institucional']
  );
  assert.deepEqual(Array.from(enriched, item => item.nombres), ['Ana', 'Luis']);
  assert.deepEqual(Array.from(enriched, item => item.filter_sede_id), ['SEDE_1', 'SEDE_1']);
});

test('el enriquecimiento usa las personas ya cargadas en el contexto y evita una segunda lectura masiva', () => {
  const context = assignmentContext();
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext._directorySource_ = name => name;
  let peopleQueries = 0;
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: () => {
      peopleQueries++;
      throw new Error('No debe volver a consultar personas: ya están en el contexto agrupado.');
    }
  };
  const assignments = [{
    asignacion_id: 'ASG_001',
    persona_id: 'PER_001',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1',
    local_id: 'LOC_1',
    active: true,
    order: 1
  }];
  const diagnostics = {};
  const enriched = vmContext._directoryEnrichAssignmentRecords_(
    assignments, context, null, diagnostics
  );
  assert.equal(peopleQueries, 0);
  assert.equal(enriched.length, 1);
  assert.equal(enriched[0].nombres, 'Ana');
  assert.equal(diagnostics.peopleSource, 'grouped-context');
  assert.equal(diagnostics.uniquePeople, 1);
});
test('Piura se resuelve por estructura_local_id sin depender de local_id físico', () => {
  const context = {
    personas: [{ persona_id: 'PER_001', nombres: 'Ana', apellidos: 'Pérez' }],
    cargos: [{ id: 'CAR_001', name: 'Registrador' }],
    sedes: [{ id: 'ZR_I', name: 'Zona Registral N.° I', active: true }],
    locales: [{
      id: 'ZR_I_PIURA', name: 'Oficina Registral de Piura - Sede Principal',
      sede_id: 'ZR_I', tipo_local_id: 'SEDE_ZONAL', active: true
    }],
    tiposLocal: [{ id: 'SEDE_ZONAL', name: 'Sede zonal' }],
    tiposEstructura: [{ id: 'OFICINA_REGISTRAL', name: 'Oficina registral' }],
    estructuraOrg: [{
      id: 'ZR_I_OFICINA_PIURA', name: 'Oficina Registral Piura',
      parent_id: '', sede_id: 'ZR_I', tipo_estructura_id: 'OFICINA_REGISTRAL',
      active: true
    }],
    estructuraLocal: [{
      id: 'EL_ZR_I_PIURA', estructura_id: 'ZR_I_OFICINA_PIURA',
      local_id: 'ZR_I_PIURA', active: true, referencia: ''
    }]
  };
  const assignment = {
    asignacion_id: 'ASG_PIURA', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: 'EL_ZR_I_PIURA', local_id: '', active: true, order: 1
  };
  const location = sandbox._directoryResolveAssignmentLocation_(assignment, context, false);
  const enriched = sandbox._directoryEnrichAssignment_(
    assignment, context,
    sandbox._directoryCreateMap_(sandbox._directoryBuildRelations_(context, false)),
    sandbox._directoryCreateMap_(context.personas, 'persona_id'), location
  );
  assert.equal(location.sede_id, 'ZR_I');
  assert.equal(location.local.id, 'ZR_I_PIURA');
  assert.equal(enriched.filter_sede_id, 'ZR_I');
  assert.equal(enriched.filter_local_id, 'ZR_I_PIURA');
});

test('el diagnóstico del Directorio conserva los tiempos internos y la caché de cada página Core', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });

  const firstPage = vmContext._directoryBuildCorePageDiagnostics_({
    offset: 0,
    limit: 1000,
    total: 1852,
    durationMs: 5317,
    candidateCount: 3792,
    authorizedCount: 1852,
    retainedForPage: 1852,
    projectedFieldCount: 8,
    hydratedRowCount: 1000,
    cacheHit: false,
    candidateCacheHit: false,
    authorizedSnapshotCacheHit: false,
    authorizedSnapshotSessionHit: false,
    authorizedSnapshotCacheEligible: true,
    authorizedSnapshotLookupMs: 2,
    candidateCacheLookupMs: 1,
    candidateLoadMs: 210,
    candidateCacheStoreMs: 24,
    candidateEvaluationMs: 1600,
    pageHydrationMs: 90,
    sourceGenerationMs: 2,
    authorizedSnapshotStoreMs: 200
  }, 1, 0, 1000, 1000);

  assert.equal(firstPage.page, 1);
  assert.equal(firstPage.offset, 0);
  assert.equal(firstPage.recordsReturned, 1000);
  assert.equal(firstPage.durationMs, 5317);
  assert.equal(firstPage.stages.candidateLoadMs, 210);
  assert.equal(firstPage.stages.candidateEvaluationMs, 1600);
  assert.equal(firstPage.cache.authorizedSnapshotCacheEligible, true);
  assert.equal(firstPage.cache.authorizedSnapshotSessionHit, false);

  const secondPage = vmContext._directoryBuildCorePageDiagnostics_({
    offset: 1000,
    limit: 1000,
    total: 1852,
    durationMs: 487,
    candidateCount: 3792,
    authorizedCount: 1852,
    retainedForPage: 1852,
    projectedFieldCount: 8,
    hydratedRowCount: 852,
    cacheHit: false,
    candidateCacheHit: true,
    authorizedSnapshotCacheHit: false,
    authorizedSnapshotSessionHit: true,
    authorizedSnapshotCacheEligible: true,
    candidateLoadMs: 0,
    candidateEvaluationMs: 0,
    pageHydrationMs: 35,
    sourceGenerationMs: 1
  }, 2, 1000, 1000, 852);

  assert.equal(secondPage.page, 2);
  assert.equal(secondPage.offset, 1000);
  assert.equal(secondPage.recordsReturned, 852);
  assert.equal(secondPage.durationMs, 487);
  assert.equal(secondPage.stages.candidateLoadMs, 0);
  assert.equal(secondPage.stages.candidateEvaluationMs, 0);
  assert.equal(secondPage.stages.pageHydrationMs, 35);
  assert.equal(secondPage.cache.authorizedSnapshotSessionHit, true);

  const buildStart = serviceSource.indexOf('function _directoryBuildSiteData_(');
  const buildEnd = serviceSource.indexOf('function getDirectoryInitialData(', buildStart);
  const implementation = serviceSource.slice(buildStart, buildEnd);
  assert.match(implementation, /corePageDiagnostics\.push\(_directoryBuildCorePageDiagnostics_/);
  assert.match(implementation, /corePages:\s*corePageDiagnostics/);
});

test('warmDirectoryContextCache exige permiso y precarga contexto sin devolver personas ni asignaciones', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  let requiredPermission = '';
  let receivedOptions = null;
  vmContext._directoryAuthorizationContext_ = permissionCode => {
    requiredPermission = permissionCode;
    return { auth: { personaId: 'PER_001' } };
  };
  vmContext._directoryLoadContext_ = options => {
    receivedOptions = options;
    return {
      personas: [{ persona_id: 'PER_001' }, { persona_id: 'PER_002' }],
      sedes: [{ id: 'SEDE_1' }],
      locales: [{ id: 'LOC_1' }],
      estructuraOrg: [{ id: 'ORG_1' }],
      estructuraLocal: [{ id: 'REL_1' }],
      asignaciones: []
    };
  };
  const result = vmContext.warmDirectoryContextCache();
  assert.equal(requiredPermission, 'INFORMACION_PERSONAL_VER');
  assert.equal(receivedOptions.includePeople, false);
  assert.equal(receivedOptions.includeAssignments, false);
  assert.equal(receivedOptions.includePersonalData, false);
  assert.equal(receivedOptions.includeDocumentTypes, false);
  assert.equal(result.warmed, true);
  assert.equal(result.peopleSourceLoaded, false);
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'personas'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'records'), false);
});
test('la carga de contexto agrupa las fuentes de Directorios telefónicos en una lectura Core', () => {
  assert.match(serviceSource, /const context = requests\.length[\s\S]*?listRecordsFromSourcesCached\(requests/);
  assert.doesNotMatch(serviceSource, /const operationalRequests = requests\.filter/);
  assert.doesNotMatch(serviceSource, /const catalogRequests = requests\.filter/);
  assert.match(serviceSource, /includePeople: true,[\s\S]*?includeDocumentTypes: false/);
  assert.match(serviceSource, /_directoryLoadAuthorizationCatalog_/);
  assert.match(serviceSource, /getIntranetDataSource\('SECURITY', 'EstructuraOrg', 1\)/);
  assert.match(serviceSource, /_directorySource_\(DIRECTORY_SERVICE_CONFIG\.sheets\.locales\)/);
});
test('el caché del sitio depende de identidad, permisos y generaciones de las fuentes', () => {
  assert.match(serviceSource, /DIRECTORY_DATA_CACHE_TTL = 300/);
  assert.match(serviceSource, /DIRECTORY_CATALOG_CACHE_TTL = 300/);
  assert.match(serviceSource, /DIRECTORY_SITE_SNAPSHOT_CACHE_TTL = 600/);
  assert.match(serviceSource, /DIRECTORY_ASSIGNMENT_QUERY_CACHE_TTL = 300/);
  assert.match(serviceSource, /directory-site-snapshot:v7:/);
  assert.match(serviceSource, /_directoryAuthorizationCacheFingerprint_/);
  assert.match(serviceSource, /_directoryGetSiteDataCacheSources_/);
  assert.match(serviceSource, /cacheSeconds: DIRECTORY_ASSIGNMENT_QUERY_CACHE_TTL/);
  assert.match(accessServiceSource, /access-auth-context:v2:[\s\S]*?3600/);
  assert.match(accessServiceSource, /listRecordsFromSourcesCached\(requests, 60\)/);
});

test('la huella de caché de sede cambia por identidad, permiso, ámbitos y relaciones', () => {
  const vmContext = vm.createContext({
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA-256' },
      computeDigest: (_algorithm, value) => Array.from(
        crypto.createHash('sha256').update(String(value)).digest()
      ),
      base64EncodeWebSafe: bytes => Buffer.from(bytes)
        .toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
    }
  });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const base = {
    auth: {
      personaId: 'PER_001',
      moduleAccess: [{
        modulo_id: 'MOD_INFO_PERSONAL',
        permissionCodes: ['INFORMACION_PERSONAL_VER'],
        scopes: [{ tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', incluir_descendientes: false }]
      }]
    },
    moduleId: 'MOD_INFO_PERSONAL',
    permissionCode: 'INFORMACION_PERSONAL_VER',
    structures: [{ id: 'EST_1', parent_id: '', sede_id: 'SEDE_1' }],
    locals: [{ id: 'LOC_1', sede_id: 'SEDE_1' }]
  };
  const fingerprint = vmContext._directoryAuthorizationCacheFingerprint_(base);
  assert.equal(fingerprint.length, 43);
  assert.equal(vmContext._directoryAuthorizationCacheFingerprint_(base), fingerprint);

  const otherIdentity = JSON.parse(JSON.stringify(base));
  otherIdentity.auth.personaId = 'PER_002';
  assert.notEqual(vmContext._directoryAuthorizationCacheFingerprint_(otherIdentity), fingerprint);

  const otherScope = JSON.parse(JSON.stringify(base));
  otherScope.auth.moduleAccess[0].scopes[0].referencia_id = 'SEDE_2';
  assert.notEqual(vmContext._directoryAuthorizationCacheFingerprint_(otherScope), fingerprint);

  const otherPermission = JSON.parse(JSON.stringify(base));
  otherPermission.auth.moduleAccess[0].permissionCodes.push('INFORMACION_PERSONAL_EDITAR');
  assert.notEqual(vmContext._directoryAuthorizationCacheFingerprint_(otherPermission), fingerprint);
});

test('getDirectorySiteData carga todas las asignaciones de una sola sede con paginación interna de Core', () => {
  const context = assignmentContext();
  context.sedes.push({ id: 'SEDE_2', name: 'Piura', active: true });
  const authorization = createDirectoryQueryAuthorization(context, [
    { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', incluir_descendientes: false }
  ]);
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext.getIntranetDataSource = (sourceKey, sheetName, headerRow) => ({
    sourceKey, sheetName, headerRow
  });
  vmContext._directoryAuthorizationContext_ = () => authorization;
  vmContext._directoryLoadContext_ = options => {
    assert.equal(options.includeAssignments, false);
    assert.equal(options.includePeople, true);
    assert.equal(options.includePersonalData, false);
    assert.equal(options.includeDocumentTypes, false);
    assert.equal(options.validateSnapshot, false);
    return context;
  };
  vmContext._accessRecordIsAllowed_ = () => true;

  const records = [
    {
      asignacion_id: 'ASG_001', persona_id: 'PER_001', cargo_id: 'CAR_001',
      estructura_local_id: 'REL_1', local_id: '', active: true, order: 1,
      nombres: 'Ana', apellidos: 'Pérez', cargo_name: 'Analista',
      estructura_id: 'EST_1', estructura_name: 'Oficina',
      sede_id: 'SEDE_1', filter_sede_id: 'SEDE_1',
      filter_local_id: 'LOC_1', local_name: 'Local Lima'
    },
    {
      asignacion_id: 'ASG_002', persona_id: 'PER_001', cargo_id: 'CAR_001',
      estructura_local_id: '', local_id: 'LOC_1', active: false, order: 2,
      nombres: 'Ana', apellidos: 'Pérez', cargo_name: 'Analista',
      estructura_id: '', estructura_name: '',
      sede_id: 'SEDE_1', filter_sede_id: 'SEDE_1',
      filter_local_id: 'LOC_1', local_name: 'Local Lima'
    }
  ];
  let enrichmentCalls = 0;
  vmContext._directoryEnrichAssignmentRecords_ = received => {
    enrichmentCalls++;
    assert.equal(received.length, 2);
    return received.slice();
  };
  const queryCalls = [];
  vmContext._directoryExecuteAssignmentQuery_ = (
    receivedContext, receivedAuthorization, options, idField, offset, limit, enrich
  ) => {
    queryCalls.push({ options, idField, offset, limit, enrich });
    return {
      records: offset === 0 ? [records[0]] : [records[1]],
      total: 2,
      hasMore: offset === 0
    };
  };

  const result = vmContext.getDirectorySiteData('SEDE_1');
  assert.equal(queryCalls.length, 2);
  assert.equal(queryCalls[0].options.sedeId, 'SEDE_1');
  assert.equal(queryCalls[1].options.sedeId, 'SEDE_1');
  assert.equal(queryCalls[0].offset, 0);
  assert.equal(queryCalls[1].offset, 1);
  assert.equal(queryCalls[0].limit, 1000);
  assert.equal(queryCalls[0].idField, 'asignacion_id');
  assert.equal(queryCalls[0].enrich, false);
  assert.equal(queryCalls[1].enrich, false);
  assert.equal(enrichmentCalls, 1);
  assert.equal(result.records.length, 2);
  assert.equal(result.summary.assignments, 2);
  assert.equal(result.catalogs.sedes.length, 1);
  assert.equal(result.catalogs.sedes[0].id, 'SEDE_1');
  assert.deepEqual(Array.from(result.catalogs.filterContract.selectable.localIds), ['LOC_1']);

  assert.throws(
    () => vmContext.getDirectorySiteData('SEDE_2'),
    /No tienes permiso para consultar la sede seleccionada/i
  );
  assert.equal(queryCalls.length, 2, 'La sede no autorizada se rechaza antes de consultar asignaciones.');
});

test('getDirectoryPersonViewById autoriza la ficha exclusivamente con INFORMACION_PERSONAL_VER', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  let requestedPermission = '';
  vmContext._directoryAuthorizationContext_ = permissionCode => {
    requestedPermission = permissionCode;
    return { auth: { personaId: 'USR_001' }, permissionCode };
  };
  vmContext._directoryAuthorizationCacheFingerprint_ = () => 'AUTH_SCOPE_FP';
  vmContext._directoryGetSiteDataCacheSources_ = () => [];
  vmContext._directoryResolveDocumentTypesSource_ = () => 'documentTypes';
  vmContext._directorySource_ = name => name;
  vmContext._directoryBuildPersonDetail_ = (id, authorization) => ({
    persona_id: id,
    assignments: [{ asignacion_id: 'ASG_001' }],
    permission: authorization.permissionCode
  });
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    getOrBuildCachedValue: (_key, _sources, builder) => ({
      value: builder(), cacheHit: false, cacheStored: false
    })
  };
  const detail = vmContext.getDirectoryPersonViewById('PER_001');
  assert.equal(requestedPermission, 'INFORMACION_PERSONAL_VER');
  assert.equal(detail.persona_id, 'PER_001');
  assert.equal(detail.permission, 'INFORMACION_PERSONAL_VER');
  assert.equal(detail.assignments.length, 1);
});

test('Ver reutiliza las asignaciones de la instantánea autorizada y consulta solo datos personales', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  let siteRequested = '';
  let lookupCalls = 0;
  vmContext.getDirectorySiteData = siteId => {
    siteRequested = siteId;
    return {
      records: [
        { asignacion_id: 'ASG_001', persona_id: 'PER_001', active: true, order: 1 },
        { asignacion_id: 'ASG_002', persona_id: 'PER_001', active: false, order: 2 },
        { asignacion_id: 'ASG_003', persona_id: 'PER_002', active: true, order: 1 }
      ],
      catalogs: {
        tiposDocumento: [{ id: 'DNI', name: 'DNI' }]
      },
      diagnostics: { cache: { siteSnapshotCacheHit: true } }
    };
  };
  vmContext._directorySource_ = name => name;
  vmContext._directoryResolveDocumentTypesSource_ = () => 'tipo_documento_identidad';
  vmContext._directoryGetPublicImageBaseUrl_ = () => 'https://intranet.example/intranet/';
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    listRecordsFromSourcesCached: requests => {
      assert.equal(requests[0].key, 'documentTypes');
      return { documentTypes: [{ id: 'DNI', name: 'Documento nacional de identidad' }] };
    },
    findRecordsByFields: (source, filters) => {
      lookupCalls++;
      assert.equal(source, 'servidores datos personales');
      assert.deepEqual(JSON.parse(JSON.stringify(filters)), { servidor_id: 'PER_001' });
      return {
        records: [{
          servidor_id: 'PER_001',
          tipo_documento: 'DNI',
          numero_documento: '12345678',
          fecha_nacimiento: '',
          fecha_inicio_servicios: '',
          fecha_cese: '',
          image_id: 'imagenes/foto.jpg'
        }],
        total: 1
      };
    }
  };

  const result = vmContext.getDirectoryPersonPersonalDataBySite('PER_001', 'SEDE_1');
  assert.equal(siteRequested, 'SEDE_1');
  assert.equal(lookupCalls, 1);
  assert.equal(result.personalData.tipo_documento_name, 'Documento nacional de identidad');
  assert.equal(result.personalData.tipo_documento_id, 'DNI');
  assert.equal(result.personalData.numero_documento, '12345678');
  assert.equal(result.photoBaseUrl, 'https://intranet.example/intranet/');
  assert.equal(result.diagnostics.assignmentsReusedFromSnapshot, 2);
  assert.equal(result.diagnostics.siteSnapshotCacheHit, true);

  const functionStart = serviceSource.indexOf('function getDirectoryPersonPersonalDataBySite(');
  const functionEnd = serviceSource.indexOf('function getDirectoryAssignmentsByPersonId(', functionStart);
  const implementation = serviceSource.slice(functionStart, functionEnd);
  assert.doesNotMatch(implementation, /_directoryExecuteAssignmentQuery_/);
  assert.doesNotMatch(implementation, /_directoryBuildPersonDetail_/);

  vmContext.getDirectorySiteData = () => ({ records: [], catalogs: { tiposDocumento: [] } });
  assert.equal(vmContext.getDirectoryPersonPersonalDataBySite('PER_999', 'SEDE_1'), null);
  assert.equal(lookupCalls, 1, 'Sin una asignación visible no se consulta información personal.');
});

test('getDirectoryPersonById revalida permisos y reutiliza el detalle por usuario, ámbito y generación de fuentes', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const assignment = {
    asignacion_id: 'ASG_007', persona_id: 'PER_007', cargo_id: 'CAR_001',
    active: true, order: 1
  };
  const person = {
    persona_id: 'PER_007', nombres: 'Ana', apellidos: 'Pérez',
    correo_institucional: 'ana@sunarp.gob.pe'
  };
  const personalData = {
    servidor_id: 'PER_007', tipo_documento: 'DNI', numero_documento: '12345678'
  };
  let authorizationCalls = 0, queryCalls = 0, detailBuilds = 0;
  let queryOptions = null, cacheKey = '', cacheSources = [], cacheTtl = 0;
  const memoryCache = new Map();

  vmContext._directoryAuthorizationContext_ = permissionCode => {
    authorizationCalls++;
    assert.equal(permissionCode, 'INFORMACION_PERSONAL_EDITAR');
    return {
      auth: { personaId: 'PER_117', moduleAccess: [] },
      moduleId: 'MOD_INFO_PERSONAL',
      permissionCode
    };
  };
  vmContext._directoryAuthorizationCacheFingerprint_ = () => 'AUTH_SCOPE_FP';
  vmContext._directoryGetSiteDataCacheSources_ = () => [
    'personas', 'asignaciones', 'sede', 'locales', 'estructura_org'
  ];
  vmContext._directoryLoadContext_ = options => {
    assert.equal(options.includeAssignments, false);
    assert.equal(options.includePeople, false);
    assert.equal(options.includePersonalData, false);
    assert.equal(options.includeDocumentTypes, true);
    return { personas: [], asignaciones: [], documentTypes: [], condicionCargo: [],
      estructuraLocal: [], estructuraOrg: [], locales: [], cargos: [], sedes: [] };
  };
  vmContext._directoryFindPersonById_ = id => { assert.equal(id, 'PER_007'); return person; };
  vmContext._directoryResolveDocumentTypesSource_ = () => 'documentTypes';
  vmContext._directoryBuildRelations_ = () => [];
  vmContext._directoryResolveAssignmentLocation_ = () => ({ relation: null, local: null, estructura_id: '', sede_id: '' });
  vmContext._directoryEnrichAssignment_ = item => Object.assign({}, item, { cargo_name: 'Analista' });
  vmContext._directoryExecuteAssignmentQuery_ = (_context, _authorization, options) => {
    queryCalls++;
    queryOptions = options;
    return { records: [assignment], total: 1 };
  };
  vmContext._directorySource_ = name => name;
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    getOrBuildCachedValue: (key, sources, builder, ttl) => {
      cacheKey = key;
      cacheSources = sources;
      cacheTtl = ttl;
      if (memoryCache.has(key)) {
        return { value: memoryCache.get(key), cacheHit: true, cacheStored: false };
      }
      const value = builder();
      detailBuilds++;
      memoryCache.set(key, value);
      return { value, cacheHit: false, cacheStored: true };
    },
    findRecordsByFields: (source, filters) => {
      assert.equal(source, 'servidores datos personales');
      assert.equal(JSON.stringify(filters), JSON.stringify({ servidor_id: 'PER_007' }));
      return { records: [personalData], total: 1 };
    }
  };

  const first = vmContext.getDirectoryPersonById('PER_007');
  const second = vmContext.getDirectoryPersonById('PER_007');
  assert.equal(queryOptions.personaId, 'PER_007');
  assert.equal(queryOptions.active, 'all');
  assert.equal(first.persona_id, 'PER_007');
  assert.equal(first.assignments.length, 1);
  assert.equal(first.assignments[0].cargo_name, 'Analista');
  assert.equal(first.personalData.servidor_id, 'PER_007');
  assert.equal(second.personalData.numero_documento, '12345678');
  assert.equal(first.diagnostics.cache.hit, false);
  assert.equal(second.diagnostics.cache.hit, true);
  assert.ok(first.diagnostics.serverMs >= 0);
  assert.ok(first.diagnostics.stages.contextMs >= 0);
  assert.ok(first.diagnostics.stages.assignmentQueryMs >= 0);
  assert.equal(authorizationCalls, 2, 'La autorización debe comprobarse en cada apertura.');
  assert.equal(detailBuilds, 1, 'El detalle debe construirse una sola vez mientras la generación siga vigente.');
  assert.equal(queryCalls, 1, 'La consulta de asignaciones no debe repetirse en un acierto de caché.');
  assert.equal(cacheTtl, 120);
  assert.ok(cacheKey.includes('PER_117'));
  assert.ok(cacheKey.includes('AUTH_SCOPE_FP'));
  assert.ok(cacheKey.endsWith(':PER_007'));
  assert.ok(cacheSources.includes('servidores datos personales'));
});
test('las consultas puntuales de asignaciones comprueban permiso y ámbito en Core', () => {
  const start = serviceSource.indexOf('function _directoryBuildAssignmentQuery_(');
  const end = serviceSource.indexOf('function _directoryExecuteAssignmentQuery_(', start);
  const builder = serviceSource.slice(start, end);
  assert.match(builder, /if \(options\.asignacionId\) baseFilters\.asignacion_id/);
  assert.match(builder, /permissionCode: authorization\.permissionCode/);

  for (const name of ['getDirectoryAssignmentById', 'setDirectoryAssignmentActive', 'deleteDirectoryAssignment']) {
    const begin = serviceSource.indexOf('function ' + name + '(');
    const next = serviceSource.indexOf('\nfunction ', begin + 10);
    const implementation = serviceSource.slice(begin, next);
    assert.match(implementation, /includeAssignments:\s*false/);
    assert.match(implementation, /_directoryFindAuthorizedAssignmentById_\(/);
  }
  assert.match(serviceSource, /function _directoryFindAuthorizedAssignmentById_\([\s\S]*?\{ asignacionId: id, active: 'all' \}/);
});


test('deleteDirectoryPerson elimina persona, ficha y asignaciones cuando no hay acciones operativas', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const person = { persona_id: 'PER_009', nombres: 'Ana', apellidos: 'Pérez' };
  const linkedAssignment = {
    asignacion_id: 'ASG_009', persona_id: 'PER_009',
    estructura_local_id: 'REL_1', local_id: '', active: true
  };
  let assignmentsChecked = null;
  let auditEvent = null;
  const deleted = [];

  vmContext._directoryAuthorizationContext_ = () => ({ auth: {}, structures: [], locals: [] });
  vmContext._directoryLoadContext_ = options => {
    assert.equal(options.includeAssignments, false);
    return { asignaciones: [], estructuraLocal: [], estructuraOrg: [], locales: [] };
  };
  vmContext._directoryFindPersonById_ = () => person;
  vmContext._directoryAssertPersonMutationScope_ = (_authorization, _person, assignments) => {
    assignmentsChecked = assignments;
  };
  vmContext._directorySource_ = name => name;
  vmContext._accessSecuritySource_ = name => name;
  vmContext.ACCESS_MANAGEMENT_CONFIG = { sheets: { audit: 'Auditoria' } };
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: (source, filters) => {
      if (source === 'asignaciones') {
        assert.deepEqual(JSON.parse(JSON.stringify(filters)), { persona_id: 'PER_009' });
        return { records: [linkedAssignment], total: 1 };
      }
      assert.equal(source, 'servidores datos personales');
      return { records: [], total: 0 };
    },
    searchRecordsByFields: () => ({ records: [], total: 0 }),
    deleteRecord: (source, key, id) => { deleted.push({ source, key, id }); return { success: true }; }
  };
  vmContext._accessRunAudited_ = (_auth, event, callback) => {
    auditEvent = event;
    return callback().value;
  };

  const result = vmContext.deleteDirectoryPerson('PER_009');
  assert.equal(result.success, true);
  assert.equal(assignmentsChecked.length, 1);
  assert.equal(assignmentsChecked[0].asignacion_id, 'ASG_009');
  assert.deepEqual(deleted, [
    { source: 'asignaciones', key: 'asignacion_id', id: 'ASG_009' },
    { source: 'personas', key: 'persona_id', id: 'PER_009' }
  ]);
  assert.equal(auditEvent.tipo_entidad, 'SERVIDOR');
  assert.equal(auditEvent.registro_id, 'PER_009');
});

test('deleteDirectoryPerson bloquea la eliminación si hay acciones externas registradas', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const person = { persona_id: 'PER_009', nombres: 'Ana', apellidos: 'Pérez' };
  let deleted = false;
  vmContext._directoryAuthorizationContext_ = () => ({ auth: {}, structures: [], locals: [] });
  vmContext._directoryLoadContext_ = () => ({ asignaciones: [], estructuraLocal: [], estructuraOrg: [], locales: [] });
  vmContext._directoryFindPersonById_ = () => person;
  vmContext._directoryAssertPersonMutationScope_ = () => true;
  vmContext._directorySource_ = name => name;
  vmContext._accessSecuritySource_ = name => name;
  vmContext.ACCESS_MANAGEMENT_CONFIG = { sheets: { audit: 'Auditoria' } };
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: source => {
      assert.ok(source === 'asignaciones' || source === 'servidores datos personales');
      return { records: [], total: 0 };
    },
    searchRecordsByFields: (_source, id) => ({
      records: id === 'PER_009' ? [{
        registro_id: 'PER_009', modulo: 'OTRO_MODULO',
        accion: 'REGISTRAR_ACTUACION', resultado: 'OK'
      }] : []
    }),
    deleteRecord: () => { deleted = true; }
  };
  assert.throws(() => vmContext.deleteDirectoryPerson('PER_009'), /acciones registradas en el entorno/);
  assert.equal(deleted, false);
});

test('la validación de contexto parcial conserva las relaciones sin exigir cargar todas las personas', () => {
  const context = assignmentContext();
  context.personas = [];
  context.datosPersonales = [];
  context.asignaciones = [{
    asignacion_id: 'ASG_001',
    persona_id: 'PER_001',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1',
    local_id: ''
  }];
  assert.doesNotThrow(() =>
    api.validateSnapshot(context, {
      includePeople: false,
      includePersonalData: false
    })
  );
});

test('acepta una asignación vinculada únicamente a estructura_local_id y no completa local_id', () => {
  const context = assignmentContext();
  const assignment = { estructura_local_id: 'REL_1', local_id: '' };
  const resolved = api.resolveAssignmentLocation(assignment, context, true);
  assert.equal(resolved.estructura_id, 'EST_1');
  assert.equal(resolved.sede_id, 'SEDE_1');
  assert.equal(resolved.local.name, 'Local Lima');
  assert.equal(assignment.local_id, '');
});

test('acepta una asignación vinculada únicamente a local_id', () => {
  const context = assignmentContext();
  const resolved = api.resolveAssignmentLocation(
    { estructura_local_id: '', local_id: 'LOC_1' }, context, true
  );
  assert.equal(resolved.estructura_id, '');
  assert.equal(resolved.sede_id, 'SEDE_1');
  assert.equal(resolved.local.name, 'Local Lima');
});

test('acepta ambos identificadores cuando corresponden a la misma relación', () => {
  const context = assignmentContext();
  const resolved = api.resolveAssignmentLocation(
    { estructura_local_id: 'REL_1', local_id: 'LOC_1' }, context, true
  );
  assert.equal(resolved.estructura_id, 'EST_1');
  assert.equal(resolved.sede_id, 'SEDE_1');
});

test('rechaza ambos identificadores vacíos', () => {
  assert.throws(() => api.resolveAssignmentLocation(
    { estructura_local_id: '', local_id: '' }, assignmentContext(), true
  ), /debe estar vinculada/i);
});

test('rechaza local y relación incoherentes', () => {
  const context = assignmentContext();
  context.locales.push({ id: 'LOC_2', name: 'Otro local', sede_id: 'SEDE_1' });
  assert.throws(() => api.resolveAssignmentLocation(
    { estructura_local_id: 'REL_1', local_id: 'LOC_2' }, context, true
  ), /no corresponde/i);
});

test('rechaza referencias de relación o local inexistentes', () => {
  const context = assignmentContext();
  assert.throws(() => api.resolveAssignmentLocation(
    { estructura_local_id: 'REL_X', local_id: '' }, context, true
  ), /relación estructura_local no existe/i);
  assert.throws(() => api.resolveAssignmentLocation(
    { estructura_local_id: '', local_id: 'LOC_X' }, context, true
  ), /local no existe/i);
});

test('la validación integral del snapshot admite los tres tipos de adscripción', () => {
  const context = assignmentContext();
  context.asignaciones = [
    { asignacion_id: 'ASG_001', persona_id: 'PER_001', cargo_id: 'CAR_001', estructura_local_id: 'REL_1', local_id: '' },
    { asignacion_id: 'ASG_002', persona_id: 'PER_001', cargo_id: 'CAR_001', estructura_local_id: '', local_id: 'LOC_1' },
    { asignacion_id: 'ASG_003', persona_id: 'PER_001', cargo_id: 'CAR_001', estructura_local_id: 'REL_1', local_id: 'LOC_1' }
  ];
  assert.doesNotThrow(() => api.validateSnapshot(context));
});

test('el esquema no exige individualmente estructura_local_id ni local_id', () => {
  const schema = api.assignmentSchema();
  assert.equal(schema.estructura_local_id.required, undefined);
  assert.equal(schema.local_id.required, undefined);
});


test('el enriquecimiento conserva la modalidad local-only y expone su sede y local', () => {
  const context = assignmentContext();
  const assignment = {
    asignacion_id: 'ASG_010', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: '', local_id: 'LOC_1', active: true, order: 1
  };
  const enriched = api.enrichAssignment(
    assignment, context, new Map(), new Map([['PER_001', context.personas[0]]])
  );
  assert.equal(enriched.estructura_id, '');
  assert.equal(enriched.sede_id, 'SEDE_1');
  assert.equal(enriched.local_name, 'Local Lima');
  assert.equal(enriched.display_location, 'Local Lima');
  assert.equal(enriched.local_id, 'LOC_1');
  assert.equal(enriched.filter_local_id, 'LOC_1');
  assert.equal(enriched.filter_sede_id, 'SEDE_1');
});

test('el enriquecimiento de una adscripción por relación expone el local canónico aunque local_id esté vacío', () => {
  const context = assignmentContext();
  const assignment = {
    asignacion_id: 'ASG_011', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1', local_id: '', active: true, order: 1
  };
  const relation = {
    id: 'REL_1', estructura_id: 'EST_1', local_id: 'LOC_1',
    estructura_name: 'Oficina', estructura_path: 'Oficina',
    sede_id: 'SEDE_1', local_name: 'Local Lima',
    display_name: 'Oficina — Local Lima'
  };
  const enriched = api.enrichAssignment(
    assignment, context, new Map([['REL_1', relation]]),
    new Map([['PER_001', context.personas[0]]])
  );
  assert.equal(enriched.local_id, '');
  assert.equal(enriched.filter_local_id, 'LOC_1');
  assert.equal(enriched.filter_sede_id, 'SEDE_1');
});

test('los órdenes de una estructura se comparten entre relaciones del mismo local y se aíslan de local-only', () => {
  const context = assignmentContext();
  context.estructuraLocal.push({ id: 'REL_2', estructura_id: 'EST_1', local_id: 'LOC_1' });
  const records = [
    { asignacion_id: 'ASG_1', estructura_local_id: 'REL_1', local_id: '', order: 2 },
    { asignacion_id: 'ASG_2', estructura_local_id: 'REL_2', local_id: 'LOC_1', order: 7 },
    { asignacion_id: 'ASG_3', estructura_local_id: '', local_id: 'LOC_1', order: 20 }
  ];
  const structured = api.resolveAssignmentLocation(
    { estructura_local_id: 'REL_1', local_id: '' }, context, true
  );
  const localOnly = api.resolveAssignmentLocation(
    { estructura_local_id: '', local_id: 'LOC_1' }, context, true
  );
  assert.equal(api.getNextOrder(records, structured, context), 8);
  assert.equal(api.getNextOrder(records, localOnly, context), 21);
});


test('las asignaciones local-only aparecen en la vista autorizada', () => {
  const context = assignmentContext();
  context.asignaciones = [{
    asignacion_id: 'ASG_020', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: '', local_id: 'LOC_1', active: true, order: 1
  }];
  sandbox._accessRecordIsAllowed_ = () => true;
  const view = api.buildView(context, { auth: {}, structures: [] });
  assert.equal(view.assignments.length, 1);
  assert.equal(view.assignments[0].local_name, 'Local Lima');
  assert.equal(view.assignments[0].estructura_id, '');
});

test('el Directorio autoriza cada asignación antes de construir su registro enriquecido', () => {
  const context = assignmentContext();
  context.locales.push({ id: 'LOC_2', name: 'Local alterno', sede_id: 'SEDE_1' });
  context.estructuraOrg.push({ id: 'EST_2', name: 'Otra oficina', parent_id: '', sede_id: 'SEDE_1' });
  context.estructuraLocal.push({ id: 'REL_2', estructura_id: 'EST_2', local_id: 'LOC_2' });
  context.asignaciones = [
    { asignacion_id: 'ASG_001', persona_id: 'PER_001', cargo_id: 'CAR_001', estructura_local_id: 'REL_1', local_id: '', active: true, order: 1 },
    { asignacion_id: 'ASG_002', persona_id: 'PER_001', cargo_id: 'CAR_001', estructura_local_id: 'REL_2', local_id: '', active: true, order: 2 }
  ];
  let enrichments = 0;
  sandbox._directoryEnrichAssignment_ = (...args) => {
    enrichments++;
    return api.enrichAssignment(...args);
  };
  sandbox._accessRecordIsAllowed_ = (auth, moduleId, record) =>
    !record.estructura_id || record.estructura_id === 'EST_1';

  const view = api.buildView(context, { auth: {}, structures: [] });
  assert.equal(view.assignments.length, 1);
  assert.equal(view.assignments[0].asignacion_id, 'ASG_001');
  assert.equal(enrichments, 1);
});

test('el cambio de estado funciona para una asignación vinculada directamente a un local', () => {
  const context = assignmentContext();
  context.asignaciones = [{
    asignacion_id: 'ASG_021', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: '', local_id: 'LOC_1', active: true, order: 1
  }];
  let statusCall;
  sandbox._directoryAuthorizationContext_ = () => ({
    auth: {}, moduleId: 'MOD_INFO_PERSONAL',
    permissionCode: 'INFORMACION_PERSONAL_CAMBIAR_ESTADO', structures: [], locals: []
  });
  sandbox._directoryLoadContext_ = () => context;
  sandbox._directorySource_ = name => name;
  sandbox._directoryInvalidateCache_ = () => {};
  sandbox._accessRecordIsAllowed_ = () => true;
  sandbox._accessRunAudited_ = (auth, event, callback) => callback().value;
  sandbox._directoryFindAuthorizedAssignmentById_ = (_context, _authorization, id) =>
    context.asignaciones.find(item => item.asignacion_id === id) || null;
  sandbox.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: () => ({ records: context.personas, total: context.personas.length }),
    setRecordStatus: (...args) => { statusCall = args; return { success: true }; }
  };
  const result = sandbox.setDirectoryAssignmentActive('ASG_021', false);
  assert.deepEqual(statusCall.slice(1), ['asignacion_id', 'ASG_021', 'active', false]);
  assert.equal(result.assignment.active, false);
});

test('la eliminación funciona para una asignación vinculada directamente a un local', () => {
  const context = assignmentContext();
  context.asignaciones = [{
    asignacion_id: 'ASG_022', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: '', local_id: 'LOC_1', active: true, order: 1
  }];
  let deleteCall;
  sandbox._directoryAuthorizationContext_ = () => ({
    auth: {}, moduleId: 'MOD_INFO_PERSONAL',
    permissionCode: 'INFORMACION_PERSONAL_ELIMINAR', structures: [], locals: []
  });
  sandbox._directoryLoadContext_ = () => context;
  sandbox._directorySource_ = name => name;
  sandbox._directoryInvalidateCache_ = () => {};
  sandbox._accessRecordIsAllowed_ = () => true;
  sandbox._accessRunAudited_ = (auth, event, callback) => callback().value;
  sandbox._directoryFindAuthorizedAssignmentById_ = (_context, _authorization, id) =>
    context.asignaciones.find(item => item.asignacion_id === id) || null;
  sandbox.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: () => ({ records: context.personas, total: context.personas.length }),
    deleteRecord: (...args) => { deleteCall = args; return { success: true }; }
  };
  const result = sandbox.deleteDirectoryAssignment('ASG_022');
  assert.deepEqual(deleteCall.slice(1), ['asignacion_id', 'ASG_022']);
  assert.equal(result.asignacion_id, 'ASG_022');
});


function createAssignmentWriteSandbox(context) {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const writes = [];
  vmContext._directoryAuthorizationContext_ = () => ({ auth: {}, structures: [] });
  vmContext._directoryLoadContext_ = () => context;
  vmContext._directoryFindAuthorizedAssignmentById_ = (_context, _authorization, id) =>
    (context.asignaciones || []).find(item => String(item.asignacion_id) === String(id)) || null;
  vmContext._directoryGetNextOrderForLocation_ = (_context, _authorization, targetLocation) =>
    api.getNextOrder(context.asignaciones || [], targetLocation, context);
  vmContext._directorySource_ = name => name;
  vmContext._directoryInvalidateCache_ = () => {};
  vmContext._accessRecordIsAllowed_ = () => true;
  vmContext._accessRunAudited_ = (auth, event, callback) => callback().value;
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    findRecordsByFields: () => ({
      records: (context.personas || []).slice(),
      total: (context.personas || []).length
    }),
    assertValidRecord: () => true,
    insertRecord: (source, record) => {
      writes.push({ operation: 'insert', source, record: Object.assign({}, record) });
      return { success: true, record };
    },
    updateRecord: (source, field, id, patch) => {
      writes.push({ operation: 'update', source, field, id, patch: Object.assign({}, patch) });
      return { success: true, record: Object.assign({}, patch, { [field]: id }) };
    }
  };
  return { context: vmContext, writes };
}



test('_directoryGetNextOrderForLocation_ consulta todas las ubicaciones físicas de la unidad mediante Core', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  vmContext._directoryAssertPersonnelOrderScope_ = () => true;
  const context = assignmentContext();
  context.locales.push(
    { id: 'LOC_2', name: 'Otro local', sede_id: 'SEDE_1', tipo_local_id: 'TL_1' },
    { id: 'LOC_OTHER', name: 'Local de otra sede', sede_id: 'SEDE_2', tipo_local_id: 'TL_1' }
  );
  context.estructuraLocal.push(
    { id: 'REL_2', estructura_id: 'EST_1', local_id: 'LOC_1' },
    { id: 'REL_3', estructura_id: 'EST_2', local_id: 'LOC_1' },
    { id: 'REL_4', estructura_id: 'EST_1', local_id: 'LOC_2' },
    { id: 'REL_CROSS_SITE', estructura_id: 'EST_1', local_id: 'LOC_OTHER' }
  );
  context.estructuraOrg.push({
    id: 'EST_2', name: 'Otra oficina', parent_id: '', sede_id: 'SEDE_1', tipo_estructura_id: 'TE_1'
  });
  const candidates = [
    { asignacion_id: 'ASG_1', estructura_local_id: 'REL_1', local_id: '', order: 4 },
    { asignacion_id: 'ASG_2', estructura_local_id: 'REL_2', local_id: 'LOC_1', order: 8 },
    { asignacion_id: 'ASG_3', estructura_local_id: '', local_id: 'LOC_1', order: 12 },
    { asignacion_id: 'ASG_4', estructura_local_id: 'REL_3', local_id: '', order: 70 },
    { asignacion_id: 'ASG_5', estructura_local_id: 'REL_4', local_id: 'LOC_2', order: 9 },
    { asignacion_id: 'ASG_BAD', estructura_local_id: 'REL_CROSS_SITE', local_id: '', order: 900 }
  ];
  const calls = [];
  vmContext._directoryExecuteAssignmentQuery_ = (...args) => {
    calls.push(args);
    const options = args[2];
    const records = options.estructuraLocalId
      ? candidates.filter(item => item.estructura_local_id === options.estructuraLocalId)
      : candidates.filter(item => item.local_id === options.localId);
    return { records, total: records.length };
  };
  const structuredTarget = vmContext._directoryResolveAssignmentLocation_(
    { estructura_local_id: 'REL_2', local_id: 'LOC_1' }, context, true
  );
  const localOnlyTarget = vmContext._directoryResolveAssignmentLocation_(
    { estructura_local_id: '', local_id: 'LOC_1' }, context, true
  );

  const relationOrder = vmContext._directoryGetNextOrderForLocation_(
    context, { permissionCode: 'INFORMACION_PERSONAL_CREAR' }, structuredTarget
  );
  const localOrder = vmContext._directoryGetNextOrderForLocation_(
    context, { permissionCode: 'INFORMACION_PERSONAL_CREAR' }, localOnlyTarget
  );

  assert.equal(relationOrder, 10, 'La unidad comparte secuencia entre LOC_1 y LOC_2.');
  assert.equal(localOrder, 13, 'La adscripción local-only conserva su secuencia independiente.');
  assert.deepEqual(JSON.parse(JSON.stringify(calls.map(item => item[2]))), [
    { active: 'all', estructuraLocalId: 'REL_1' },
    { active: 'all', estructuraLocalId: 'REL_2' },
    { active: 'all', estructuraLocalId: 'REL_4' },
    { active: 'all', localId: 'LOC_1' }
  ]);
  calls.forEach(args => {
    assert.equal(args[3], 'asignacion_id');
    assert.equal(args[4], 0);
    assert.equal(args[5], 1000);
    assert.equal(args[6], false);
  });
});

test('editar una asignación la consulta puntualmente y no carga todas las asignaciones', () => {
  const vmContext = vm.createContext({ SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy } });
  vm.runInContext(serviceSource, vmContext, { filename: 'DirectoryService.js' });
  const context = assignmentContext();
  context.asignaciones = [];
  const existing = {
    asignacion_id: 'ASG_025',
    persona_id: 'PER_001',
    cargo_id: 'CAR_001',
    condicion_cargo: 'TITULAR',
    anexo: '',
    estructura_local_id: 'REL_1',
    local_id: '',
    observaciones: 'Anterior',
    active: true,
    order: 4
  };
  let loadOptions = null;
  let assignmentLookup = null;
  let updateCall = null;

  vmContext._directoryAuthorizationContext_ = permissionCode => ({
    auth: {},
    moduleId: 'MOD_INFO_PERSONAL',
    permissionCode,
    structures: context.estructuraOrg,
    locals: context.locales
  });
  vmContext._directoryLoadContext_ = options => {
    loadOptions = options;
    return context;
  };
  vmContext._directoryFindAuthorizedAssignmentById_ = (_context, _authorization, id) => {
    assignmentLookup = id;
    return existing;
  };
  vmContext._directoryAssertScope_ = () => true;
  vmContext._directoryFindPersonById_ = () => context.personas[0];
  vmContext._directoryValidateAssignmentReferences_ = () => true;
  vmContext._accessRunAudited_ = (_auth, _event, callback) => callback().value;
  vmContext._directorySource_ = name => name;
  vmContext.SUNARPCore = {
    buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy,
    assertValidRecord: () => true,
    updateRecord: (...args) => {
      updateCall = args;
      return { success: true, record: Object.assign({}, args[3], { asignacion_id: args[2] }) };
    }
  };

  const result = vmContext.saveDirectoryAssignment({
    asignacion_id: 'ASG_025',
    observaciones: 'Actualizada'
  });

  assert.equal(loadOptions.includeAssignments, false);
  assert.equal(loadOptions.validateSnapshot, false);
  assert.equal(assignmentLookup, 'ASG_025');
  assert.equal(updateCall[0], 'asignaciones');
  assert.equal(updateCall[1], 'asignacion_id');
  assert.equal(updateCall[2], 'ASG_025');
  assert.equal(updateCall[3].observaciones, 'Actualizada');
  assert.equal(updateCall[3].order, 4);
  assert.equal(result.assignment.asignacion_id, 'ASG_025');
});

test('Ordenar personal rechaza ámbitos LOCAL parciales cuando la unidad tiene varias ubicaciones', () => {
  const context = vm.createContext({
    SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  const data = assignmentContext();
  data.locales.push({
    id: 'LOC_2', name: 'Local secundario', sede_id: 'SEDE_1', tipo_local_id: 'TL_1'
  });
  data.estructuraLocal.push({
    id: 'REL_2', estructura_id: 'EST_1', local_id: 'LOC_2'
  });

  const authorization = {
    auth: {
      moduleAccess: [{
        modulo_id: 'MOD_INFO_PERSONAL',
        scopes: [{
          tipo_ambito_id: 'LOCAL',
          referencia_id: 'LOC_1',
          incluir_descendientes: false,
          active: true
        }]
      }]
    },
    moduleId: 'MOD_INFO_PERSONAL'
  };
  assert.throws(
    () => context._directoryAssertPersonnelOrderScope_('EST_1', 'SEDE_1', authorization, data),
    /ámbito sobre todas las ubicaciones físicas/
  );

  authorization.auth.moduleAccess[0].scopes.push({
    tipo_ambito_id: 'LOCAL',
    referencia_id: 'LOC_2',
    incluir_descendientes: false,
    active: true
  });
  assert.equal(
    context._directoryAssertPersonnelOrderScope_('EST_1', 'SEDE_1', authorization, data),
    true
  );
});

test('Ordenar personal recupera todas las relaciones de la unidad seleccionada y exige permiso EDITAR', () => {
  const context = vm.createContext({
    SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  const data = assignmentContext();
  data.locales.push({
    id: 'LOC_2', name: 'Local secundario', sede_id: 'SEDE_1', tipo_local_id: 'TL_1'
  });
  data.estructuraLocal.push({
    id: 'REL_2', estructura_id: 'EST_1', local_id: 'LOC_2'
  });
  const recordsByRelation = {
    REL_1: [{
      asignacion_id: 'ASG_1', persona_id: 'PER_001',
      estructura_local_id: 'REL_1', local_id: '', order: 2, active: true
    }],
    REL_2: [{
      asignacion_id: 'ASG_2', persona_id: 'PER_002',
      estructura_local_id: 'REL_2', local_id: 'LOC_2', order: 1, active: false
    }]
  };
  const queried = [];
  let requiredPermission = '';
  context._directoryAuthorizationContext_ = permission => {
    requiredPermission = permission;
    return {
      auth: {
        moduleAccess: [{
          modulo_id: 'MOD_INFO_PERSONAL',
          scopes: [{ tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', active: true }]
        }]
      },
      moduleId: 'MOD_INFO_PERSONAL',
      permissionCode: permission
    };
  };
  context._directoryLoadContext_ = options => {
    assert.equal(options.includeAssignments, false);
    assert.equal(options.includePeople, false);
    return data;
  };
  context._directoryAssertScope_ = () => true;
  context._directoryBuildAssignmentQuery_ = (_context, _authorization, options) => {
    queried.push(options.estructuraLocalId);
    return { queryOptions: { anyOf: [{}] } };
  };
  context._directoryExecuteAssignmentQuery_ = (_context, _authorization, options) => {
    const records = recordsByRelation[options.estructuraLocalId] || [];
    return { records, total: records.length, hasMore: false };
  };
  context._directoryEnrichAssignmentRecords_ = records => records.map(record =>
    Object.assign({}, record, { nombres: record.asignacion_id, cargo_name: 'Cargo' })
  );

  const result = context.getDirectoryPersonnelOrderData('EST_1', 'SEDE_1');
  assert.equal(requiredPermission, 'INFORMACION_PERSONAL_EDITAR');
  assert.deepEqual(queried, ['REL_1', 'REL_2']);
  assert.equal(result.total, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(result.assignments.map(item => item.asignacion_id))), ['ASG_2', 'ASG_1']);
  assert.equal(result.assignments.some(item => item.active === false), true,
    'La lista incluye asignaciones inactivas existentes para conservar la secuencia completa.');
});

test('Ordenar asignaciones local-only consulta todas las filas y exige ámbito local o sede', () => {
  const context = vm.createContext({
    SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  const data = assignmentContext();
  const authorization = {
    auth: {
      moduleAccess: [{
        modulo_id: 'MOD_INFO_PERSONAL',
        scopes: [{ tipo_ambito_id: 'LOCAL', referencia_id: 'LOC_1', active: true }]
      }]
    },
    moduleId: 'MOD_INFO_PERSONAL'
  };
  assert.equal(
    context._directoryAssertPersonnelLocalOrderScope_('LOC_1', 'SEDE_1', authorization, data).id,
    'LOC_1'
  );
  assert.throws(
    () => context._directoryAssertPersonnelLocalOrderScope_('LOC_1', 'SEDE_1', {
      auth: { moduleAccess: [{ modulo_id: 'MOD_INFO_PERSONAL', scopes: [
        { tipo_ambito_id: 'ESTRUCTURA_ORG', referencia_id: 'EST_1', active: true }
      ] }] },
      moduleId: 'MOD_INFO_PERSONAL'
    }, data),
    /No tienes ámbito de acceso sobre las asignaciones directas/
  );

  let queryOptions = null;
  context._directoryAuthorizationContext_ = () => authorization;
  context._directoryLoadContext_ = () => data;
  context._directoryBuildAssignmentQuery_ = (_ctx, _auth, options) => {
    queryOptions = options;
    return { queryOptions: { anyOf: [{}] } };
  };
  context._directoryExecuteAssignmentQuery_ = () => ({
    records: [
      { asignacion_id: 'ASG_LOCAL_1', persona_id: 'PER_001', cargo_id: 'CAR_001',
        estructura_local_id: '', local_id: 'LOC_1', active: true, order: 2 }
    ],
    total: 1,
    hasMore: false
  });
  context._directoryEnrichAssignmentRecords_ = records => records.map(record =>
    Object.assign({}, record, { nombres: 'Ana', apellidos: 'Pérez' })
  );
  const result = context.getDirectoryLocalPersonnelOrderData('LOC_1', 'SEDE_1');
  assert.equal(queryOptions.localOnly, true);
  assert.equal(result.targetType, 'LOCAL');
  assert.equal(result.localId, 'LOC_1');
  assert.equal(result.total, 1);
  assert.equal(result.assignments[0].asignacion_id, 'ASG_LOCAL_1');
});

test('Ordenar personal local-only guarda el conjunto completo por lote y rechaza listas parciales', () => {
  const context = vm.createContext({
    SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  const current = {
    local: { id: 'LOC_1', name: 'Oficina Registral Huancavelica', sede_id: 'SEDE_1' },
    records: [
      { asignacion_id: 'ASG_L1', order: 1 },
      { asignacion_id: 'ASG_L2', order: 2 }
    ]
  };
  let batchCall = null;
  let auditEvent = null;
  context._directoryAuthorizationContext_ = () => ({
    auth: { moduleAccess: [] }, moduleId: 'MOD_INFO_PERSONAL'
  });
  context._directoryLoadContext_ = () => ({});
  context._directoryGetLocalPersonnelOrderAssignments_ = () => current;
  context._directorySource_ = name => name;
  context._accessRunAudited_ = (_auth, event, callback) => {
    auditEvent = event;
    return callback().value;
  };
  context.SUNARPCore = {
    updateRecordsByIdBatch: (...args) => {
      batchCall = args;
      return { success: true, updated: 2 };
    }
  };

  assert.throws(
    () => context.saveDirectoryLocalPersonnelOrder('LOC_1', 'SEDE_1', ['ASG_L1']),
    /lista de asignaciones del local cambió o está incompleta/
  );
  assert.equal(batchCall, null);

  const result = context.saveDirectoryLocalPersonnelOrder('LOC_1', 'SEDE_1', ['ASG_L2', 'ASG_L1']);
  assert.equal(result.success, true);
  assert.equal(result.updated, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(batchCall[2])), [
    { id: 'ASG_L2', updates: { order: 1 } },
    { id: 'ASG_L1', updates: { order: 2 } }
  ]);
  assert.equal(auditEvent.tipo_entidad, 'LOCAL');
});

test('Ordenar personal guarda todos los IDs mediante el lote Core y rechaza una lista parcial', () => {
  const context = vm.createContext({
    SUNARPCore: { buildOrganizationHierarchy: sandbox.buildOrganizationHierarchy }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  const current = {
    structure: { id: 'EST_1', name: 'Unidad de prueba', sede_id: 'SEDE_1' },
    records: [
      { asignacion_id: 'ASG_1', order: 1 },
      { asignacion_id: 'ASG_2', order: 2 }
    ]
  };
  let batchCall = null;
  let auditEvent = null;
  context._directoryAuthorizationContext_ = permission => ({
    auth: { id: 'AUTH' },
    moduleId: 'MOD_INFO_PERSONAL',
    permissionCode: permission
  });
  context._directoryLoadContext_ = () => ({});
  context._directoryGetPersonnelOrderAssignments_ = () => current;
  context._directorySource_ = name => name;
  context._accessRunAudited_ = (_auth, event, callback) => {
    auditEvent = event;
    return callback().value;
  };
  context.SUNARPCore = {
    updateRecordsByIdBatch: (...args) => {
      batchCall = args;
      return { success: true, updated: 2 };
    }
  };

  assert.throws(
    () => context.saveDirectoryPersonnelOrder('EST_1', 'SEDE_1', ['ASG_2']),
    /lista de asignaciones cambió o está incompleta/
  );
  assert.equal(batchCall, null, 'Una lista parcial no debe llegar a Core.');

  const result = context.saveDirectoryPersonnelOrder(
    'EST_1', 'SEDE_1', ['ASG_2', 'ASG_1']
  );
  assert.equal(result.success, true);
  assert.equal(result.updated, 2);
  assert.equal(batchCall[0], 'asignaciones');
  assert.equal(batchCall[1], 'asignacion_id');
  assert.deepEqual(JSON.parse(JSON.stringify(batchCall[2])), [
    { id: 'ASG_2', updates: { order: 1 } },
    { id: 'ASG_1', updates: { order: 2 } }
  ]);
  assert.equal(batchCall[3].schema.order.type, 'integer');
  assert.equal(auditEvent.accion, 'REORDENAR_ASIGNACIONES_DIRECTORIO');
});

test('Ordenar personal permanece visible, sin icono textual, y admite grupos directos de estructura y local', () => {
  assert.match(frontendScript, /label:\s*['"]Ordenar personal['"]/);
  assert.match(frontendScript, /visible:\s*true/);
  assert.match(frontendScript, /disabled:\s*!orderActionState\.enabled/);
  assert.match(frontendScript, /title:\s*orderActionState\.message/);
  assert.doesNotMatch(frontendScript, /label:\s*['"]Ordenar personal['"],\s*icon:/);
  assert.match(frontendScript, /availabilityMessage\.textContent = orderActionState\.enabled \? '' : orderActionState\.message/);
  assert.match(viewSource, /id="directoryOrderAvailabilityMessage"/);
  assert.match(frontendScript, /callServer\(\s*['"]getDirectoryPersonnelOrderData['"]/);
  assert.match(frontendScript, /callServer\(\s*['"]saveDirectoryPersonnelOrder['"]/);
  assert.match(frontendScript, /callServer\(\s*['"]getDirectoryLocalPersonnelOrderData['"]/);
  assert.match(frontendScript, /callServer\(\s*['"]saveDirectoryLocalPersonnelOrder['"]/);
  assert.match(frontendScript, /Organiza las asignaciones directas de esta unidad/);
  assert.match(frontendScript, /Organiza las asignaciones vinculadas directamente a este local/);
  assert.match(frontendScript, /ordered\.map\(item\s*=>\s*key\(item\.asignacion_id\)\)/);
  assert.match(uiScriptsSource, /button\.disabled = Boolean\(action\.disabled\)/);
  assert.match(uiScriptsSource, /if \(action\.title\)/);
});

test('Ordenar personal enciende por asignación directa, aunque la unidad tenga hijos, y separa local-only', () => {
  const helperStart = frontendScript.indexOf('function _directoryGetAccessFilterPlan_(');
  const helperEnd = frontendScript.indexOf('function _directoryBuildLocalHierarchyFilterSets_(', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart);
  const helperSource = frontendScript.slice(helperStart, helperEnd) +
    '\nthis.getOrderActionState = _directoryGetPersonnelOrderActionState_;';
  const context = vm.createContext({});
  vm.runInContext(helperSource, context);
  const hierarchyIndex = vm.runInContext(`({
    structureById: new Map([
      ['ORG_PARENT', { id: 'ORG_PARENT', sede_id: 'SEDE_1', children: [{ id: 'ORG_LEAF' }] }],
      ['ORG_LEAF', { id: 'ORG_LEAF', sede_id: 'SEDE_1', children: [] }],
      ['SCOPE_LEAF', { id: 'SCOPE_LEAF', sede_id: 'SEDE_1', children: [] }],
      ['SCOPE_PARENT', { id: 'SCOPE_PARENT', sede_id: 'SEDE_1', children: [{ id: 'ORG_LEAF' }] }]
    ])
  })`, context);
  const totalScope = { scopes: [{ type: 'TOTAL', referenceId: '' }] };
  const common = {
    canEdit: true,
    sedeId: 'SEDE_1',
    localId: 'LOCAL_1',
    hierarchyIndex,
    filterContract: totalScope,
    records: [
      { asignacion_id: 'ASG_PARENT', estructura_id: 'ORG_PARENT', estructura_local_id: 'REL_PARENT', local_id: '' },
      { asignacion_id: 'ASG_CHILD', estructura_id: 'ORG_LEAF', estructura_local_id: 'REL_CHILD', local_id: '' },
      { asignacion_id: 'ASG_LOCAL', estructura_id: '', estructura_local_id: '', local_id: 'LOCAL_1' }
    ]
  };

  const parentSelection = context.getOrderActionState({
    ...common,
    selectedStructureId: 'ORG_PARENT'
  });
  assert.equal(parentSelection.enabled, true);
  assert.equal(parentSelection.targetType, 'STRUCTURE');
  assert.equal(parentSelection.structureId, 'ORG_PARENT',
    'El padre se puede ordenar sin incluir asignaciones de sus hijos.');

  const leafSelection = context.getOrderActionState({
    ...common,
    selectedStructureId: 'ORG_LEAF'
  });
  assert.equal(leafSelection.enabled, true);
  assert.equal(leafSelection.targetType, 'STRUCTURE');
  assert.equal(leafSelection.structureId, 'ORG_LEAF');

  const parentWithoutDirectAssignments = context.getOrderActionState({
    ...common,
    records: common.records.filter(item => item.asignacion_id !== 'ASG_PARENT'),
    selectedStructureId: 'ORG_PARENT'
  });
  assert.equal(parentWithoutDirectAssignments.enabled, false);
  assert.match(parentWithoutDirectAssignments.message, /no tiene asignaciones directas/i);

  const localOnlyGroup = context.getOrderActionState({
    ...common,
    selectedStructureId: '',
    records: common.records.filter(item => item.asignacion_id === 'ASG_LOCAL')
  });
  assert.equal(localOnlyGroup.enabled, true);
  assert.equal(localOnlyGroup.targetType, 'LOCAL');
  assert.equal(localOnlyGroup.localId, 'LOCAL_1');

  const localWithoutDirectAssignments = context.getOrderActionState({
    ...common,
    selectedStructureId: '',
    records: common.records.filter(item => item.estructura_local_id)
  });
  assert.equal(localWithoutDirectAssignments.enabled, false);

  const missingSite = context.getOrderActionState({
    ...common,
    sedeId: '',
    selectedStructureId: ''
  });
  assert.equal(missingSite.enabled, false);
  assert.match(missingSite.message, /Selecciona una sede/i);

  const missingLocal = context.getOrderActionState({
    ...common,
    localId: '',
    selectedStructureId: '',
    records: []
  });
  assert.equal(missingLocal.enabled, false);
  assert.match(missingLocal.message, /Selecciona un local/i);

  const directStructureScope = context.getOrderActionState({
    ...common,
    localId: '',
    selectedStructureId: '',
    records: [{
      asignacion_id: 'ASG_SCOPE_PARENT',
      estructura_id: 'SCOPE_PARENT',
      estructura_local_id: 'REL_SCOPE_PARENT',
      local_id: ''
    }],
    filterContract: {
      scopes: [{ type: 'ESTRUCTURA_ORG', referenceId: 'SCOPE_PARENT', includeDescendants: true }]
    }
  });
  assert.equal(directStructureScope.enabled, true);
  assert.equal(directStructureScope.targetType, 'STRUCTURE');
  assert.equal(directStructureScope.structureId, 'SCOPE_PARENT',
    'El ámbito estructural puede ordenar el conjunto directo de su raíz, aunque tenga hijos.');

  const missingEditPermission = context.getOrderActionState({
    ...common,
    canEdit: false,
    selectedStructureId: 'ORG_PARENT'
  });
  assert.equal(missingEditPermission.enabled, false);
  assert.match(missingEditPermission.message, /permiso efectivo INFORMACION_PERSONAL_EDITAR/);
});

test('la pantalla no duplica el mensaje de selección de sede dentro de la tabla', () => {
  assert.match(frontendScript, /container\.replaceChildren\(\);\s*return;/);
  assert.doesNotMatch(frontendScript, /container\.textContent = 'Selecciona una sede para consultar la información de personal\.'/);
  assert.doesNotMatch(frontendScript, /clearDirectoryTable\('Selecciona una sede y un local para consultar la información de personal\.'\)/);
  assert.doesNotMatch(frontendScript, /clearDirectoryTable\(state\.hasTotalScope/);
});

test('el formulario muestra loader en el cuerpo del modal durante el guardado', () => {
  assert.match(frontendScript, /beginDirectorySectionLoading\(modalBody\|\|form,/);
  assert.match(frontendScript, /await new Promise\(resolve=>window\.setTimeout\(resolve,30\)\)/);
});

test('el alta no queda bloqueada por una asignación histórica de otra sede', () => {
  const context = assignmentContext();
  context.locales.push({ id: 'LOC_OTHER', name: 'Local Zona V', sede_id: 'SEDE_2', tipo_local_id: 'TL_1' });
  context.estructuraOrg.push({ id: 'EST_OTHER', name: 'Otra sede', parent_id: '', sede_id: 'SEDE_2', tipo_estructura_id: 'TE_1' });
  context.estructuraLocal.push({ id: 'REL_OTHER', estructura_id: 'EST_OTHER', local_id: 'LOC_OTHER' });
  context.asignaciones = [{
    asignacion_id: 'ASG_LEGACY',
    persona_id: 'PER_001',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_OTHER',
    local_id: '',
    active: true,
    order: 73
  }];

  const fixture = createAssignmentWriteSandbox(context);
  let nextOrderQuery = null;
  fixture.context._directoryGetNextOrderForLocation_ = (_ctx, _authorization, location) => {
    nextOrderQuery = location;
    return 74;
  };

  assert.doesNotThrow(() => fixture.context.saveDirectoryAssignment({
    persona_id: 'PER_001',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1',
    local_id: ''
  }));
  assert.equal(fixture.writes.length, 1);
  assert.equal(fixture.writes[0].record.order, 74);
  assert.equal(fixture.writes[0].record.estructura_local_id, 'REL_1');
  assert.ok(nextOrderQuery);
});

test('el guardado persiste exactamente los tres modelos de adscripción', () => {
  const cases = [
    { estructura_local_id: 'REL_1', local_id: '' },
    { estructura_local_id: '', local_id: 'LOC_1' },
    { estructura_local_id: 'REL_1', local_id: 'LOC_1' }
  ];
  cases.forEach((location, index) => {
    const fixture = createAssignmentWriteSandbox(assignmentContext());
    fixture.context.saveDirectoryAssignment(Object.assign({
      persona_id: 'PER_001', cargo_id: 'CAR_001', active: true
    }, location));
    const saved = fixture.writes[0].record;
    assert.equal(saved.estructura_local_id, location.estructura_local_id);
    assert.equal(saved.local_id, location.local_id);
  });
});

test('el guardado rechaza una asignación sin adscripción antes de escribir', () => {
  const fixture = createAssignmentWriteSandbox(assignmentContext());
  assert.throws(() => fixture.context.saveDirectoryAssignment({
    persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: '', local_id: ''
  }), /debe estar vinculada/i);
  assert.equal(fixture.writes.length, 0);
});

test('la edición parcial conserva la adscripción local-only existente', () => {
  const context = assignmentContext();
  context.asignaciones = [{
    asignacion_id: 'ASG_030', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: '', local_id: 'LOC_1', active: true, order: 4
  }];
  const fixture = createAssignmentWriteSandbox(context);
  fixture.context.saveDirectoryAssignment({
    asignacion_id: 'ASG_030', observaciones: 'Actualizada'
  });
  const patch = fixture.writes[0].patch;
  assert.equal(patch.estructura_local_id, '');
  assert.equal(patch.local_id, 'LOC_1');
  assert.equal(patch.observaciones, 'Actualizada');
});

test('la edición permite pasar de ambos identificadores a local-only vaciando la relación', () => {
  const context = assignmentContext();
  context.asignaciones = [{
    asignacion_id: 'ASG_031', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1', local_id: 'LOC_1', active: true, order: 4
  }];
  const fixture = createAssignmentWriteSandbox(context);
  fixture.context.saveDirectoryAssignment({
    asignacion_id: 'ASG_031', estructura_local_id: ''
  });
  assert.equal(fixture.writes[0].patch.estructura_local_id, '');
  assert.equal(fixture.writes[0].patch.local_id, 'LOC_1');
});

test('una nueva asignación usa el máximo del grupo local + estructura aunque cambie la relación física', () => {
  const context = assignmentContext();
  context.estructuraLocal.push({
    id: 'REL_2', estructura_id: 'EST_1', local_id: 'LOC_1'
  });
  context.asignaciones = [
    { asignacion_id: 'ASG_040', persona_id: 'PER_001', cargo_id: 'CAR_001',
      estructura_local_id: 'REL_1', local_id: '', active: true, order: 3 },
    { asignacion_id: 'ASG_041', persona_id: 'PER_001', cargo_id: 'CAR_001',
      estructura_local_id: 'REL_2', local_id: 'LOC_1', active: false, order: 8 },
    { asignacion_id: 'ASG_042', persona_id: 'PER_001', cargo_id: 'CAR_001',
      estructura_local_id: '', local_id: 'LOC_1', active: true, order: 30 }
  ];
  const fixture = createAssignmentWriteSandbox(context);
  fixture.context.saveDirectoryAssignment({
    persona_id: 'PER_001',
    cargo_id: 'CAR_001',
    estructura_local_id: 'REL_2',
    local_id: 'LOC_1'
  });
  assert.equal(fixture.writes[0].record.order, 9);
});

test('mover una asignación entre locales de la misma unidad conserva el orden de la unidad', () => {
  const context = assignmentContext();
  context.locales.push({
    id: 'LOC_2', name: 'Local secundario', sede_id: 'SEDE_1', tipo_local_id: 'TL_1'
  });
  context.estructuraLocal.push({
    id: 'REL_2', estructura_id: 'EST_1', local_id: 'LOC_2'
  });
  context.asignaciones = [{
    asignacion_id: 'ASG_043', persona_id: 'PER_001', cargo_id: 'CAR_001',
    estructura_local_id: 'REL_1', local_id: '', active: true, order: 6
  }];
  const fixture = createAssignmentWriteSandbox(context);
  fixture.context.saveDirectoryAssignment({
    asignacion_id: 'ASG_043',
    estructura_local_id: 'REL_2',
    local_id: 'LOC_2'
  });
  assert.equal(fixture.writes[0].patch.estructura_local_id, 'REL_2');
  assert.equal(fixture.writes[0].patch.local_id, 'LOC_2');
  assert.equal(fixture.writes[0].patch.order, 6);
});



test('el Directorio utiliza exclusivamente la caché central de SUNARP Core con lecturas agrupadas', () => {
  assert.match(serviceSource, /SUNARPCore\.listRecordsFromSourcesCached\(requests, Math\.min\(/);
  assert.doesNotMatch(serviceSource, /const operationalRequests = requests\.filter/);
  assert.doesNotMatch(serviceSource, /const catalogRequests = requests\.filter/);
  assert.doesNotMatch(serviceSource, /function _directoryWriteCachedContext_/);
  assert.doesNotMatch(serviceSource, /function _directoryReadCachedContext_/);
  assert.doesNotMatch(serviceSource, /DIRECTORY_CACHE_PART_SUFFIX/);
  assert.match(serviceSource, /sources\.map\(source => SUNARPCore\.invalidateSourceCache\(source\)\)/);
  assert.match(serviceSource, /function clearDirectoryCache\(\)/);
});

test('la carga inicial solo entrega sedes y la carga de datos se restringe a la sede seleccionada', () => {
  const initialStart = serviceSource.indexOf('function getDirectoryInitialData() {');
  const siteStart = serviceSource.indexOf('function getDirectorySiteData(', initialStart);
  const peopleStart = serviceSource.indexOf('function listDirectoryPeople(', siteStart);
  const initial = serviceSource.slice(initialStart, siteStart);
  const siteData = serviceSource.slice(siteStart, peopleStart);
  const listingStart = serviceSource.indexOf('function listDirectoryAssignments(', peopleStart);
  const listingEnd = serviceSource.indexOf('function ', listingStart + 10);
  const listing = serviceSource.slice(listingStart, listingEnd);

  assert.match(initial, /_directoryGetAuthorizedSedeIds_/);
  assert.match(initial, /assignmentsLoaded:\s*0/);
  assert.doesNotMatch(initial, /_directoryLoadContext_|_directoryExecuteAssignmentQuery_|queryRecords/);

  assert.match(siteData, /_directoryGetAuthorizedSedeIds_/);
  assert.match(siteData, /\{ active: 'all', sedeId: selectedSedeId \}/);
  assert.match(siteData, /_directoryExecuteAssignmentQuery_/);
  assert.match(siteData, /pageSize = 1000/);
  assert.match(siteData, /records\.length !== \(expectedTotal \|\| 0\)/);
  assert.match(siteData, /No tienes permiso para consultar la sede seleccionada/);

  assert.match(listing, /includeAssignments:\s*false/);
  assert.match(listing, /_directoryExecuteAssignmentQuery_/);
  assert.match(serviceSource, /function _directoryBuildAssignmentQuery_/);
  assert.match(serviceSource, /SUNARPCore\.queryRecords/);
  assert.match(serviceSource, /selectedSiteId/);
  assert.match(serviceSource, /options\.cargoId/);
  assert.match(serviceSource, /selectedStructureId/);
  assert.match(listing, /pageSize > 100/);
  assert.doesNotMatch(listing, /view\.assignments/);
});

test('el ingreso no carga personas, asignaciones ni datos personales; la sede seleccionada carga una instantánea autorizada', () => {
  const initialStart = serviceSource.indexOf('function getDirectoryInitialData() {');
  const siteStart = serviceSource.indexOf('function getDirectorySiteData(', initialStart);
  const initial = serviceSource.slice(initialStart, siteStart);
  const siteDataEnd = serviceSource.indexOf('function listDirectoryPeople(', siteStart);
  const siteData = serviceSource.slice(siteStart, siteDataEnd);

  assert.match(initial, /listRecordsFromSourcesCached/);
  assert.match(initial, /records:\s*\[\]/);
  assert.doesNotMatch(initial, /includePersonalData|includePeople|includeAssignments|tipo_documento|numero_documento|_directoryLoadContext_/);

  assert.match(siteData, /includePersonalData:\s*false/);
  assert.match(siteData, /includePeople:\s*true/);
  assert.match(siteData, /includeDocumentTypes:\s*false/);
  assert.match(siteData, /includeAssignments:\s*false/);
  assert.match(siteData, /records,/);
  assert.match(serviceSource, /filter_local_id: local \? _directoryKey_\(local\.id\) : _directoryKey_\(assignment\.local_id\)/);
  assert.match(serviceSource, /function _directoryGetPersonDetailForPermission_\([\s\S]*?_directoryBuildPersonDetail_\(id, authorization\)/s);
  assert.match(serviceSource, /function getDirectoryPersonViewById\(personaId\)/);
  assert.match(serviceSource, /function getDirectoryPersonPersonalDataBySite\(personaId, sedeId\)/);
  assert.match(frontendScript, /callServer\('getDirectoryPersonById',\s*record\.persona_id\)/);
  assert.match(frontendScript, /callServer\(\s*'getDirectoryPersonPersonalDataBySite'/);
  assert.match(frontendScript, /assignmentsReused: assignments\.length/);
});

test('la autorización y el enriquecimiento reutilizan la adscripción resuelta una sola vez', () => {
  const start = serviceSource.indexOf('function _directoryBuildView_(');
  const end = serviceSource.indexOf('function _directorySortAssignments_(', start);
  const implementation = serviceSource.slice(start, end);
  assert.ok(implementation.includes('_directoryResolveAssignmentLocation_(item, context, false)'));
  assert.ok(implementation.includes('estructura_id: location.estructura_id'));
  assert.ok(implementation.includes('sede_id: location.sede_id'));
  assert.ok(implementation.includes('record,'));
  assert.ok(implementation.includes('peopleMap, location'));
});

test('el ordenamiento resuelve una sola vez la adscripción de cada registro', () => {
  const start = serviceSource.indexOf('function _directorySortAssignments_(');
  const end = serviceSource.indexOf('function _directoryGetPersonSchema_(', start);
  const implementation = serviceSource.slice(start, end);
  assert.ok(implementation.includes('const sortable = records.map'));
  assert.ok(implementation.includes('return sortable.map'));
  assert.equal(implementation.split('_directoryResolveAssignmentLocation_(').length - 1, 1);
});


test('Historial de Información de personal usa loader localizado dentro del contenido del modal', () => {
  const actionStart = frontendSource.indexOf("window.SUNARPAccessHistory.open(");
  const actionEnd = frontendSource.indexOf(");", actionStart);
  assert.ok(actionStart >= 0 && actionEnd > actionStart);
  const action = frontendSource.slice(actionStart, actionEnd);
  assert.match(action, /beginLoading:\s*content\s*=>\s*beginDirectorySectionLoading/);
  assert.match(action, /Consultando el historial del servidor/);
  assert.match(historySourceForDirectoryTest, /settings\.beginLoading\(content\)/);
});

test('la interfaz conserva la instantánea anterior cuando falla una actualización', () => {
  const loadStart = frontendSource.indexOf('async function load(force = false)');
  const loadEnd = frontendSource.indexOf('/* =====================================================\n     15. NAVEGACIÓN', loadStart);
  const loadSource = frontendSource.slice(loadStart, loadEnd);
  assert.ok(loadSource.includes('const hadLoadedSnapshot = state.loaded'));
  assert.ok(loadSource.includes('state.loaded = hadLoadedSnapshot'));
  assert.ok(loadSource.includes('if (!hadLoadedSnapshot && elements.table)'));
  assert.ok(loadSource.includes('Se conserva la información cargada.'));
});

test('el contrato de filtros separa ámbitos fijos, opciones autorizadas y ancestros contextuales', () => {
  const authorization = {
    moduleId: 'MOD_INFO_PERSONAL',
    auth: { moduleAccess: [{
      modulo_id: 'MOD_INFO_PERSONAL',
      scopes: [
        { tipo_ambito_id: 'ESTRUCTURA_ORG', referencia_id: 'EST_1', incluir_descendientes: true },
        { tipo_ambito_id: 'LOCAL', referencia_id: 'LOC_9', incluir_descendientes: false }
      ]
    }] }
  };
  const structures = [
    { id: 'EST_ROOT', name: 'Órgano', parent_id: '', sede_id: 'SEDE_1', active: true },
    { id: 'EST_1', name: 'Oficina', parent_id: 'EST_ROOT', sede_id: 'SEDE_1', active: true },
    { id: 'EST_CHILD', name: 'Unidad', parent_id: 'EST_1', sede_id: 'SEDE_1', active: true }
  ];
  const contract = api.buildFilterContract(authorization, [
    { estructura_id: 'EST_CHILD', sede_id: 'SEDE_1', local_id: 'LOC_1', cargo_id: 'CAR_1' },
    { estructura_id: '', sede_id: 'SEDE_2', local_id: 'LOC_9', cargo_id: 'CAR_2' }
  ], structures);

  assert.equal(JSON.stringify(contract.scopes), JSON.stringify([
    { type: 'ESTRUCTURA_ORG', referenceId: 'EST_1', includeDescendants: true },
    { type: 'LOCAL', referenceId: 'LOC_9', includeDescendants: false }
  ]));
  assert.equal(JSON.stringify(contract.fixed.structureIds), JSON.stringify(['EST_1']));
  assert.equal(JSON.stringify(contract.fixed.localIds), JSON.stringify(['LOC_9']));
  assert.equal(JSON.stringify(contract.selectable.sedeIds), JSON.stringify(['SEDE_1', 'SEDE_2']));
  assert.equal(JSON.stringify(contract.selectable.cargoIds), JSON.stringify(['CAR_1', 'CAR_2']));
  assert.equal(JSON.stringify(contract.selectable.structureIds), JSON.stringify(['EST_CHILD']));
  assert.equal(JSON.stringify(contract.contextStructureIds), JSON.stringify(['EST_ROOT', 'EST_1']));
});

test('el contrato de filtros reconoce TOTAL sin convertirlo en una selección restrictiva', () => {
  const contract = api.buildFilterContract({
    moduleId: 'MOD_INFO_PERSONAL',
    auth: { moduleAccess: [{
      modulo_id: 'MOD_INFO_PERSONAL',
      scopes: [{ tipo_ambito_id: 'TOTAL', referencia_id: '', incluir_descendientes: false }]
    }] }
  }, [{ sede_id: 'SEDE_1', cargo_id: 'CAR_1', estructura_id: 'EST_1', local_id: 'LOC_1' }], []);
  assert.equal(contract.fixed.total, true);
  assert.equal(JSON.stringify(contract.fixed.sedeIds), '[]');
  assert.equal(JSON.stringify(contract.selectable.sedeIds), JSON.stringify(['SEDE_1']));
});


test('Información de personal carga automáticamente la única sede autorizada y muestra su selector Local', () => {
  assert.match(frontendSource, /state\.authorizedSedes\.length === 1/);
  assert.match(frontendSource, /result\.scopeSummary && result\.scopeSummary\.total/);
  assert.doesNotMatch(frontendSource, /callServer\('getDirectoryAuthorizedData'\)/);
  assert.doesNotMatch(frontendSource, /state\.activeSedeId = '__ALL__'/);
  assert.doesNotMatch(frontendSource, /autoLoadedAllSites = true/);
  assert.match(frontendSource, /Seleccione una opción/);
  assert.match(frontendSource, /autoLoadedSoleSede = true/);
  assert.match(frontendSource, /await loadSelectedSede\(soleSedeId\)/);
  assert.match(frontendSource, /wrapper\.hidden = fixedSingleSede/);
  assert.match(frontendSource, /state\.hierarchySelectableIds = _directoryBuildHierarchyFilterSets_/);
  assert.match(frontendSource, /if \(wrapper\) wrapper\.hidden = cargos\.length === 0/);
  assert.match(frontendSource, /localFilter\.addEventListener/);
  assert.match(frontendSource, /function populateLocalFilter\(/);
  assert.match(frontendSource, /_directoryBuildLocalHierarchyFilterSets_/);
  assert.match(frontendSource, /key: 'local_display',\s*label: 'Local'/);
});

test('la instantánea de sede persiste durante la sesión y se aísla por huella de autorización', () => {
  const functionNames = [
    'getSiteClientCacheStorageKey',
    'removeSiteClientCacheData',
    'readSiteClientCacheData',
    'getSiteClientCacheData',
    'rememberSiteClientCacheData'
  ];
  const functions = functionNames.map(name => extractFrontendFunction(name));
  functions.forEach((source, index) => {
    assert.ok(source, 'Debe existir el helper de caché ' + functionNames[index]);
  });

  const storage = new Map();
  const storageContext = vm.createContext({
    state: {
      authorizationCacheFingerprint: 'AUTH_FP_A',
      siteDataCache: new Map()
    },
    window: {
      sessionStorage: {
        getItem: name => storage.has(name) ? storage.get(name) : null,
        setItem: (name, value) => storage.set(name, value),
        removeItem: name => storage.delete(name)
      }
    },
    key: value => String(value === null || value === undefined ? '' : value).trim(),
    DIRECTORY_SITE_CLIENT_CACHE_TTL_MS: 600000,
    DIRECTORY_SITE_CLIENT_CACHE_MAX_ENTRIES: 5,
    console: { warn() {} }
  });
  vm.runInContext(
    functions.join('\n') +
      '\nthis.getCacheKey = getSiteClientCacheStorageKey;' +
      '\nthis.getCache = getSiteClientCacheData;' +
      '\nthis.rememberCache = rememberSiteClientCacheData;' +
      '\nthis.removeCache = removeSiteClientCacheData;',
    storageContext,
    { filename: 'DirectorySessionCache.js' }
  );

  const snapshot = {
    records: [{ persona_id: 'PER_001' }],
    catalogs: { organizationHierarchy: { roots: [], nodes: [] } }
  };
  storageContext.rememberCache('SEDE_1', snapshot);
  const storageKey = storageContext.getCacheKey('SEDE_1');
  assert.ok(storage.has(storageKey), 'El snapshot debe persistirse en sessionStorage.');

  storageContext.state.siteDataCache.clear();
  const restored = storageContext.getCache('SEDE_1');
  assert.equal(restored.records[0].persona_id, 'PER_001',
    'La caché se recupera aunque el Map en memoria se haya reiniciado.');

  storageContext.removeCache('SEDE_1');
  assert.equal(storage.has(storageKey), false,
    'La actualización explícita de una sede debe invalidar memoria y sessionStorage.');

  storageContext.rememberCache('SEDE_1', snapshot);
  const expiredKey = storageContext.getCacheKey('SEDE_1');
  storage.set(expiredKey, JSON.stringify({
    data: snapshot,
    loadedAt: Date.now() - 600001
  }));
  storageContext.state.siteDataCache.clear();
  assert.equal(storageContext.getCache('SEDE_1'), null,
    'No se debe reutilizar una instantánea vencida.');

  storageContext.state.authorizationCacheFingerprint = 'AUTH_FP_B';
  assert.notEqual(storageContext.getCacheKey('SEDE_1'), expiredKey,
    'Un cambio de ámbito o permisos debe producir otra clave de caché.');
});

test('Información de personal carga por sede una vez y usa filtros, búsqueda y paginación locales', () => {
  assert.match(frontendSource, /callServer\('getDirectorySiteData', selectedSedeId\)/);
  assert.match(frontendSource, /mode:\s*'client'/);
  assert.match(frontendSource, /const preparedRows = prepareRows\(filteredRecords\)/);
  assert.match(frontendSource, /data:\s*preparedRows/);
  assert.match(frontendSource, /renderStackedTableCell\([\s\S]*?record\.local_display/);
  assert.match(frontendSource, /record\.estructura_path[\s\S]*?dependencia_secondary_display/);
  assert.match(frontendSource, /key: 'local_display',\s*label: 'Local'/);
  assert.match(frontendSource, /state\.table\.setData\(options\.data\)/);
  assert.match(frontendSource, /siteDataCache/);
  assert.match(frontendSource, /DIRECTORY_SITE_CLIENT_CACHE_TTL_MS = 600000/);
  assert.match(frontendSource, /DIRECTORY_SITE_CLIENT_CACHE_MAX_ENTRIES = 5/);
  assert.match(frontendSource, /function getSiteClientCacheData\(/);
  assert.match(frontendSource, /function rememberSiteClientCacheData\(/);
  assert.match(frontendSource, /sessionStorage\.setItem\(storageKey, JSON\.stringify\(entry\)\)/);
  assert.match(frontendSource, /sessionStorage\.getItem\(storageKey\)/);
  assert.match(frontendSource, /authorizationCacheFingerprint/);
  assert.doesNotMatch(frontendSource, /warmDirectoryContextCache|contextWarmupPromise|contextWarmupWaitMs/);
  assert.match(frontendSource, /Date\.now\(\) - entry\.loadedAt >= DIRECTORY_SITE_CLIENT_CACHE_TTL_MS/);
  assert.match(frontendSource, /state\.siteDataCache\.set\(id, entry\)/);
  assert.match(frontendSource, /state\.catalogs = result\.catalogs;/);
  assert.doesNotMatch(frontendSource, /state\.catalogs = Object\.assign\(\{\}, result\.catalogs, \{\s*sedes: state\.authorizedSedes/);
  assert.match(frontendSource, /async function refreshActiveSede\(/);
  assert.doesNotMatch(frontendSource, /listDirectoryAssignments/);
  assert.doesNotMatch(frontendSource, /mode:\s*'server'/);
  assert.doesNotMatch(frontendSource, /loadData:/);
  assert.match(frontendSource, /function populateSedeFilter\([\s\S]*?wrapper\.hidden = fixedSingleSede/);
  assert.match(frontendSource, /state\.authorizedSedes\.length === 1/);
  assert.match(frontendSource, /await loadSelectedSede\(soleSedeId\)/);
  assert.match(frontendSource, /scope\.includeDescendants === true/);
  assert.match(frontendSource, /state\.hierarchySelectableIds/);
  assert.doesNotMatch(frontendSource, /selectableByLocal\.forEach/);
  assert.doesNotMatch(frontendSource, /!siteId \|\| siteId !== state\.activeSedeId \|\| !localId/);
  assert.match(uiDataTableSource, /setData\(nextData\)/);
});


test('el caché de sitio incluye generaciones de los cinco catálogos desde MASTER_DATA', () => {
  const context = vm.createContext({
    getIntranetDataSource: (sourceKey, sheetName, headerRow) => ({
      sourceKey, sheetName, headerRow
    }),
    getIntranetSecurityDataSource: (sheetName, headerRow) => {
      const physical = {
        Roles: 'roles',
        Permisos: 'permisos',
        Modulos: 'modulos',
        TiposAmbito: 'tipos_ambitos',
        Operaciones: 'operaciones'
      }[sheetName];
      return {
        sourceKey: physical ? 'MASTER_DATA' : 'SECURITY',
        sheetName: physical || sheetName,
        headerRow
      };
    }
  });
  vm.runInContext(serviceSource, context, { filename: 'DirectoryService.js' });
  const sources = context._directoryGetSiteDataCacheSources_();
  const expected = ['roles', 'permisos', 'modulos', 'tipos_ambitos'];
  for (const sheetName of expected) {
    assert.ok(sources.some(source =>
      source.sourceKey === 'MASTER_DATA' && source.sheetName === sheetName
    ), 'La generación de MASTER_DATA.' + sheetName + ' debe invalidar el caché del sitio.');
  }
  for (const sheetName of ['Usuarios', 'UsuarioRol', 'RolPermiso', 'AmbitosAcceso']) {
    assert.ok(sources.some(source =>
      source.sourceKey === 'SECURITY' && source.sheetName === sheetName
    ), 'La tabla operativa ' + sheetName + ' debe conservar SECURITY.');
  }
});


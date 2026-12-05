const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const gestor = path.join(root, 'Backend', 'Gestor de intranet SUNARP');
const core = path.join(root, 'Backend', 'SUNARP Core');
const read = (base, name) => fs.readFileSync(path.join(base, name), 'utf8');

const appConfig = read(gestor, 'AppConfig.js');
const appSource = read(gestor, 'Código.js');
const service = read(gestor, 'NormativeDocumentsService.js');
const accessService = read(gestor, 'AccessManagementService.js');
const pageScript = read(gestor, 'NormativeDocumentsScripts.html');
const view = read(gestor, 'ViewNormativeDocuments.html');
const index = read(gestor, 'Index.html');
const views = read(gestor, 'AppViews.html');
const coreHierarchy = read(core, 'CoreOrganizationHierarchy.js');

test('declara una fuente operativa independiente y las réplicas de catálogos requeridas', () => {
  assert.match(appConfig, /NORMATIVE_DOCUMENTS:\s*Object\.freeze\(\{\s*spreadsheetId:\s*'1SSjAgEPPgbk3FWOm1_YFG4aEiaTx4VgVSw5NcmCw8uc'/);
  assert.match(appConfig, /NORMATIVE_DOCUMENTS:\s*Object\.freeze\(\{[\s\S]*?tipo_documento_normativo:\s*Object\.freeze\(\[\['MASTER_DATA',\s*'tipo_documento_normativo'\]\]\)/);
  assert.match(appConfig, /sede:\s*Object\.freeze\(\[\['MASTER_DATA',\s*'sede'\]\]\)/);
  assert.match(service, /sites:\s*'sede'/);
  assert.doesNotMatch(service, /sites:\s*'sedes'/);
  assert.match(appConfig, /estructura_org:\s*Object\.freeze\(\[\['MASTER_DATA',\s*'estructura_org'\]\]\)/);
  assert.match(appConfig, /tipos_estructura:\s*Object\.freeze\(\[\['MASTER_DATA',\s*'tipos_estructura'\]\]\)/);
  assert.match(service, /structureTypes:\s*'tipos_estructura'/);
  assert.match(service, /requiredHeaders: \['id', 'name', 'parent_id', 'sede_id', 'tipo_estructura_id'\]/);
  assert.doesNotMatch(service, /getIntranetDataSource\(['"]DIRECTORY['"]/);
  assert.doesNotMatch(service, /getIntranetDataSource\(['"]SECURITY['"]/);
});

test('mantiene los campos CSV originales y agrega únicamente las tres referencias normalizadas', () => {
  const requiredHeaders = [
    'page', 'id', 'text', 'group', 'subgroup', 'sede', 'sede_id',
    'estructura_nivel_1', 'estructura_nivel_2',
    'estructura_nivel_3', 'estructura_nivel_4', 'estructura_org_id',
    'Tipo de documento normativo', 'tipo_documento_normativo_id',
    'código', 'versión', 'aprobado por', 'fecha de aprobación',
    'observaciones', 'description', 'icon', 'block', 'mode', 'type',
    'image_name', 'image_id', 'url_destination', 'target', 'order',
    'active'
  ];
  requiredHeaders.forEach(header => assert.ok(
    service.includes("'" + header + "'"),
    'Falta el encabezado ' + header
  ));
  assert.match(service, /structureLevelFields:\s*Object\.freeze\(\[[\s\S]*?'estructura_nivel_4'[\s\S]*?\]\)/);
  assert.match(service, /field: 'sede_id', after: 'sede'/);
  assert.match(service, /field: 'estructura_org_id', after: 'estructura_nivel_4'/);
  assert.match(service, /field: 'tipo_documento_normativo_id', after: 'Tipo de documento normativo'/);
  assert.match(service, /sheet\.insertColumnBefore\(column\.position\)/);
  assert.match(service, /nextHeaders\[statusIndex\] = 'active'/);
  assert.doesNotMatch(service, /['\"]published['\"]|['\"]local_id['\"]/);
  assert.match(service, /headerIndex\['Tipo de documento normativo'\]/);
  assert.match(service, /headerIndex\[field\]/);
  assert.match(service, /headerIndex\.sede/);
  assert.match(service, /image_id: existing \? _normativeText_\(existing\.raw\.image_id\)/);
});

test('protege migraciones estructurales con administrador global y prevalidación completa', () => {
  assert.match(service, /function assignNormativeDocumentTypeIds\(\)[\s\S]*?_normativeRequireGlobalAdministrator_\(\)/);
  assert.match(service, /function migrateNormativeDocumentsSchema\(\)[\s\S]*?_normativeRequireGlobalAdministrator_\(\)/);
  assert.match(service, /const failures = \[\]/);
  assert.ok(service.indexOf('if (failures.length)') < service.indexOf('SUNARPCore.runSourceWriteBatch'));
  assert.match(service, /SUNARPCore\.runSourceWriteBatch\(\[source\]/);
  assert.match(service, /statusRenamed: headers\.includes\('state'\)/);
  assert.match(service, /sheet\.getRange\(source\.headerRow \+ 1, headerIndex\.active \+ 1/);
  assert.match(service, /sheet\.getRange\(source\.headerRow \+ 1, headerIndex\.tipo_documento_normativo_id \+ 1/);
});

test('asigna IDs numéricos estables sin derivarlos de filas, posiciones ni nombres', () => {
  const start = service.indexOf('function assignNormativeDocumentTypeIds()');
  const end = service.indexOf('function _normativeResolveByIdOrName_', start);
  const fn = service.slice(start, end);
  assert.match(fn, /Number\.isSafeInteger\(id\)/);
  assert.match(fn, /maxId = Math\.max\(maxId, id\)/);
  assert.match(fn, /let nextId = maxId \+ 1/);
  assert.match(fn, /SUNARPCore\.updateRecord\(\s*source,\s*'name',\s*item\.name,\s*\{ id: item\.id \}/);
  assert.doesNotMatch(fn, /getRow\(|getRange\([^)]*row|rowIndex|toUpperCase\(\).*replace/);
});

test('active se normaliza como booleano y los documentos nuevos nacen activos', () => {
  assert.match(service, /function _normativeParseActive_\(value, label\)/);
  assert.match(service, /active: existing \? existing\.active : true/);
  assert.doesNotMatch(service, /canPublish|publicationNotice|publishNormativeDocument/);
  assert.doesNotMatch(pageScript, /normativeDocumentsPublicationNotice|label:\s*['"]Publicar['"]/);
  assert.match(pageScript, /createStatusAction\(\{[\s\S]*?active: record\.active === true/);
  assert.match(service, /function setNormativeDocumentStatus\(id, active\)/);
  assert.match(service, /DOCUMENTOS_NORMATIVOS_CAMBIAR_ESTADO/);
  assert.match(service, /SUNARPCore\.setRecordStatus\(/);
});

test('el alta crea active = TRUE y la edición conserva el estado existente', () => {
  const sandbox = vm.createContext({
    Utilities: { getUuid: () => 'uuid-new-document' },
    SUNARPCore: {
      authorizationIsRecordInScope: () => true
    }
  });
  vm.runInContext(service, sandbox, { filename: 'NormativeDocumentsService.js active' });

  const indexes = {
    siteById: new Map([['SEDE_1', { id: 'SEDE_1', name: 'Sede Central' }]]),
    typeById: new Map([['1', { id: 1, name: 'Directiva' }]]),
    structureById: new Map()
  };
  const context = { structures: [] };
  const authorization = { auth: {}, moduleId: 'MOD_DOC_NORMATIVOS' };
  const payload = {
    title: 'Directiva de prueba',
    siteId: 'SEDE_1',
    documentTypeId: 1,
    urlDestination: 'https://sunarp.gob.pe/documento.pdf',
    target: '_blank'
  };

  const created = sandbox._normativeBuildWriteRecord_(
    payload, context, indexes, authorization, null
  );
  assert.equal(created.active, true);

  const existing = {
    id: 'uuid-existing-document',
    raw: {
      id: 'uuid-existing-document', page: 'documentos-normativos-sunarp',
      group: 'Grupo conservado', subgroup: 'Subgrupo conservado',
      icon: 'gavel', block: 'hero', mode: 'grid', type: 'page',
      image_name: 'normativa.png', image_id: 'IMG_01',
      description: 'Descripción interna conservada',
      target: '_self', order: 25
    },
    active: false,
    siteId: 'SEDE_1',
    structureId: '',
    target: '_blank'
  };
  const updated = sandbox._normativeBuildWriteRecord_(
    payload, context, indexes, authorization, existing
  );
  assert.equal(updated.active, false);
  assert.equal(updated.group, 'Grupo conservado');
  assert.equal(updated.subgroup, 'Subgrupo conservado');
  assert.equal(updated.icon, 'gavel');
  assert.equal(updated.block, 'hero');
  assert.equal(updated.mode, 'grid');
  assert.equal(updated.type, 'page');
  assert.equal(updated.image_name, 'normativa.png');
  assert.equal(updated.image_id, 'IMG_01');
  assert.equal(updated.description, 'Descripción interna conservada');
  assert.equal(updated.target, '_self');
  assert.equal(updated.order, 25);
});

test('la migración coloca las referencias junto a sus campos relacionados', () => {
  const placements = service.slice(
    service.indexOf('const referencePlacements ='),
    service.indexOf('const before =', service.indexOf('const referencePlacements ='))
  );
  assert.match(placements, /field: 'sede_id', after: 'sede'/);
  assert.match(placements, /field: 'estructura_org_id', after: 'estructura_nivel_4'/);
  assert.match(placements, /field: 'tipo_documento_normativo_id', after: 'Tipo de documento normativo'/);
  assert.match(service, /columnsToInsert\.sort\(\(left, right\) => right\.position - left\.position\)/);
  assert.match(service, /sheet\.insertColumnBefore\(column\.position\)/);
  assert.doesNotMatch(service, /nextHeaders\.push\(field\)/);
});

test('verifica permiso y ámbito en servidor y usa exclusivamente las referencias canónicas', () => {
  ['DOCUMENTOS_NORMATIVOS_VER', 'DOCUMENTOS_NORMATIVOS_CREAR',
   'DOCUMENTOS_NORMATIVOS_EDITAR', 'DOCUMENTOS_NORMATIVOS_ELIMINAR']
    .forEach(code => assert.ok(service.includes(code)));
  assert.match(service, /_accessRequirePermission_\(/);
  assert.match(service, /_accessRunAudited_\(/);
  assert.match(service, /SUNARPCore\.authorizationIsRecordInScope\(/);
  assert.match(service, /recordOrganizationStructureId:\s*'estructura_org_id'/);
  assert.match(service, /recordSiteId:\s*'sede_id'/);
  assert.match(service, /SUNARPCore\.insertRecord\(/);
  assert.match(service, /SUNARPCore\.updateRecord\(/);
  assert.match(service, /SUNARPCore\.deleteRecord\(/);
  assert.match(service, /typeId: type\.id/);
  assert.match(service, /siteId: site\.id/);
  assert.match(service, /structureId: structure \? structure\.id/);
  assert.match(service, /resolveOrganizationPath\(/);
});

test('el servicio y la interfaz comparten un contrato versionado de datos iniciales', () => {
  assert.match(service, /contractVersion: 'NORMATIVE_DOCUMENTS_DATA_V2'/);
  assert.ok(service.includes("invalidContractFields.push('records[]')"));
  assert.ok(service.includes("invalidContractFields.push('sites[]')"));
  assert.ok(service.includes("invalidContractFields.push('types[]')"));
  assert.match(service, /hierarchy.roots/);
  assert.match(service, /hierarchy.nodes/);
  assert.match(pageScript, /contractVersion !== 'NORMATIVE_DOCUMENTS_DATA_V2'/);
  assert.match(service, /canChangeStatus: has\('CAMBIAR_ESTADO'\)/);
  assert.match(pageScript, /canChangeStatus !== 'boolean'/);
  assert.match(pageScript, /Campos incompatibles:/);
});
test('la interfaz consume componentes de SUNARP UI y la jerarquía preparada por Core', () => {
  [
    'createDataTable', 'createStatusAction', 'createField',
    'createButton', 'openModal', 'closeModal', 'confirmAction',
    'beginSectionLoading', 'notify'
  ].forEach(name => assert.ok(pageScript.includes('SUNARPUI.' + name)));
  assert.match(pageScript, /selectedNode\.children/);
  assert.doesNotMatch(pageScript, /parent_id|function buildHierarchy|function getDescendants/i);
  assert.match(pageScript, /rowActions:\s*actions/);
  assert.doesNotMatch(pageScript, /label:\s*['"]Publicar['"]/);
  assert.match(pageScript, /const ROUTE = 'normativa-administrativa'/);
  assert.match(view, /data-app-view="normativa-administrativa"/);
  assert.match(view, /normativeDocumentsFilters/);
  assert.match(view, /normativeDocumentsTable/);
  assert.match(index, /include\('NormativeDocumentsScripts'\)/);
  assert.match(views, /include\('ViewNormativeDocuments'\)/);
});


test('los selectores usan la denominación del tipo de estructura y comparten la barra de filtros', () => {
  const filtersStart = pageScript.indexOf('function appendFilterField(');
  const filtersEnd = pageScript.indexOf('function statusCell(record)', filtersStart);
  const filters = pageScript.slice(filtersStart, filtersEnd);
  assert.match(filters, /getHierarchyLabel\(nodes, level\)/);
  assert.match(filters, /tipo_estructura_name/);
  assert.match(filters, /Órgano o dependencia/);
  assert.match(filters, /Unidad o dependencia/);
  assert.doesNotMatch(filters, /Unidad orgánica · nivel/);
  assert.match(filters, /normativeDocumentsTypeFilter/);
  const sedeFilterIndex = filters.indexOf("'normativeDocumentsSedeFilter'");
  const hierarchyFilterCallIndex = filters.indexOf('    renderHierarchyFilters(container);');
  const typeFilterIndex = filters.indexOf("'normativeDocumentsTypeFilter'");
  assert.ok(sedeFilterIndex < hierarchyFilterCallIndex);
  assert.ok(hierarchyFilterCallIndex < typeFilterIndex);
  assert.match(filters, /renderHierarchyFilters\(container\)/);
  assert.doesNotMatch(filters, /normativeDocumentsHierarchyFilters/);
});

test('los filtros jerárquicos de Documentos normativos solo muestran rutas con documentos de la sede', () => {
  const start = pageScript.indexOf('function _normativeBuildHierarchySelectableIds_');
  const end = pageScript.indexOf('function renderHierarchyFilters(', start);
  assert.ok(start >= 0 && end > start);
  const helpers = pageScript.slice(start, end);
  const sandbox = vm.createContext({ Set, Map, Array, String });
  vm.runInContext(helpers, sandbox, { filename: 'NormativeDocumentsScripts.html hierarchy filters' });

  const comunicacion = {
    id: 'COMUNICACIONES', name: 'Comunicaciones', sede_id: 'ZR_II',
    ancestorIds: ['JEFATURA'], children: []
  };
  const jefatura = {
    id: 'JEFATURA', name: 'Jefatura Zonal', sede_id: 'ZR_II',
    ancestorIds: [], children: [comunicacion]
  };
  const catastro = {
    id: 'CATASTRO_A', name: 'Catastro', sede_id: 'ZR_II',
    ancestorIds: ['UNIDAD_REGISTRAL', 'AREA_REGISTRAL_A', 'OFICINA_A'], children: []
  };
  const oficina = {
    id: 'OFICINA_A', name: 'Oficina Registral A', sede_id: 'ZR_II',
    ancestorIds: ['UNIDAD_REGISTRAL', 'AREA_REGISTRAL_A'], children: [catastro]
  };
  const areaA = {
    id: 'AREA_REGISTRAL_A', name: 'Área Registral', sede_id: 'ZR_II',
    ancestorIds: ['UNIDAD_REGISTRAL'], children: [oficina]
  };
  const areaB = {
    id: 'AREA_REGISTRAL_B', name: 'Área Registral', sede_id: 'ZR_II',
    ancestorIds: ['UNIDAD_REGISTRAL'], children: []
  };
  const unidadRegistral = {
    id: 'UNIDAD_REGISTRAL', name: 'Unidad Registral', sede_id: 'ZR_II',
    ancestorIds: [], children: [areaA, areaB]
  };
  const catastroSinDocumento = {
    id: 'CATASTRO_SIN_DOCUMENTOS', name: 'Catastro', sede_id: 'ZR_II',
    ancestorIds: ['UNIDAD_REGISTRAL', 'AREA_REGISTRAL_B'], children: []
  };
  areaB.children.push(catastroSinDocumento);
  const otraSede = {
    id: 'OTRA_SEDE', name: 'Unidad ajena', sede_id: 'ZR_I',
    ancestorIds: [], children: []
  };
  const hierarchy = [
    jefatura, comunicacion, unidadRegistral, areaA, oficina, catastro,
    areaB, catastroSinDocumento, otraSede
  ];
  const records = [
    { siteId: 'ZR_II', structureId: 'COMUNICACIONES' },
    { siteId: 'ZR_II', structureId: 'CATASTRO_A' },
    { siteId: 'ZR_I', structureId: 'OTRA_SEDE' }
  ];

  const ids = sandbox._normativeBuildHierarchySelectableIds_(records, hierarchy, 'ZR_II');
  assert.deepEqual(Array.from(ids).sort(), [
    'AREA_REGISTRAL_A', 'CATASTRO_A', 'COMUNICACIONES',
    'JEFATURA', 'OFICINA_A', 'UNIDAD_REGISTRAL'
  ].sort());

  const firstLevel = sandbox._normativeGetSelectableHierarchyNodes_(
    [jefatura, unidadRegistral, otraSede],
    ids,
    'ZR_II'
  );
  assert.deepEqual(Array.from(firstLevel, node => node.id), ['JEFATURA', 'UNIDAD_REGISTRAL']);

  const nextLevel = sandbox._normativeGetSelectableHierarchyNodes_(
    unidadRegistral.children,
    ids,
    'ZR_II'
  );
  assert.deepEqual(Array.from(nextLevel, node => node.id), ['AREA_REGISTRAL_A']);

  const followingLevel = sandbox._normativeGetSelectableHierarchyNodes_(
    areaA.children,
    ids,
    'ZR_II'
  );
  assert.deepEqual(Array.from(followingLevel, node => node.id), ['OFICINA_A']);

  const finalLevel = sandbox._normativeGetSelectableHierarchyNodes_(
    oficina.children,
    ids,
    'ZR_II'
  );
  assert.deepEqual(Array.from(finalLevel, node => node.id), ['CATASTRO_A']);
  assert.equal(ids.has('CATASTRO_SIN_DOCUMENTOS'), false);
});

test('la tabla omite fecha, incorpora estado e historial y no expone metadatos técnicos', () => {
  const tableStart = pageScript.indexOf('function renderTable()');
  const tableEnd = pageScript.indexOf('function setPageActions()', tableStart);
  const table = pageScript.slice(tableStart, tableEnd);
  assert.match(table, /label: 'Historial'/);
  assert.match(table, /DOCUMENTO_NORMATIVO/);
  const statusStart = pageScript.indexOf('function statusCell(record)');
  const statusEnd = pageScript.indexOf('function renderTable()', statusStart);
  const status = pageScript.slice(statusStart, statusEnd);
  assert.match(status, /createStatusAction/);
  assert.doesNotMatch(status, /canChange:/);
  assert.doesNotMatch(table, /approvalDate|Fecha de aprobación/);

  const formStart = pageScript.indexOf('function openForm(record)');
  const formEnd = pageScript.indexOf('async function deleteRecord(record)', formStart);
  const form = pageScript.slice(formStart, formEnd);
  assert.match(form, /'Enlace del documento'/);
  assert.doesNotMatch(form, /Descripción|fields\.description|description:/);
  for (const technicalField of [
    "'group'", "'subgroup'", "'icon'", "'block'", "'mode'",
    "'presentationType'", "'imageName'", "'imageId'", "'target'", "'order'"
  ]) assert.equal(form.includes(technicalField), false, 'No debe aparecer ' + technicalField);
  assert.doesNotMatch(form, /Unidad orgánica · nivel/);
});


test('Documentos normativos no modifica acciones globales cuando otra página está activa', () => {
  const currentPageStart = pageScript.indexOf('function isCurrentPage()');
  const setActionsStart = pageScript.indexOf('function setPageActions()', currentPageStart);
  const clearActionsStart = pageScript.indexOf('function clearPageActions()', setActionsStart);
  const nextFunctionStart = pageScript.indexOf('function findHierarchyNode(', clearActionsStart);

  assert.ok(currentPageStart >= 0 && setActionsStart > currentPageStart);
  assert.ok(clearActionsStart > setActionsStart && nextFunctionStart > clearActionsStart);

  const currentPage = pageScript.slice(currentPageStart, setActionsStart);
  const setActions = pageScript.slice(setActionsStart, clearActionsStart);
  const clearActions = pageScript.slice(clearActionsStart, nextFunctionStart);

  assert.match(currentPage, /active\.dataset\.navRoute === ROUTE/);
  assert.match(setActions, /if \(!isCurrentPage\(\)\) return/);
  assert.match(clearActions, /if \(!isCurrentPage\(\)\)\s*\{\s*state\.pageActionsActive = false;\s*return;/);
  assert.match(clearActions, /SUNARPUI\.clearPageActions\(\)/);
});

test('la carga inicial reintenta una respuesta nula del primer RPC sin exigir salir y volver a entrar', () => {
  assert.match(pageScript, /function requestInitialData\(\)/);
  assert.match(pageScript, /rpc\('getNormativeDocumentsData'\)\.then\(data => \{/);
  assert.match(pageScript, /El primer intento devolvió una respuesta vacía/);
  assert.match(pageScript, /window\.setTimeout\(resolve, 250\)/);
  assert.match(pageScript, /state\.loadPromise = requestInitialData\(\)/);
  assert.match(pageScript, /respuesta vacía en dos intentos/);
});
test('la fecha de aprobación se normaliza para input date y no conserva la hora UTC', () => {
  const sandbox = vm.createContext({
    Utilities: { formatDate: () => '2022-01-28' },
    Session: { getScriptTimeZone: () => 'America/Lima' }
  });
  vm.runInContext(service, sandbox, { filename: 'NormativeDocumentsService.js date' });
  assert.equal(sandbox._normativeNormalizeDate_('2022-01-28T05:00:00.000Z'), '2022-01-28');
  assert.equal(sandbox._normativeNormalizeDate_('2022-01-28'), '2022-01-28');
});

test('el historial reconoce DOCUMENTO_NORMATIVO y conserva el control AUDITORIA_VER', () => {
  assert.match(accessService, /DOCUMENTO_NORMATIVO:\s*\['DOCUMENTO_NORMATIVO'\]/);
  const start = accessService.indexOf('function getAccessEntityHistory(payload)');
  const end = accessService.indexOf('const source = _accessSecuritySource_', start);
  const history = accessService.slice(start, end);
  assert.match(history, /_accessRequirePermission_\('AUDITORIA_VER'\)/);
});
test('reutiliza la ruta y la jerarquía existente de Normativa administrativa sin duplicar el menú', () => {
  const start = appSource.indexOf('function _mergeNormativeDocumentsNavigationItems_');
  const end = appSource.indexOf('function getNavigationItems_(', start);
  assert.ok(start >= 0 && end > start);
  const sandbox = vm.createContext({});
  vm.runInContext(appSource.slice(start, end), sandbox, { filename: 'Código.js navigation' });

  const result = sandbox._mergeNormativeDocumentsNavigationItems_([
    { id: 'CONTENIDOS', parentId: '', label: 'Gestión de contenidos', route: '', order: 1 },
    { id: 'NORMATIVA', parentId: 'CONTENIDOS', label: 'Normativa', route: '', order: 3 },
    {
      id: 'NORMATIVA_ADMIN',
      parentId: 'NORMATIVA',
      label: 'Normativa administrativa emitida por la SUNARP',
      description: 'Administración de la normativa administrativa institucional.',
      route: 'normativa-administrativa',
      order: 4,
      permissionCode: ''
    },
    { id: 'SISTEMAS_GESTION', parentId: 'CONTENIDOS', label: 'Sistemas de gestión', route: 'sistemas-gestion', order: 5 }
  ]);

  const item = result.find(candidate => candidate.route === 'normativa-administrativa');
  assert.ok(item);
  assert.equal(item.id, 'NORMATIVA_ADMIN');
  assert.equal(item.parentId, 'NORMATIVA');
  assert.equal(item.label, 'Normativa administrativa emitida por la SUNARP');
  assert.equal(item.permissionCode, 'DOCUMENTOS_NORMATIVOS_VER');
  assert.equal(result.filter(candidate => candidate.route === 'normativa-administrativa').length, 1);
  assert.equal(result.some(candidate => candidate.route === 'documentos-normativos'), false);
  assert.equal(result.find(candidate => candidate.id === 'NORMATIVA').parentId, 'CONTENIDOS');
});
test('la migración resuelve nombres heredados a referencias canónicas y normaliza el estado', () => {
  const sandbox = vm.createContext({
    SUNARPCore: {
      resolveOrganizationPath(records, siteId, names) {
        assert.equal(siteId, 'SEDE_1');
        assert.deepEqual(Array.from(names), ['Gerencia General', 'Unidad de Contratos']);
        return {
          id: 'ORG_2',
          pathParts: ['Gerencia General', 'Unidad de Contratos']
        };
      }
    }
  });
  vm.runInContext(service, sandbox, { filename: 'NormativeDocumentsService.js' });

  assert.equal(sandbox._normativeParseMigrationActive_('Activo'), true);
  assert.equal(sandbox._normativeParseMigrationActive_('Inactivo'), false);
  assert.equal(sandbox._normativeParseMigrationActive_('TRUE'), true);
  assert.equal(sandbox._normativeParseMigrationActive_('FALSE'), false);
  assert.throws(() => sandbox._normativeParseMigrationActive_('Borrador'), /no reconocido/);

  const indexes = {
    typeById: new Map([['12', { id: 12, name: 'Directiva' }]]),
    typeNames: new Map([['Directiva', { id: 12, name: 'Directiva' }]]),
    siteById: new Map([['SEDE_1', { id: 'SEDE_1', name: 'Sede Central' }]]),
    siteNames: new Map([['Sede Central', { id: 'SEDE_1', name: 'Sede Central' }]]),
    structureById: new Map(),
    structureRecords: [],
    sites: [{ id: 'SEDE_1', name: 'Sede Central' }]
  };
  const migrated = sandbox._normativeResolveMigrationRecord_({
    id: 'uuid-doc-1',
    state: 'Activo',
    sede: 'Sede Central',
    'Tipo de documento normativo': 'Directiva',
    estructura_nivel_1: 'Gerencia General',
    estructura_nivel_2: 'Unidad de Contratos',
    estructura_nivel_3: '',
    estructura_nivel_4: ''
  }, ['state', 'sede', 'Tipo de documento normativo'], indexes);

  assert.equal(migrated.active, true);
  assert.equal(migrated.typeId, 12);
  assert.equal(migrated.siteId, 'SEDE_1');
  assert.equal(migrated.structureId, 'ORG_2');
  assert.deepEqual(Array.from(migrated.pathParts), [
    'Gerencia General', 'Unidad de Contratos'
  ]);
});

test('el recorte por ámbitos conserva niveles padre-hijo cuando ambos están autorizados', () => {
  const sandbox = vm.createContext({});
  vm.runInContext(service, sandbox, { filename: 'NormativeDocumentsService.js hierarchy roots' });
  vm.runInContext(coreHierarchy, sandbox, { filename: 'CoreOrganizationHierarchy.js hierarchy roots' });

  const structures = [
    { id: 'ROOT_A', name: 'Raíz A', parent_id: '', sede_id: 'SEDE_1', order: 1 },
    { id: 'CHILD_A', name: 'Hija A', parent_id: 'ROOT_A', sede_id: 'SEDE_1', order: 1 },
    { id: 'GRANDCHILD_A', name: 'Nieta A', parent_id: 'CHILD_A', sede_id: 'SEDE_1', order: 1 },
    { id: 'SCOPE_B', name: 'Ámbito B', parent_id: 'OUTSIDE_B', sede_id: 'SEDE_1', order: 2 }
  ];
  const scopes = [
    { type: 'ESTRUCTURA_ORG', referenceId: 'ROOT_A', includeDescendants: true },
    { type: 'ESTRUCTURA_ORG', referenceId: 'CHILD_A', includeDescendants: true },
    { type: 'ESTRUCTURA_ORG', referenceId: 'GRANDCHILD_A', includeDescendants: false },
    { type: 'ESTRUCTURA_ORG', referenceId: 'SCOPE_B', includeDescendants: true }
  ];

  const rootIds = sandbox._normativeGetHierarchyPresentationRootIds_(scopes, structures);
  assert.deepEqual(Array.from(rootIds), ['SCOPE_B']);

  const hierarchy = sandbox.buildOrganizationHierarchy(structures, {
    sites: [{ id: 'SEDE_1', name: 'Sede 1' }],
    rootIds
  });
  const rootA = hierarchy.roots.find(node => node.id === 'ROOT_A');
  assert.ok(rootA);
  assert.deepEqual(Array.from(rootA.children, node => node.id), ['CHILD_A']);
  assert.deepEqual(Array.from(rootA.children[0].children, node => node.id), ['GRANDCHILD_A']);
  assert.equal(hierarchy.roots.some(node =>
    ['CHILD_A', 'GRANDCHILD_A'].includes(node.id)
  ), false);
  assert.ok(hierarchy.roots.some(node => node.id === 'SCOPE_B'));
});

test('resuelve tipos de ámbito por entidad de referencia igual que Core', () => {
  const sandbox = vm.createContext({});
  vm.runInContext(service, sandbox, { filename: 'NormativeDocumentsService.js scopes' });
  const authorization = {
    moduleId: 'MOD_DOC_NORMATIVOS',
    auth: {
      moduleAccess: [{
        modulo_id: 'MOD_DOC_NORMATIVOS',
        scopes: [
          {
            tipo_ambito_id: 'TIPO_ESTRUCTURA_ESPECIAL',
            entidad_referencia: 'ESTRUCTURA_ORG',
            referencia_id: 'ORG_1',
            incluir_descendientes: 'SI'
          },
          {
            tipo_ambito_id: 'TIPO_SEDE_ESPECIAL',
            entidad_referencia: 'SEDE',
            referencia_id: 'SEDE_1',
            incluir_descendientes: false
          },
          {
            tipo_ambito_id: 'TOTAL',
            entidad_referencia: 'NINGUNA',
            referencia_id: ''
          },
          {
            tipo_ambito_id: 'TIPO_LOCAL_ESPECIAL',
            entidad_referencia: 'LOCAL',
            referencia_id: 'LOCAL_1'
          }
        ]
      }]
    }
  };
  const scopes = sandbox._normativeGetScopes_(authorization);
  assert.deepEqual(Array.from(scopes, scope => [
    scope.type, scope.referenceId, scope.includeDescendants
  ]), [
    ['ESTRUCTURA_ORG', 'ORG_1', true],
    ['SEDE', 'SEDE_1', false],
    ['TOTAL', '', false],
    ['LOCAL', 'LOCAL_1', false]
  ]);
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const serviceSource = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/SiteOrganizationMaintenanceService.js'),
  'utf8'
);
const coreHierarchySource = fs.readFileSync(
  path.join(root, 'Backend/SUNARP Core/CoreOrganizationHierarchy.js'),
  'utf8'
);
const uiSource = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/SiteOrganizationMaintenanceScripts.html'),
  'utf8'
);
const viewMaintenanceSource = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/ViewMantenimientos.html'),
  'utf8'
);
const geographicSource = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/GeographicMaintenanceScripts.html'),
  'utf8'
);
const indexSource = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/Index.html'),
  'utf8'
);
const accessServiceSource = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/AccessManagementService.js'),
  'utf8'
);
const contractSource = fs.readFileSync(
  path.join(root, 'Documentacion/Contrato de datos - Global parameters.md'),
  'utf8'
);
const appScriptManifest = JSON.parse(fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/appsscript.json'),
  'utf8'
));

function makeFixture(options) {
  options = options || {};
  const rows = {
    sede: (options.sede || [
      { id: 'SEDE_CENTRAL', name: 'Sede Central' },
      { id: 'ZR_I', name: 'Zona Registral n.° I' }
    ]).map(item => ({ ...item })),
    tipos_local: (options.tipos_local || [
      { id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio administrativo', active: true },
      { id: 'SEDE_ZONAL', name: 'Sede zonal', active: true },
      { id: 'OFICINA_REGISTRAL', name: 'Oficina Registral', active: true },
      { id: 'OFICINA_RECEPTORA', name: 'Oficina Receptora', active: true }
    ]).map(item => ({ ...item })),
    locales: (options.locales || [
      { id: 'SC_PRIMAVERA', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio administrativo Primavera', parent_id: '', order: '', active: true },
      { id: 'SC_PARDO', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio administrativo Pardo', parent_id: '', order: '', active: true },
      { id: 'ZR_I_PIURA', sede_id: 'ZR_I', tipo_local_id: 'SEDE_ZONAL', name: 'Oficina Registral de Piura - Sede Principal', parent_id: '', order: '', active: true }
    ]).map(item => ({ ...item })),
    tipos_estructura: (options.tipos_estructura || [
      { id: 'SUPERINTENDENCIA', name: 'Superintendencia', active: true },
      { id: 'ORGANO', name: 'Órgano', active: true },
      { id: 'GERENCIA', name: 'Gerencia', active: true },
      { id: 'DIRECCION', name: 'Dirección', active: true },
      { id: 'UNIDAD_FUNCIONAL', name: 'Unidad Funcional', active: true },
      { id: 'SERVICIO', name: 'Servicio', active: true }
    ]).map(item => ({ ...item })),
    estructura_org: (options.estructura_org || [
      { id: 'SC_GERENCIA_GENERAL', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'GERENCIA', name: 'Gerencia General', order: 3, active: true },
      { id: 'SC_UF_INTEGRIDAD', sede_id: 'SEDE_CENTRAL', parent_id: 'SC_GERENCIA_GENERAL', tipo_estructura_id: 'UNIDAD_FUNCIONAL', name: 'Unidad Funcional de Integridad Institucional', order: 4, active: true },
      { id: 'ZR_I_JEFATURA', sede_id: 'ZR_I', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Jefatura Zonal', order: 1, active: true }
    ]).map(item => ({ ...item })),
    estructura_local: (options.estructura_local || [
      { id: 'EL_SC_UF_INTEGRIDAD', estructura_id: 'SC_UF_INTEGRIDAD', local_id: 'SC_PRIMAVERA', referencia: '5.° piso', active: true }
    ]).map(item => ({ ...item })),
    asignaciones: (options.asignaciones || []).map(item => ({ ...item }))
  };

  const audit = [];
  const writes = [];
  const batches = [];
  const cacheReads = [];
  const syncRequests = [];
  const cache = new Map();
  let syncRequestNumber = 0;
  const syncReceiver = options.syncReceiver === true
    ? {
        sincronizarEstructuraDesdeGlobalParameters(request) {
          syncRequests.push(JSON.parse(JSON.stringify(request)));
          if (options.syncFailure === true) {
            return { success: false, message: 'Fallo simulado del receptor de Información de personal.' };
          }
          return { success: true, message: 'Sincronización simulada completada.' };
        }
      }
    : undefined;
  let globalScope = options.globalScope !== false;
  const permissions = new Set(options.allowedPermissions || [
    'MANTENIMIENTOS_VER',
    'MANTENIMIENTOS_CREAR',
    'MANTENIMIENTOS_EDITAR',
    'MANTENIMIENTOS_CAMBIAR_ESTADO',
    'MANTENIMIENTOS_ELIMINAR'
  ]);
  const auth = {
    authenticated: true,
    personaId: 'PER_TEST',
    email: 'prueba@sunarp.gob.pe',
    moduleAccess: [{
      modulo_id: 'MOD_MANTENIMIENTOS',
      scopes: [{ tipo_ambito_id: 'TOTAL', referencia_id: '' }]
    }]
  };

  const core = {
    getOrBuildCachedValue(key, sources, builder, ttl) {
      cacheReads.push({
        key,
        sources: Array.from(sources, source => source.sheetName),
        ttl
      });
      if (cache.has(key)) return { value: cache.get(key), cacheHit: true, cacheStored: true };
      const value = builder();
      cache.set(key, value);
      return { value, cacheHit: false, cacheStored: true };
    },
    listRecordsFromSources(requests) {
      batches.push(requests.map(request => ({
        key: request.key,
        sheetName: request.source.sheetName,
        sourceId: request.source.spreadsheetId,
        valueMode: request.valueMode,
        requiredHeaders: Array.from(request.requiredHeaders)
      })));
      const result = {};
      requests.forEach(request => {
        const sheet = request.source.sheetName;
        assert.ok(Object.prototype.hasOwnProperty.call(rows, sheet), 'La lectura debe utilizar una pestaña física conocida.');
        assert.equal(request.valueMode, 'display');
        request.requiredHeaders.forEach(field => {
          rows[sheet].forEach(record => {
            assert.ok(Object.prototype.hasOwnProperty.call(record, field), 'El fixture debe conservar los encabezados físicos.');
          });
        });
        result[request.key] = rows[sheet].map(record => ({ ...record }));
      });
      return result;
    },
    authorizationHasPermission(_context, code, moduleId) {
      return moduleId === 'MOD_MANTENIMIENTOS' && permissions.has(code);
    },
    authorizationIsRecordInScope() {
      return globalScope;
    },
    findRecordsByFields(source, filters, config) {
      const sheet = source.sheetName;
      assert.equal(source.spreadsheetId, 'DIRECTORY_TEST', 'Las referencias operativas deben consultarse en DIRECTORY.');
      assert.ok(Object.prototype.hasOwnProperty.call(rows, sheet));
      const field = config.searchField;
      const expected = Array.isArray(filters[field]) ? filters[field] : [filters[field]];
      const matches = rows[sheet].filter(record =>
        expected.some(value => String(record[field] ?? '').trim() === String(value).trim())
      );
      return { records: matches.map(record => ({ ...record })), total: matches.length };
    },
    insertRecord(source, record, config) {
      const sheet = source.sheetName;
      const key = config && config.idField || 'id';
      assert.equal(source.spreadsheetId, 'MASTER_DATA_TEST', 'Las altas maestras deben dirigirse a MASTER_DATA.');
      assert.ok(Object.prototype.hasOwnProperty.call(rows, sheet));
      assert.equal(rows[sheet].some(item => String(item[key]) === String(record[key])), false);
      rows[sheet].push({ ...record });
      writes.push({ method: 'insertRecord', source: source.spreadsheetId, sheet, record: { ...record }, config });
      cache.clear();
      return { success: true, message: 'Registro insertado correctamente.' };
    },
    updateRecord(source, idField, id, updates) {
      const sheet = source.sheetName;
      assert.equal(source.spreadsheetId, 'MASTER_DATA_TEST', 'Las actualizaciones maestras deben dirigirse a MASTER_DATA.');
      const record = rows[sheet].find(item => String(item[idField]) === String(id));
      assert.ok(record, 'El registro a actualizar debe existir.');
      Object.assign(record, updates);
      writes.push({ method: 'updateRecord', source: source.spreadsheetId, sheet, id, updates: { ...updates } });
      cache.clear();
      return { success: true, message: 'Registro actualizado correctamente.' };
    },
    updateRecordsByIdBatch(source, idField, changes) {
      const sheet = source.sheetName;
      assert.equal(source.spreadsheetId, 'MASTER_DATA_TEST', 'La reorganización debe usar la fuente maestra.');
      assert.ok(sheet === 'estructura_org' || sheet === 'locales', 'El lote solo puede reorganizar estructura_org o locales.');
      const matched = changes.map(change => {
        const record = rows[sheet].find(item => String(item[idField]) === String(change.id));
        assert.ok(record, 'Todos los registros del lote deben existir antes de escribir.');
        return { record, change };
      });
      matched.forEach(({ record, change }) => Object.assign(record, change.updates));
      writes.push({
        method: 'updateRecordsByIdBatch',
        source: source.spreadsheetId,
        sheet,
        changes: changes.map(item => ({ id: item.id, updates: { ...item.updates } }))
      });
      cache.clear();
      return { success: true, updated: changes.length, ids: changes.map(item => item.id) };
    },
    setRecordStatus(source, idField, id, statusField, statusValue, options) {
      return this.updateRecord(source, idField, id, { [statusField]: statusValue }, options);
    },
    deleteRecord(source, idField, id) {
      const sheet = source.sheetName;
      assert.equal(source.spreadsheetId, 'MASTER_DATA_TEST');
      const index = rows[sheet].findIndex(item => String(item[idField]) === String(id));
      assert.notEqual(index, -1);
      rows[sheet].splice(index, 1);
      writes.push({ method: 'deleteRecord', source: source.spreadsheetId, sheet, id });
      cache.clear();
      return { success: true };
    }
  };

  const sandbox = {
    console,
    Utilities: {
      getUuid: () => 'SYNC_TEST_' + (++syncRequestNumber),
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest(_algorithm, value) {
        return Array.from(crypto.createHash('sha256').update(String(value), 'utf8').digest());
      },
      base64Encode(bytes) {
        return Buffer.from(bytes.map(value => value < 0 ? value + 256 : value)).toString('base64');
      }
    },
    INFORMACION_PERSONAL_RECEIVER: syncReceiver,
    SUNARPCore: core,
    getIntranetDataSource(sourceKey, sheetName, headerRow) {
      assert.ok(sourceKey === 'MASTER_DATA' || sourceKey === 'DIRECTORY');
      assert.equal(headerRow, 1);
      return { spreadsheetId: sourceKey + '_TEST', sheetName };
    },
    _accessRequirePermission_(code, moduleCode) {
      assert.equal(moduleCode, 'MANTENIMIENTOS');
      if (!permissions.has(code)) throw new Error('Permiso denegado: ' + code);
      return auth;
    },
    _accessResolveModuleId_(_context, moduleCode) {
      assert.equal(moduleCode, 'MANTENIMIENTOS');
      return 'MOD_MANTENIMIENTOS';
    },
    _accessGetModuleAccess_(_context, moduleId) {
      return auth.moduleAccess.find(item => item.modulo_id === moduleId) || null;
    },
    _accessWriteAudit_(_context, event) {
      audit.push({ ...event });
    },
    _accessRunAudited_(_context, event, callback) {
      try {
        const outcome = callback();
        const value = outcome && Object.prototype.hasOwnProperty.call(outcome, 'value')
          ? outcome.value
          : outcome;
        audit.push({
          ...event,
          resultado: 'OK',
          datos_despues: outcome && outcome.auditAfter !== undefined ? outcome.auditAfter : null
        });
        return value;
      } catch (error) {
        audit.push({ ...event, resultado: 'ERROR', detalle: event.detalle + ' | ' + error.message });
        throw error;
      }
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(coreHierarchySource, sandbox, { filename: 'CoreOrganizationHierarchy.js' });
  core.buildOrganizationHierarchy = sandbox.buildOrganizationHierarchy;
  vm.runInContext(serviceSource, sandbox, { filename: 'SiteOrganizationMaintenanceService.js' });
  return {
    sandbox,
    rows,
    audit,
    writes,
    batches,
    cacheReads,
    syncRequests,
    call(expression) {
      return vm.runInContext(expression, sandbox);
    },
    setGlobalScope(value) {
      globalScope = value;
    }
  };
}

test('registra la biblioteca real de Información de personal en el manifiesto del Gestor', () => {
  const receiver = appScriptManifest.dependencies.libraries.find(
    library => library.userSymbol === 'INFORMACION_PERSONAL_RECEIVER'
  );
  assert.ok(receiver, 'El Gestor debe declarar la biblioteca receptora.');
  assert.equal(
    receiver.libraryId,
    '1D40Ire9lkpkvHHR6O3QQ3uBYUb6DS-NbDigldgXGpUkbRoLBeDCzzjnk'
  );
  assert.equal(receiver.version, '0');
  assert.equal(receiver.developmentMode, true);
});

test('carga los cinco catálogos y estructura_local en un solo lote cacheado de Core', () => {
  const fixture = makeFixture();
  const first = fixture.call('getSiteOrganizationMaintenanceData()');
  const second = fixture.call('getSiteOrganizationMaintenanceData()');

  assert.equal(
    Object.keys(first.entities).join('|'),
    'sede|tipos_local|locales|tipos_estructura|estructura_org'
  );
  assert.deepEqual(
    fixture.batches[0].map(item => item.sheetName).join('|'),
    'sede|tipos_local|locales|tipos_estructura|estructura_org|estructura_local'
  );
  assert.equal(fixture.batches.length, 1);
  assert.equal(fixture.cacheReads.length, 2);
  assert.equal(fixture.cacheReads[0].ttl, 300);
  assert.ok(fixture.batches[0].every(item => item.valueMode === 'display'));
  assert.equal(Object.prototype.hasOwnProperty.call(first.entities, 'estructura_local'), false);
  assert.equal(second.catalogs.estructura_local.length, 1);
});

test('respeta los encabezados y la ausencia de active en sede', () => {
  const fixture = makeFixture();
  const data = fixture.call('getSiteOrganizationMaintenanceData()');
  assert.equal(data.entities.sede.hasActive, false);
  assert.deepEqual(
    Object.keys(data.catalogs.sede[0]),
    ['id', 'name']
  );
  assert.deepEqual(
    Object.keys(data.catalogs.tipos_local[0]),
    ['id', 'name', 'active']
  );
  assert.deepEqual(
    Object.keys(data.catalogs.locales[0]),
    ['id', 'sede_id', 'tipo_local_id', 'name', 'parent_id', 'order', 'active']
  );
});

test('genera códigos previsibles según sede, tipo y nombre, sin modificar claves existentes', () => {
  const fixture = makeFixture();
  assert.equal(
    fixture.call("_somGenerateIdentifier_('sede',{name:'Sede Central'},_somLoadCatalogs_())"),
    'SEDE_CENTRAL_2'
  );
  assert.equal(
    fixture.call("_somGenerateIdentifier_('sede',{name:'Zona Registral n.° II'},_somLoadCatalogs_())"),
    'ZR_II'
  );
  assert.equal(
    fixture.call("_somGenerateIdentifier_('sede',{name:'Sede Sur'},_somLoadCatalogs_())"),
    'SEDE_SUR'
  );
  assert.equal(
    fixture.call("_somGenerateIdentifier_('tipos_local',{name:'Oficina Receptora'},_somLoadCatalogs_())"),
    'OFICINA_RECEPTORA_2'
  );
  assert.equal(
    fixture.call("_somGenerateIdentifier_('locales',{name:'Oficina Registral de Talara - Sede Principal',sede_id:'ZR_I',tipo_local_id:'SEDE_ZONAL'},_somLoadCatalogs_())"),
    'ZR_I_TALARA'
  );
  assert.equal(
    fixture.call("_somGenerateIdentifier_('estructura_org',{name:'Unidad Funcional de Administración',sede_id:'SEDE_CENTRAL'},_somLoadCatalogs_())"),
    'SC_UF_ADMINISTRACION'
  );
});

test('crea sedes y tipos sin columnas inventadas, y crea locales y estructuras activos por defecto', () => {
  const fixture = makeFixture({ syncReceiver: true });
  const cases = [
    {
      payload: { entity: 'sede', action: 'create', id: 'SEDE_SUR', name: 'Sede Sur' },
      expected: { id: 'SEDE_SUR', name: 'Sede Sur' },
      sheet: 'sede'
    },
    {
      payload: { entity: 'tipos_local', action: 'create', id: 'OFICINA_RECEPTORA_NUEVA', name: 'Oficina Receptora Nueva' },
      expected: { id: 'OFICINA_RECEPTORA_NUEVA', name: 'Oficina Receptora Nueva', active: true },
      sheet: 'tipos_local'
    },
    {
      payload: {
        entity: 'locales', action: 'create', id: 'ZR_I_TALARA',
        name: 'Oficina Registral de Talara - Sede Principal',
        sede_id: 'ZR_I', tipo_local_id: 'SEDE_ZONAL', parent_id: '', order: ''
      },
      expected: {
        id: 'ZR_I_TALARA', sede_id: 'ZR_I', tipo_local_id: 'SEDE_ZONAL',
        name: 'Oficina Registral de Talara - Sede Principal',
        parent_id: '', order: '', active: true
      },
      sheet: 'locales'
    },
    {
      payload: {
        entity: 'estructura_org', action: 'create', id: 'SC_UF_ADMINISTRACION',
        name: 'Unidad Funcional de Administración',
        sede_id: 'SEDE_CENTRAL', tipo_estructura_id: 'UNIDAD_FUNCIONAL',
        parent_id: 'SC_GERENCIA_GENERAL', order: ''
      },
      expected: {
        id: 'SC_UF_ADMINISTRACION', sede_id: 'SEDE_CENTRAL',
        tipo_estructura_id: 'UNIDAD_FUNCIONAL',
        name: 'Unidad Funcional de Administración',
        parent_id: 'SC_GERENCIA_GENERAL', order: '', active: true
      },
      sheet: 'estructura_org'
    }
  ];

  cases.forEach(item => {
    fixture.call('saveSiteOrganizationMaintenanceRecord(' + JSON.stringify(item.payload) + ')');
    assert.deepEqual(
      fixture.rows[item.sheet].find(record => record.id === item.expected.id),
      item.expected
    );
  });
  assert.equal(fixture.writes.length, 4);
  assert.ok(fixture.writes.every(item => item.source === 'MASTER_DATA_TEST'));
  assert.equal(fixture.syncRequests.length, 1, 'Solo la escritura de estructura_org debe solicitar sincronización.');
  assert.equal(fixture.syncRequests[0].origin, 'GLOBAL_PARAMETERS');
  assert.equal(fixture.syncRequests[0].entity, 'estructura_org');
  assert.equal(fixture.syncRequests[0].operation, 'CREATE');
  assert.deepEqual(fixture.syncRequests[0].recordIds, ['SC_UF_ADMINISTRACION']);
  assert.equal(fixture.syncRequests[0].expectedStructureSnapshot, undefined);
});

test('rechaza identificadores manuales que no correspondan al generador del servidor', () => {
  const fixture = makeFixture();
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'sede',action:'create',id:'CODIGO_MANUAL',name:'Sede Sur'})"),
    /código generado cambió/
  );
  assert.equal(fixture.writes.length, 0);
});

test('valida relaciones de sede, tipo y padre para locales', () => {
  const fixture = makeFixture();
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'locales',action:'create',id:'ZR_I_TALARA',name:'Oficina Registral de Talara',sede_id:'ZR_NO_EXISTE',tipo_local_id:'SEDE_ZONAL',parent_id:'',order:''})"),
    /Selecciona una sede existente/
  );
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'locales',action:'create',id:'ZR_I_TALARA',name:'Oficina Registral de Talara',sede_id:'ZR_I',tipo_local_id:'TIPO_INEXISTENTE',parent_id:'',order:''})"),
    /referencia seleccionada.*no existe/
  );
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'locales',action:'edit',id:'SC_PRIMAVERA',name:'Edificio administrativo Primavera',sede_id:'SEDE_CENTRAL',tipo_local_id:'EDIFICIO_ADMINISTRATIVO',parent_id:'ZR_I_PIURA',order:''})"),
    /misma sede/
  );
  assert.equal(fixture.writes.length, 0);
});

test('impide ciclos jerárquicos al modificar locales', () => {
  const fixture = makeFixture({
    locales: [
      { id: 'SC_PARENT', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Local padre', parent_id: '', order: 1, active: true },
      { id: 'SC_CHILD', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Local hijo', parent_id: 'SC_PARENT', order: 2, active: true }
    ]
  });
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'locales',action:'edit',id:'SC_PARENT',name:'Local padre',sede_id:'SEDE_CENTRAL',tipo_local_id:'EDIFICIO_ADMINISTRATIVO',parent_id:'SC_CHILD',order:1})"),
    /generaría un ciclo/
  );
  assert.equal(fixture.writes.length, 0);
});

test('no permite asociar un local nuevo a un local padre inactivo', () => {
  const fixture = makeFixture({
    locales: [
      { id: 'ZR_I_PADRE', sede_id: 'ZR_I', tipo_local_id: 'SEDE_ZONAL', name: 'Sede zonal desactivada', parent_id: '', order: 1, active: false }
    ],
    estructura_local: []
  });
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'locales',action:'create',id:'ZR_I_ILO',name:'Oficina Registral de Ilo',sede_id:'ZR_I',tipo_local_id:'SEDE_ZONAL',parent_id:'ZR_I_PADRE',order:2})"),
    /elemento padre inactivo/
  );
  assert.equal(fixture.writes.length, 0);
});

test('valida sede, tipo y jerarquía de estructura orgánica', () => {
  const fixture = makeFixture();
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'estructura_org',action:'create',id:'SC_NUEVA_UNIDAD',name:'Nueva unidad',sede_id:'SEDE_CENTRAL',tipo_estructura_id:'TIPO_INEXISTENTE',parent_id:'',order:1})"),
    /referencia seleccionada.*no existe/
  );
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'estructura_org',action:'edit',id:'SC_GERENCIA_GENERAL',name:'Gerencia General',sede_id:'SEDE_CENTRAL',tipo_estructura_id:'GERENCIA',parent_id:'ZR_I_JEFATURA',order:3})"),
    /misma sede/
  );
  assert.equal(fixture.writes.length, 0);
});

test('rechaza cambiar la sede de un local o estructura ya registrada', () => {
  const fixture = makeFixture();
  assert.throws(
    () => fixture.call("saveSiteOrganizationMaintenanceRecord({entity:'locales',action:'edit',id:'SC_PARDO',name:'Edificio administrativo Pardo',sede_id:'ZR_I',tipo_local_id:'EDIFICIO_ADMINISTRATIVO',parent_id:'',order:''})"),
    /sede de un registro existente no se puede cambiar/
  );
  assert.equal(fixture.writes.length, 0);
});

test('order es opcional y, cuando se indica, debe ser entero positivo', () => {
  const fixture = makeFixture();
  assert.equal(fixture.call("_somParseOrder_('')"), '');
  assert.equal(fixture.call("_somParseOrder_('4')"), 4);
  assert.throws(() => fixture.call("_somParseOrder_('1.5')"), /número entero/);
  assert.throws(() => fixture.call("_somParseOrder_('0')"), /número entero/);
});

test('protege la eliminación de sedes y tipos con referencias existentes', () => {
  const fixture = makeFixture();
  assert.throws(
    () => fixture.call("deleteSiteOrganizationMaintenanceRecord('sede','SEDE_CENTRAL')"),
    /tiene locales asociados|tiene estructuras orgánicas asociadas/
  );
  assert.throws(
    () => fixture.call("deleteSiteOrganizationMaintenanceRecord('tipos_local','EDIFICIO_ADMINISTRATIVO')"),
    /utilizado por uno o más locales/
  );
  assert.throws(
    () => fixture.call("deleteSiteOrganizationMaintenanceRecord('tipos_estructura','GERENCIA')"),
    /utilizado por una o más estructuras orgánicas/
  );
  assert.equal(fixture.writes.length, 0);
});

test('protege la eliminación de locales con hijos y con relación estructura_local', () => {
  const child = makeFixture({
    locales: [
      { id: 'SC_PARENT', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Local padre', parent_id: '', order: 1, active: true },
      { id: 'SC_CHILD', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'OFICINA_REGISTRAL', name: 'Local hijo', parent_id: 'SC_PARENT', order: 2, active: true }
    ],
    estructura_local: []
  });
  assert.throws(
    () => child.call("deleteSiteOrganizationMaintenanceRecord('locales','SC_PARENT')"),
    /tiene locales dependientes/
  );

  const linked = makeFixture();
  assert.throws(
    () => linked.call("deleteSiteOrganizationMaintenanceRecord('locales','SC_PRIMAVERA')"),
    /estructura_local/
  );
  assert.equal(linked.writes.length, 0);
});

test('protege la eliminación de locales referenciados por asignaciones en DIRECTORY', () => {
  const fixture = makeFixture({
    estructura_local: [],
    asignaciones: [{ asignacion_id: 'ASG_001', local_id: 'SC_PARDO' }]
  });
  assert.throws(
    () => fixture.call("deleteSiteOrganizationMaintenanceRecord('locales','SC_PARDO')"),
    /utilizado en asignaciones del Directorio telefónico/
  );
  assert.equal(fixture.writes.length, 0);
});

test('protege la eliminación de estructuras orgánicas con hijos o relación estructura_local', () => {
  const fixture = makeFixture();
  assert.throws(
    () => fixture.call("deleteSiteOrganizationMaintenanceRecord('estructura_org','SC_GERENCIA_GENERAL')"),
    /estructuras orgánicas dependientes/
  );
  assert.throws(
    () => fixture.call("deleteSiteOrganizationMaintenanceRecord('estructura_org','SC_UF_INTEGRIDAD')"),
    /estructura_local/
  );
  assert.equal(fixture.writes.length, 0);
});

test('permite eliminar físicamente un catálogo sin referencias y audita la operación', () => {
  const fixture = makeFixture({
    locales: [],
    estructura_org: [],
    estructura_local: []
  });
  const result = fixture.call("deleteSiteOrganizationMaintenanceRecord('sede','ZR_I')");
  assert.equal(result.success, true);
  assert.equal(fixture.rows.sede.some(item => item.id === 'ZR_I'), false);
  assert.deepEqual(fixture.writes[0], {
    method: 'deleteRecord',
    source: 'MASTER_DATA_TEST',
    sheet: 'sede',
    id: 'ZR_I'
  });
  assert.equal(fixture.audit[0].tipo_entidad, 'SEDE');
  assert.equal(fixture.audit[0].resultado, 'OK');
});

test('solicita sincronización después de editar, cambiar estado y eliminar estructura_org', () => {
  const edited = makeFixture({ syncReceiver: true });
  const editResult = edited.call('saveSiteOrganizationMaintenanceRecord(' + JSON.stringify({
    entity: 'estructura_org',
    action: 'edit',
    id: 'SC_GERENCIA_GENERAL',
    name: 'Gerencia General modificada',
    sede_id: 'SEDE_CENTRAL',
    tipo_estructura_id: 'GERENCIA',
    parent_id: '',
    order: '3'
  }) + ')');
  assert.equal(editResult.success, true);
  assert.equal(edited.syncRequests.length, 1);
  assert.equal(edited.syncRequests[0].operation, 'UPDATE');

  const statusResult = edited.call("setSiteOrganizationMaintenanceStatus('estructura_org','SC_GERENCIA_GENERAL',false)");
  assert.equal(statusResult.success, true);
  assert.equal(edited.syncRequests.length, 2);
  assert.equal(edited.syncRequests[1].operation, 'CHANGE_STATUS');

  const deleted = makeFixture({
    syncReceiver: true,
    estructura_org: [
      { id: 'ROOT_DELETE', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano a eliminar', order: 1, active: true }
    ],
    estructura_local: []
  });
  const deleteResult = deleted.call("deleteSiteOrganizationMaintenanceRecord('estructura_org','ROOT_DELETE')");
  assert.equal(deleteResult.success, true);
  assert.equal(deleted.syncRequests.length, 1);
  assert.equal(deleted.syncRequests[0].operation, 'DELETE');
  assert.deepEqual(deleted.syncRequests[0].recordIds, ['ROOT_DELETE']);
});

test('cuando falta la biblioteca receptora, confirma el guardado y deja la sincronización expresamente pendiente', () => {
  const fixture = makeFixture();
  const result = fixture.call('saveSiteOrganizationMaintenanceRecord(' + JSON.stringify({
    entity: 'estructura_org',
    action: 'edit',
    id: 'SC_GERENCIA_GENERAL',
    name: 'Gerencia General con receptor pendiente',
    sede_id: 'SEDE_CENTRAL',
    tipo_estructura_id: 'GERENCIA',
    parent_id: '',
    order: '3'
  }) + ')');
  assert.equal(result.success, true);
  assert.equal(result.synchronization.success, false);
  assert.equal(result.synchronization.requested, false);
  assert.equal(result.synchronization.status, 'NOT_CONFIGURED');
  assert.equal(fixture.writes.length, 1);
});

test('un fallo del receptor no revierte ni oculta una escritura maestra ya confirmada', () => {
  const fixture = makeFixture({ syncReceiver: true, syncFailure: true });
  const result = fixture.call('saveSiteOrganizationMaintenanceRecord(' + JSON.stringify({
    entity: 'estructura_org',
    action: 'edit',
    id: 'SC_GERENCIA_GENERAL',
    name: 'Gerencia General actualizada',
    sede_id: 'SEDE_CENTRAL',
    tipo_estructura_id: 'GERENCIA',
    parent_id: '',
    order: '3'
  }) + ')');
  assert.equal(result.success, true);
  assert.equal(result.synchronization.success, false);
  assert.equal(result.synchronization.status, 'FAILED');
  assert.equal(fixture.rows.estructura_org.find(item => item.id === 'SC_GERENCIA_GENERAL').name, 'Gerencia General actualizada');
  assert.equal(fixture.writes.length, 1);
});

test('no solicita sincronización cuando el organizador no tiene cambios persistibles', () => {
  const fixture = makeFixture({ syncReceiver: true });
  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const result = fixture.call(
    "reorganizeOrganizationStructure('SEDE_CENTRAL'," +
      JSON.stringify(original) + "," + JSON.stringify(original) + ")"
  );
  assert.equal(result.success, true);
  assert.equal(result.updated, 0);
  assert.equal(fixture.syncRequests.length, 0);
  assert.equal(fixture.writes.length, 0);
});

test('cambia active mediante operación independiente y no ofrece estado para sede', () => {
  const fixture = makeFixture();
  const result = fixture.call("setSiteOrganizationMaintenanceStatus('locales','SC_PRIMAVERA',false)");
  assert.equal(result.success, true);
  assert.equal(result.record.active, false);
  assert.equal(fixture.rows.locales.find(item => item.id === 'SC_PRIMAVERA').active, false);
  assert.equal(fixture.audit[0].accion, 'CAMBIAR_ESTADO_CATALOGO_MANTENIMIENTO');
  assert.equal(fixture.audit[0].tipo_entidad, 'LOCAL');
  assert.throws(
    () => fixture.call("setSiteOrganizationMaintenanceStatus('sede','SEDE_CENTRAL',false)"),
    /no tiene un campo de estado/
  );
});

test('rechaza el cambio de estado sin permiso CAMBIAR_ESTADO', () => {
  const fixture = makeFixture({
    allowedPermissions: ['MANTENIMIENTOS_VER', 'MANTENIMIENTOS_CREAR', 'MANTENIMIENTOS_EDITAR']
  });
  assert.throws(
    () => fixture.call("setSiteOrganizationMaintenanceStatus('locales','SC_PRIMAVERA',false)"),
    /Permiso denegado/
  );
  assert.equal(fixture.writes.length, 0);
});

test('exige permiso efectivo y ámbito TOTAL exclusivo antes de consultar o escribir', () => {
  const noPermission = makeFixture({ allowedPermissions: ['MANTENIMIENTOS_VER'] });
  assert.throws(
    () => noPermission.call("saveSiteOrganizationMaintenanceRecord({entity:'sede',action:'create',id:'SEDE_SUR',name:'Sede Sur'})"),
    /Permiso denegado/
  );
  assert.equal(noPermission.batches.length, 0);
  assert.equal(noPermission.writes.length, 0);

  const noScope = makeFixture({ globalScope: false });
  assert.throws(
    () => noScope.call('getSiteOrganizationMaintenanceData()'),
    /ámbito TOTAL autorizado/
  );
  assert.equal(noScope.batches.length, 0);
  assert.ok(noScope.audit.some(item => item.accion === 'AUTORIZACION_DENEGADA'));
});

test('la interfaz comparte caché entre rutas, conserva pestañas y no consulta por cada cambio', () => {
  assert.match(uiSource, /const shared = \{ data: null, loadPromise: null \}/);
  assert.match(uiSource, /if \(shared\.data\) return Promise\.resolve\(shared\.data\)/);
  assert.match(uiSource, /if \(shared\.loadPromise\) return shared\.loadPromise/);
  assert.match(uiSource, /rpc\('getSiteOrganizationMaintenanceData'\)/);
  assert.match(uiSource, /function initializeRoute\(route\)/);
  assert.match(uiSource, /if \(shared\.data\) \{\s*renderActiveTab\(route\);\s*return;/);
  assert.match(uiSource, /onChange: function \(tabId\) \{\s*state\.activeTab = tabId;\s*renderActiveTab\(route\)/);
});

test('el organizador separa la descripción del primer local y mantiene las acciones junto al nombre', () => {
  assert.match(
    viewMaintenanceSource,
    /\.organization-tree\s*\{[^}]*margin-top:\s*14px/s
  );
  assert.match(
    viewMaintenanceSource,
    /\.organization-tree-row\s*\{[^}]*justify-content:\s*flex-start/s
  );
  assert.match(
    viewMaintenanceSource,
    /\.organization-tree-copy\s*\{[^}]*flex:\s*0 1 auto/s
  );
  assert.match(
    viewMaintenanceSource,
    /\.organization-tree-actions\s*\{[^}]*flex:\s*0 0 auto/s
  );
});

test('la interfaz incluye acciones de fila, estado inline, historial y formularios sin checkbox active', () => {
  assert.match(uiSource, /label: 'Editar'/);
  assert.match(uiSource, /label: 'Eliminar'/);
  assert.match(uiSource, /label: 'Historial'/);
  assert.match(uiSource, /window\.SUNARPAccessHistory\.open\(\s*'MANTENIMIENTO'/);
  assert.match(uiSource, /SUNARPUI\.createStatusAction/);
  assert.match(uiSource, /setSiteOrganizationMaintenanceStatus/);
  assert.match(uiSource, /Código generado automáticamente/);
  assert.match(uiSource, /Orden \(opcional\)/);
  assert.doesNotMatch(uiSource, /activeInput|name\s*=\s*'active'/);
  assert.doesNotMatch(uiSource, /id:\s*'estructura_local'/);
});

test('el historial reconoce los cinco nuevos tipos de mantenimiento y la vista queda incluida', () => {
  for (const eventType of ['SEDE', 'TIPO_LOCAL', 'LOCAL', 'TIPO_ESTRUCTURA', 'ESTRUCTURA_ORG']) {
    assert.match(accessServiceSource, new RegExp("'" + eventType + "'"));
  }
  assert.match(indexSource, /include\('SiteOrganizationMaintenanceScripts'\)/);
  assert.match(contractSource, /#### Convención de identificadores para nuevos registros/);
  assert.match(contractSource, /estructura_local.*relación/i);
});

test('GeographicMaintenance no intercepta los CRUD institucionales con vistas provisionales', () => {
  assert.doesNotMatch(geographicSource, /stagedGroups|initializeStagedGroup/);
  assert.doesNotMatch(geographicSource, /Este grupo está incorporado a la navegación/);
  assert.doesNotMatch(geographicSource, /este mantenimiento se desarrollará en una etapa posterior/);
  assert.match(
    geographicSource,
    /if \(route === 'ubicacion-geografica'\) geoInitialize\(\)/
  );
  for (const route of ['sedes-locales', 'organizacion-institucional']) {
    assert.match(uiSource, new RegExp("'" + route + "'"));
  }
});


test('el organizador obtiene el árbol de una sede mediante SUNARP Core e incluye nodos inactivos', () => {
  const fixture = makeFixture({
    estructura_org: [
      { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 2, active: true },
      { id: 'ROOT_B', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano B', order: 1, active: true },
      { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'SERVICIO', name: 'Servicio A', order: 1, active: false },
      { id: 'ZR_ROOT', sede_id: 'ZR_I', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano Zonal', order: 1, active: true }
    ]
  });
  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");

  assert.equal(editor.siteName, 'Sede Central');
  assert.equal(editor.roots.map(item => item.id).join('|'), 'ROOT_B|ROOT_A');
  assert.equal(editor.roots[1].children.map(item => item.id).join('|'), 'CHILD_A');
  assert.equal(editor.roots[1].children[0].active, false);
  assert.equal(editor.nodes.length, 3);
  assert.equal(editor.nodes.some(item => item.id === 'ZR_ROOT'), false);
});

test('el organizador agrupa las unidades orgánicas debajo del local correspondiente', () => {
  const fixture = makeFixture({
    locales: [
      { id: 'LOCAL_BUILDING', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio administrativo Primavera', parent_id: '', order: 1, active: true },
      { id: 'LOCAL_ANNEX', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'OFICINA_REGISTRAL', name: 'Anexo registral', parent_id: 'LOCAL_BUILDING', order: 1, active: true }
    ],
    estructura_org: [
      { id: 'ROOT_ORG', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano principal', order: 1, active: true },
      { id: 'CHILD_ORG', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_ORG', tipo_estructura_id: 'SERVICIO', name: 'Unidad dependiente', order: 1, active: true },
      { id: 'UNASSIGNED_ORG', sede_id: 'SEDE_CENTRAL', parent_id: 'CHILD_ORG', tipo_estructura_id: 'SERVICIO', name: 'Unidad sin local', order: 2, active: true }
    ],
    estructura_local: [
      { id: 'LINK_ROOT', estructura_id: 'ROOT_ORG', local_id: 'LOCAL_BUILDING', referencia: 'Ingreso principal', active: true },
      { id: 'LINK_CHILD', estructura_id: 'CHILD_ORG', local_id: 'LOCAL_ANNEX', referencia: '5.° piso', active: true }
    ]
  });
  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");

  assert.equal(editor.locationGroups.length, 2);
  assert.equal(editor.locationGroups[0].localName, 'Edificio administrativo Primavera');
  assert.equal(editor.locationGroups[0].roots[0].name, 'Órgano principal');
  assert.equal(editor.locationGroups[1].localName, 'Anexo registral');
  assert.equal(editor.locationGroups[1].roots[0].name, 'Unidad dependiente');
  assert.equal(editor.unassignedRoots[0].name, 'Unidad sin local');
  assert.deepEqual(fixture.writes, []);
});

test('una misma unidad puede aparecer en más de un local y las asociaciones inactivas se excluyen de la vista', () => {
  const fixture = makeFixture({
    locales: [
      { id: 'SC_PRIMAVERA', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio administrativo Primavera', parent_id: '', order: 1, active: true },
      { id: 'SC_PARDO', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio administrativo Pardo', parent_id: '', order: 2, active: true }
    ],
    estructura_org: [
      { id: 'ORG_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Unidad A', order: 1, active: true },
      { id: 'ORG_B', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Unidad B', order: 2, active: true }
    ],
    estructura_local: [
      { id: 'LINK_A1', estructura_id: 'ORG_A', local_id: 'SC_PRIMAVERA', referencia: '', active: true },
      { id: 'LINK_A2', estructura_id: 'ORG_A', local_id: 'SC_PARDO', referencia: '', active: true },
      { id: 'LINK_B', estructura_id: 'ORG_B', local_id: 'SC_PARDO', referencia: '', active: false }
    ]
  });
  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  const groupNames = editor.locationGroups.map(item => item.localName);
  assert.equal(groupNames.join('|'), [
    'Edificio administrativo Primavera',
    'Edificio administrativo Pardo'
  ].join('|'));
  assert.equal(editor.locationGroups[0].roots[0].id, 'ORG_A');
  assert.equal(editor.locationGroups[1].roots[0].id, 'ORG_A');
  assert.equal(editor.unassignedRoots.map(item => item.id).join('|'), 'ORG_B');
});
test('la reorganización permite mover nodos y reordenar hermanos en un solo lote Core', () => {
  const fixture = makeFixture({
    syncReceiver: true,
    estructura_org: [
      { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 1, active: true },
      { id: 'ROOT_B', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano B', order: 2, active: true },
      { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'SERVICIO', name: 'Servicio A', order: 1, active: true }
    ]
  });
  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const proposed = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.id === 'CHILD_A' ? 'ROOT_B' : item.parent_id,
    order: item.id === 'ROOT_A' ? 2 : item.id === 'ROOT_B' ? 1 : item.order
  }));
  const preview = fixture.call(
    "previewOrganizationStructureReorganization('SEDE_CENTRAL'," + JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
  );

  assert.equal(preview.roots.map(item => item.id).join('|'), 'ROOT_B|ROOT_A');
  assert.equal(preview.roots[0].children[0].id, 'CHILD_A');

  const result = fixture.call(
    "reorganizeOrganizationStructure('SEDE_CENTRAL'," + JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
  );
  assert.equal(result.success, true);
  assert.equal(result.updated, 3);
  assert.equal(fixture.rows.estructura_org.find(item => item.id === 'CHILD_A').parent_id, 'ROOT_B');
  assert.equal(fixture.rows.estructura_org.find(item => item.id === 'ROOT_A').order, 2);
  assert.equal(fixture.rows.estructura_org.find(item => item.id === 'ROOT_B').order, 1);
  assert.equal(fixture.writes.length, 1);
  assert.equal(fixture.writes[0].method, 'updateRecordsByIdBatch');
  assert.equal(fixture.writes[0].changes.length, 3);
  assert.equal(fixture.audit.at(-1).accion, 'REORGANIZAR_ESTRUCTURA_ORGANICA');
  assert.equal(fixture.audit.at(-1).resultado, 'OK');
  assert.equal(fixture.syncRequests.length, 1, 'Una reorganización por lote debe producir una sola solicitud.');
  assert.equal(fixture.syncRequests[0].operation, 'REORGANIZE');
  assert.equal(fixture.syncRequests[0].siteId, 'SEDE_CENTRAL');
  assert.deepEqual(fixture.syncRequests[0].recordIds.sort(), ['CHILD_A', 'ROOT_A', 'ROOT_B']);
  assert.equal(fixture.syncRequests[0].records.length, 3);
  assert.equal(
    fixture.syncRequests[0].records.find(item => item.id === 'CHILD_A').parent_id,
    'ROOT_B'
  );
});

test('el organizador rechaza ciclos, referencias de otra sede y propuestas incompletas antes de escribir', () => {
  const fixture = makeFixture();
  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const cycle = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.id === 'SC_GERENCIA_GENERAL' ? 'SC_UF_INTEGRIDAD' : item.parent_id,
    order: item.order
  }));
  assert.throws(
    () => fixture.call("previewOrganizationStructureReorganization('SEDE_CENTRAL'," + JSON.stringify(cycle) + "," + JSON.stringify(original) + ")"),
    /ciclo/
  );

  const crossSite = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.id === 'SC_UF_INTEGRIDAD' ? 'ZR_I_JEFATURA' : item.parent_id,
    order: item.order
  }));
  assert.throws(
    () => fixture.call("reorganizeOrganizationStructure('SEDE_CENTRAL'," + JSON.stringify(crossSite) + "," + JSON.stringify(original) + ")"),
    /otra sede|misma sede|no existe/
  );

  assert.throws(
    () => fixture.call("reorganizeOrganizationStructure('SEDE_CENTRAL'," + JSON.stringify(editor.nodes.slice(1).map(item => ({id:item.id,parent_id:item.parent_id,order:item.order}))) + "," + JSON.stringify(original) + ")"),
    /no contiene todos los nodos/
  );
  assert.equal(fixture.writes.length, 0);
});

test('el organizador y la escritura batch requieren permiso efectivo de edición', () => {
  const fixture = makeFixture({
    allowedPermissions: ['MANTENIMIENTOS_VER', 'MANTENIMIENTOS_CREAR']
  });
  assert.throws(
    () => fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')"),
    /Permiso denegado/
  );
  assert.throws(
    () => fixture.call("previewOrganizationStructureReorganization('SEDE_CENTRAL',[])"),
    /Permiso denegado/
  );
  assert.throws(
    () => fixture.call("reorganizeOrganizationStructure('SEDE_CENTRAL',[])"),
    /Permiso denegado/
  );
  assert.equal(fixture.writes.length, 0);
});

test('la interfaz incorpora filtros dependientes y el organizador jerárquico basado en Core', () => {
  assert.match(uiSource, /local-site-filter/);
  assert.match(uiSource, /local-type-filter/);
  assert.match(uiSource, /organization-site-filter/);
  assert.match(uiSource, /Organizar estructura/);
  assert.match(uiSource, /getOrganizationStructureEditorData/);
  assert.match(uiSource, /previewOrganizationStructureReorganization/);
  assert.match(uiSource, /reorganizeOrganizationStructure/);
  assert.match(uiSource, /notifyMutationResult/);
  assert.match(uiSource, /La sincronización de data servidores quedó pendiente/);
  assert.match(uiSource, /moveOrganizationSibling/);
  assert.match(uiSource, /changeOrganizationParent/);
  assert.match(uiSource, /editor\.locationGroups/);
  assert.match(uiSource, /Sin local asignado/);
  assert.match(uiSource, /organization-location-title/);
  assert.match(uiSource, /Cambiar la dependencia de esta unidad/);
  assert.doesNotMatch(uiSource, /Locales vinculados/);
  assert.doesNotMatch(uiSource, /organization-tree-path/);
});

test('rechaza propuestas con una instantánea anterior desactualizada', () => {
  const fixture = makeFixture();
  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  fixture.call("SUNARPCore.updateRecord({spreadsheetId:'MASTER_DATA_TEST',sheetName:'estructura_org'},'id','SC_GERENCIA_GENERAL',{order:9})");
  const proposed = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  assert.throws(
    () => fixture.call("reorganizeOrganizationStructure('SEDE_CENTRAL'," + JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"),
    /cambió mientras el organizador estaba abierto/
  );
  assert.equal(fixture.writes.length, 1);
  assert.equal(fixture.writes[0].method, 'updateRecord');
});



test('el organizador de locales construye el árbol de una sede e incluye locales inactivos', () => {
  const fixture = makeFixture({
    locales: [
      { id: 'ROOT_B', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio B', parent_id: '', order: 2, active: true },
      { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio A', parent_id: '', order: 1, active: true },
      { id: 'CHILD_B', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'OFICINA_REGISTRAL', name: 'Anexo B', parent_id: 'ROOT_A', order: 2, active: true },
      { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'OFICINA_REGISTRAL', name: 'Anexo A', parent_id: 'ROOT_A', order: 1, active: false },
      { id: 'ZR_ROOT', sede_id: 'ZR_I', tipo_local_id: 'SEDE_ZONAL', name: 'Local zonal', parent_id: '', order: 1, active: true }
    ]
  });
  const editor = fixture.call("getLocalOrderEditorData('SEDE_CENTRAL')");

  assert.equal(editor.siteName, 'Sede Central');
  assert.equal(editor.roots.map(item => item.id).join('|'), 'ROOT_A|ROOT_B');
  assert.equal(editor.roots[0].children.map(item => item.id).join('|'), 'CHILD_A|CHILD_B');
  assert.equal(editor.nodes.length, 4);
  assert.equal(editor.nodes.some(item => item.id === 'ZR_ROOT'), false);
  assert.equal(editor.nodes.find(item => item.id === 'CHILD_A').active, false);
  assert.equal(fixture.writes.length, 0);
});

test('reordena locales de una sede en un único lote y conserva padres, tipos, estados y relaciones', () => {
  const fixture = makeFixture({
    locales: [
      { id: 'LOCAL_A', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio A', parent_id: '', order: 1, active: true },
      { id: 'LOCAL_B', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'EDIFICIO_ADMINISTRATIVO', name: 'Edificio B', parent_id: '', order: 2, active: true },
      { id: 'LOCAL_CHILD', sede_id: 'SEDE_CENTRAL', tipo_local_id: 'OFICINA_REGISTRAL', name: 'Anexo A', parent_id: 'LOCAL_A', order: 1, active: false }
    ],
    estructura_org: [
      { id: 'ORG_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Unidad A', order: 1, active: true }
    ],
    estructura_local: [
      { id: 'LINK_A', estructura_id: 'ORG_A', local_id: 'LOCAL_A', referencia: '', active: true },
      { id: 'LINK_B', estructura_id: 'ORG_A', local_id: 'LOCAL_B', referencia: '', active: true }
    ]
  });
  const editor = fixture.call("getLocalOrderEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const proposed = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.id === 'LOCAL_A' ? 2 : item.id === 'LOCAL_B' ? 1 : item.order
  }));

  const preview = fixture.call(
    "previewLocalOrderReorganization('SEDE_CENTRAL'," +
      JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
  );
  assert.equal(preview.roots.map(item => item.id).join('|'), 'LOCAL_B|LOCAL_A');

  const result = fixture.call(
    "reorganizeLocalsOrder('SEDE_CENTRAL'," +
      JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
  );

  assert.equal(result.success, true);
  assert.equal(result.updated, 2);
  assert.equal(fixture.rows.locales.find(item => item.id === 'LOCAL_A').order, 2);
  assert.equal(fixture.rows.locales.find(item => item.id === 'LOCAL_B').order, 1);
  assert.equal(fixture.rows.locales.find(item => item.id === 'LOCAL_CHILD').order, 1);
  assert.equal(fixture.rows.locales.find(item => item.id === 'LOCAL_CHILD').parent_id, 'LOCAL_A');
  assert.equal(fixture.rows.locales.find(item => item.id === 'LOCAL_CHILD').active, false);
  assert.equal(fixture.rows.locales.find(item => item.id === 'LOCAL_B').tipo_local_id, 'EDIFICIO_ADMINISTRATIVO');
  assert.equal(fixture.writes.length, 1);
  assert.equal(fixture.writes[0].method, 'updateRecordsByIdBatch');
  assert.equal(fixture.writes[0].sheet, 'locales');
  assert.equal(fixture.writes[0].changes.length, 2);
  assert.ok(fixture.writes[0].changes.every(item =>
    Object.keys(item.updates).join('|') === 'order'
  ));
  assert.equal(fixture.audit.at(-1).accion, 'REORGANIZAR_LOCALES');
  assert.equal(fixture.audit.at(-1).tipo_entidad, 'LOCAL');
  assert.equal(fixture.audit.at(-1).resultado, 'OK');
  assert.equal(fixture.syncRequests.length, 0);

  const structureEditor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  assert.equal(
    structureEditor.locationGroups.map(item => item.localId).join('|'),
    'LOCAL_B|LOCAL_A',
    'La vista de estructura orgánica debe respetar el nuevo orden persistido de locales.'
  );
});

test('rechaza propuestas de orden de locales incompletas o que intenten cambiar parent_id', () => {
  const fixture = makeFixture();
  const editor = fixture.call("getLocalOrderEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const changedParent = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.id === 'SC_PARDO' ? 'SC_PRIMAVERA' : item.parent_id,
    order: item.order
  }));

  assert.throws(
    () => fixture.call(
      "previewLocalOrderReorganization('SEDE_CENTRAL'," +
        JSON.stringify(changedParent) + "," + JSON.stringify(original) + ")"
    ),
    /solo permite cambiar el orden/
  );
  assert.throws(
    () => fixture.call(
      "reorganizeLocalsOrder('SEDE_CENTRAL'," +
        JSON.stringify(original.slice(1)) + "," + JSON.stringify(original) + ")"
    ),
    /no contiene todos los locales/
  );
  assert.equal(fixture.writes.length, 0);
});

test('rechaza guardar el orden cuando los locales cambiaron después de abrir el organizador', () => {
  const fixture = makeFixture();
  const editor = fixture.call("getLocalOrderEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const proposed = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.id === 'SC_PRIMAVERA' ? 2 : item.order
  }));
  fixture.call(
    "SUNARPCore.updateRecord({spreadsheetId:'MASTER_DATA_TEST',sheetName:'locales'}," +
      "'id','SC_PRIMAVERA',{order:9})"
  );

  assert.throws(
    () => fixture.call(
      "reorganizeLocalsOrder('SEDE_CENTRAL'," +
        JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
    ),
    /cambiaron mientras el organizador estaba abierto/
  );
  assert.equal(fixture.writes.length, 1);
  assert.equal(fixture.writes[0].method, 'updateRecord');
});

test('el organizador de locales y su escritura batch requieren permiso efectivo de edición', () => {
  const fixture = makeFixture({
    allowedPermissions: ['MANTENIMIENTOS_VER', 'MANTENIMIENTOS_CREAR']
  });
  assert.throws(
    () => fixture.call("getLocalOrderEditorData('SEDE_CENTRAL')"),
    /Permiso denegado/
  );
  assert.throws(
    () => fixture.call("previewLocalOrderReorganization('SEDE_CENTRAL',[])"),
    /Permiso denegado/
  );
  assert.throws(
    () => fixture.call("reorganizeLocalsOrder('SEDE_CENTRAL',[])"),
    /Permiso denegado/
  );
  assert.equal(fixture.writes.length, 0);
});

test('no escribe un lote cuando el orden de los locales permanece igual', () => {
  const fixture = makeFixture();
  const editor = fixture.call("getLocalOrderEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const result = fixture.call(
    "reorganizeLocalsOrder('SEDE_CENTRAL'," +
      JSON.stringify(original) + "," + JSON.stringify(original) + ")"
  );
  assert.equal(result.success, true);
  assert.equal(result.updated, 0);
  assert.equal(fixture.writes.length, 0);
  assert.equal(fixture.audit.length, 0);
});

test('la interfaz incluye el organizador de locales independiente y su flujo de guardado', () => {
  assert.match(uiSource, /label: 'Organizar locales'/);
  assert.match(uiSource, /getLocalOrderEditorData/);
  assert.match(uiSource, /previewLocalOrderReorganization/);
  assert.match(uiSource, /reorganizeLocalsOrder/);
  assert.match(uiSource, /renderLocalOrderOrganizer/);
  assert.match(uiSource, /moveLocalSibling/);
  assert.match(uiSource, /localOrderDraftHasChanges/);
  assert.match(uiSource, /Solo se modifica el campo order/);
  assert.match(uiSource, /localOrderEditor: null/);
});

test('la solicitud del Gestor invoca el receptor sin una segunda lectura ni firma de estructura_org', () => {
  assert.doesNotMatch(serviceSource, /_somBuildExpectedStructureOrgSnapshot_|expectedStructureSnapshot|computeDigest/);
  const start = serviceSource.indexOf('function _somRequestInformationPersonalSync_');
  assert.notEqual(start, -1);
  const end = serviceSource.indexOf('\n}\n', start) + 3;
  const requestFunction = serviceSource.slice(start, end);
  assert.match(requestFunction, /receiver\.sincronizarEstructuraDesdeGlobalParameters\(request\)/);
  assert.doesNotMatch(requestFunction, /listRecordsFromSources|computeDigest|expectedStructureSnapshot|MIRROR_WAIT/);
});


test('subir una estructura un nivel en la jerarquía guarda parent_id e invoca la sincronización', () => {
  const fixture = makeFixture({
    syncReceiver: true,
    estructura_org: [
      { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 1, active: true },
      { id: 'MID_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'GERENCIA', name: 'Gerencia A', order: 1, active: true },
      { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'MID_A', tipo_estructura_id: 'UNIDAD_FUNCIONAL', name: 'Unidad A', order: 1, active: true }
    ]
  });

  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const proposed = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.id === 'CHILD_A' ? 'ROOT_A' : item.parent_id,
    order: item.order === undefined ? '' : item.order
  }));

  const preview = fixture.call(
    "previewOrganizationStructureReorganization('SEDE_CENTRAL'," + JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
  );
  assert.equal(preview.records.find(item => item.id === 'CHILD_A').parent_id, 'ROOT_A');

  const result = fixture.call(
    "reorganizeOrganizationStructure('SEDE_CENTRAL'," + JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
  );

  assert.equal(result.success, true);
  assert.equal(result.updated, 1);
  assert.equal(fixture.rows.estructura_org.find(item => item.id === 'CHILD_A').parent_id, 'ROOT_A');
  assert.equal(fixture.writes.length, 1);
  assert.equal(fixture.writes[0].method, 'updateRecordsByIdBatch');
  assert.equal(fixture.syncRequests.length, 1);
  assert.equal(fixture.syncRequests[0].operation, 'REORGANIZE');
  assert.deepEqual(fixture.syncRequests[0].recordIds, ['CHILD_A']);
});

test('promover una estructura a nivel superior limpia parent_id e invoca la sincronización', () => {
  const fixture = makeFixture({
    syncReceiver: true,
    estructura_org: [
      { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 1, active: true },
      { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'GERENCIA', name: 'Gerencia A', order: 1, active: true }
    ]
  });

  const editor = fixture.call("getOrganizationStructureEditorData('SEDE_CENTRAL')");
  const original = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.parent_id || '',
    order: item.order === undefined ? '' : item.order
  }));
  const proposed = editor.nodes.map(item => ({
    id: item.id,
    parent_id: item.id === 'CHILD_A' ? '' : item.parent_id,
    order: item.id === 'CHILD_A' ? 2 : item.order
  }));

  const result = fixture.call(
    "reorganizeOrganizationStructure('SEDE_CENTRAL'," + JSON.stringify(proposed) + "," + JSON.stringify(original) + ")"
  );

  assert.equal(result.success, true);
  assert.equal(result.updated, 1);
  assert.equal(fixture.rows.estructura_org.find(item => item.id === 'CHILD_A').parent_id, '');
  assert.equal(fixture.syncRequests.length, 1);
  assert.equal(fixture.syncRequests[0].operation, 'REORGANIZE');
  assert.deepEqual(fixture.syncRequests[0].recordIds, ['CHILD_A']);
});

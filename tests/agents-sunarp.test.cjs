'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const serviceSource = read('Backend/Gestor de intranet SUNARP/AgentsSunarpService.js');
const accessSource = read('Backend/Gestor de intranet SUNARP/AccessManagementService.js');
const geoSource = read('Backend/Gestor de intranet SUNARP/GeographicMaintenanceService.js');
const appConfigSource = read('Backend/Gestor de intranet SUNARP/AppConfig.js');
const navigationSource = read('Backend/Gestor de intranet SUNARP/Código.js');
const indexSource = read('Backend/Gestor de intranet SUNARP/Index.html');
const appViewsSource = read('Backend/Gestor de intranet SUNARP/AppViews.html');
const agentsViewSource = read('Backend/Gestor de intranet SUNARP/ViewAgentesSunarp.html');
const agentsUiSource = read('Backend/Gestor de intranet SUNARP/AgentsSunarpScripts.html');
const agentsManifestSource = read('Backend/Gestor de intranet SUNARP/appsscript.json');
const receiverClaspSource = read('Backend/Agente Sunarp/.clasp.json');
const accessUiSource = read('Backend/Gestor de intranet SUNARP/AccessManagementScripts.html');
const directoryUiSource = read('Backend/Gestor de intranet SUNARP/DirectoryScripts.html');
const securityUiSource = read('Backend/Gestor de intranet SUNARP/SecurityMaintenanceScripts.html');
const uiStylesSource = read('Backend/SUNARP UI/UIStyles.html');
const uiScriptsSource = read('Backend/SUNARP UI/UIScripts.html');
const dataTableUiSource = read('Backend/SUNARP UI/UIDataTableScripts.html');

function makeFixture(options = {}) {
  const records = (options.records || [
    {
      id: 'AGENTE_0001', sede_id: 'SEDE_1', sede: 'Zona Registral n.° I',
      nombre: 'Municipalidad Distrital de Paimas', departamento: 'Piura',
      provincia: 'Ayabaca', distrito_id: '010101', distrito: 'Paimas',
      direccion: 'Av. Grau n.° 320', referencia: 'Frente a la municipalidad',
      url_destination: 'https://maps.app.goo.gl/example', active: true
    },
    {
      id: 'AGENTE_0002', sede_id: 'SEDE_2', sede: 'Zona Registral n.° II',
      nombre: 'Agente de otra sede', departamento: 'Piura',
      provincia: 'Ayabaca', distrito_id: '010102', distrito: 'Papayal',
      direccion: 'Av. Principal', referencia: '',
      url_destination: '', active: true
    }
  ]).map(row => ({ ...row }));
  const permissions = new Set(options.permissions || [
    'AGENTES_SUNARP_VER', 'AGENTES_SUNARP_CREAR', 'AGENTES_SUNARP_EDITAR',
    'AGENTES_SUNARP_CAMBIAR_ESTADO', 'AGENTES_SUNARP_ELIMINAR'
  ]);
  const scopes = options.scopes || [
    { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1', incluir_descendientes: false }
  ];
  const auth = {
    authenticated: true,
    personaId: 'PER_TEST',
    email: 'prueba@sunarp.gob.pe',
    modules: [{ modulo_id: 'MOD_AGENTES_SUNARP', codigo: 'AGENTES_SUNARP', active: true }],
    moduleAccess: [{ modulo_id: 'MOD_AGENTES_SUNARP', scopes }]
  };
  const writes = [];
  const audit = [];
  const deniedAudit = [];
  const receiverCalls = [];
  const source = (sourceKey, sheetName) => ({
    sourceKey,
    sheetName,
    dependencies: sourceKey === 'AGENTS_SUNARP' && sheetName === 'sede'
      ? [{ sourceKey: 'MASTER_DATA', sheetName: 'sede' }]
      : []
  });

  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    getIntranetDataSource(sourceKey, sheetName) { return source(sourceKey, sheetName); },
    _accessGetAuthContext_() { return auth; },
    _accessWriteAudit_(_actor, event) { deniedAudit.push({ ...event }); return true; },
    _accessRunAudited_(_actor, event, callback) {
      const outcome = callback();
      audit.push({ ...event, resultado: 'OK' });
      return outcome && Object.prototype.hasOwnProperty.call(outcome, 'value')
        ? outcome.value
        : outcome;
    },
    AGENTE_SUNARP_RECEIVER: {
      aplicarConfiguracionAgenteSunarp(id) {
        assert.ok(records.some(record => record.id === id), 'la fila debe existir antes de aplicar la configuración');
        receiverCalls.push(id);
        writes.push({ method: 'aplicarConfiguracionAgenteSunarp', id });
        if (options.receiverError) throw new Error(options.receiverError);
        return undefined;
      }
    },
    SUNARPCore: {
      getOrBuildCachedValue(_key, _sources, builder) {
        return { value: builder(), cacheHit: false, cacheStored: true };
      },
      listRecordsFromSourcesCached(requests) {
        const result = {};
        requests.forEach(request => {
          if (request.source.sourceKey === 'AGENTS_SUNARP' &&
              request.source.sheetName === 'data agentes sunarp') {
            assert.deepEqual(Array.from(request.requiredHeaders), [
              'id', 'sede_id', 'sede', 'nombre', 'departamento', 'provincia',
              'distrito_id', 'distrito', 'direccion', 'referencia',
              'url_destination', 'active'
            ]);
            assert.equal(request.valueMode, 'display');
            result[request.key] = records.map(row => ({ ...row }));
          } else if (request.source.sourceKey === 'AGENTS_SUNARP' &&
                     request.source.sheetName === 'sede') {
            assert.deepEqual(Array.from(request.requiredHeaders), ['id', 'name']);
            assert.deepEqual(
              Array.from(request.source.dependencies, dependency => [
                dependency.sourceKey, dependency.sheetName
              ]),
              [['MASTER_DATA', 'sede']]
            );
            result[request.key] = [
              { id: 'SEDE_1', name: 'Zona Registral n.° I', active: true },
              { id: 'SEDE_2', name: 'Zona Registral n.° II', active: true }
            ];
          } else {
            throw new Error('Fuente inesperada: ' + request.source.sourceKey + '/' + request.source.sheetName);
          }
        });
        return result;
      },
      authorizationHasPermission(_context, code) { return permissions.has(code); },
      authorizationIsRecordInScope(context, moduleId, record) {
        assert.equal(moduleId, 'MOD_AGENTES_SUNARP');
        const moduleAccess = context.moduleAccess.find(item => item.modulo_id === moduleId);
        const activeScopes = moduleAccess ? moduleAccess.scopes || [] : [];
        const total = activeScopes.filter(scope => scope.tipo_ambito_id === 'TOTAL');
        if (total.length) {
          return activeScopes.length === 1 && total.length === 1 && !total[0].referencia_id;
        }
        const siteId = String(record.sede_id || '');
        return activeScopes.some(scope =>
          scope.tipo_ambito_id === 'SEDE' && scope.referencia_id === siteId
        );
      },
      insertRecord(_source, record, config) {
        assert.equal(config.idField, 'id');
        assert.deepEqual(Array.from(config.uniqueFields), ['id']);
        if (options.insertError) throw new Error(options.insertError);
        assert.equal(records.some(item => item.id === record.id), false);
        records.push({ ...record });
        writes.push({ method: 'insertRecord', record: { ...record } });
        return { success: true };
      },
      updateRecord(_source, idField, id, updates) {
        const record = records.find(item => String(item[idField]) === String(id));
        assert.ok(record);
        Object.assign(record, updates);
        writes.push({ method: 'updateRecord', id, updates: { ...updates } });
        return { success: true };
      },
      setRecordStatus(_source, idField, id, field, value) {
        const record = records.find(item => String(item[idField]) === String(id));
        assert.ok(record);
        record[field] = value;
        writes.push({ method: 'setRecordStatus', id, value });
        return { success: true };
      },
      deleteRecord(_source, idField, id) {
        const index = records.findIndex(item => String(item[idField]) === String(id));
        assert.notEqual(index, -1);
        records.splice(index, 1);
        writes.push({ method: 'deleteRecord', id });
        return { success: true, message: 'eliminado' };
      }
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(accessSource, sandbox, { filename: 'AccessManagementService.js' });
  vm.runInContext(geoSource, sandbox, { filename: 'GeographicMaintenanceService.js' });
  sandbox._accessWriteAudit_ = (_actor, event) => {
    deniedAudit.push({ ...event });
    return true;
  };
  sandbox._geoLoadCatalogs_ = () => ({
    departments: [{ id: '01', name: 'Piura' }],
    provinces: [{ id: '0101', name: 'Ayabaca', id_departamento: '01' }],
    districts: [
      { id: '010101', name: 'Paimas', id_provincia: '0101' },
      { id: '010102', name: 'Papayal', id_provincia: '0101' }
    ]
  });
  sandbox._accessRequirePermission_ = (code, moduleCode) => {
    assert.equal(moduleCode, 'AGENTES_SUNARP');
    if (!permissions.has(code)) throw new Error('No tienes autorización para realizar esta operación.');
    return auth;
  };
  vm.runInContext(serviceSource, sandbox, { filename: 'AgentsSunarpService.js' });
  return { sandbox, records, writes, audit, deniedAudit, receiverCalls, auth, permissions };
}

test('el CRUD apunta a data agentes sunarp y declara la biblioteca receptora', () => {
  const fixture = makeFixture();
  assert.equal(vm.runInContext('AGENTS_SUNARP_CONFIG.sheetName', fixture.sandbox), 'data agentes sunarp');
  assert.deepEqual(
    JSON.parse(vm.runInContext('JSON.stringify(AGENTS_SUNARP_CONFIG.headers)', fixture.sandbox)),
    [
      'id', 'sede_id', 'sede', 'nombre', 'departamento', 'provincia',
      'distrito_id', 'distrito', 'direccion', 'referencia',
      'url_destination', 'active'
    ]
  );

  const manifest = JSON.parse(agentsManifestSource);
  const receiverProject = JSON.parse(receiverClaspSource);
  const library = manifest.dependencies.libraries.find(item =>
    item.userSymbol === 'AGENTE_SUNARP_RECEIVER'
  );
  assert.ok(library);
  assert.equal(library.libraryId, receiverProject.scriptId);
  assert.equal(library.version, '0');
  assert.equal(library.developmentMode, true);
});

test('la sede de Agentes usa su réplica local dependiente de Global parameters', () => {
  const configSandbox = vm.createContext({});
  vm.runInContext(appConfigSource, configSandbox, { filename: 'AppConfig.js' });

  const agentsDataSource = configSandbox.getIntranetDataSource('AGENTS_SUNARP', 'data agentes sunarp', 1);
  const localSedeSource = configSandbox.getIntranetDataSource('AGENTS_SUNARP', 'sede', 1);
  const masterSedeSource = configSandbox.getIntranetDataSource('MASTER_DATA', 'sede', 1);

  assert.equal(localSedeSource.spreadsheetId, agentsDataSource.spreadsheetId);
  assert.equal(localSedeSource.sheetName, 'sede');
  assert.equal(localSedeSource.dependencies.length, 1);
  assert.equal(localSedeSource.dependencies[0].spreadsheetId, masterSedeSource.spreadsheetId);
  assert.equal(localSedeSource.dependencies[0].sheetName, masterSedeSource.sheetName);
  assert.ok(serviceSource.includes("getIntranetDataSource('AGENTS_SUNARP', 'sede', 1)"));
  assert.ok(!serviceSource.includes("getIntranetDataSource('DIRECTORY', 'sede', 1)"));

  const fixture = makeFixture();
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.deepEqual(result.sedes.map(item => item.id), ['SEDE_1']);
});

test('la consulta devuelve únicamente agentes de las sedes autorizadas', () => {
  const fixture = makeFixture();
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].id, 'AGENTE_0001');
  assert.equal(result.records[0].sede_id, 'SEDE_1');
  assert.deepEqual(result.sedes.map(item => item.id), ['SEDE_1']);
  assert.deepEqual(Object.keys(result.records[0]), [
    'id', 'sede_id', 'sede', 'nombre', 'departamento', 'provincia',
    'distrito_id', 'distrito', 'direccion', 'referencia',
    'url_destination', 'active'
  ]);
});

test('resuelve sede_id y distrito_id vacíos únicamente por coincidencia inequívoca', () => {
  const fixture = makeFixture({
    records: [{
      id: 'AGENTE_0001', sede_id: '', sede: 'Zona Registral n.° I',
      nombre: 'Municipalidad Distrital de Paimas', departamento: 'Piura',
      provincia: 'Ayabaca', distrito_id: '', distrito: 'Paimas',
      direccion: 'Av. Grau n.° 320', referencia: '',
      url_destination: '', active: true
    }]
  });
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].sede_id, 'SEDE_1');
  assert.equal(result.records[0].distrito_id, '010101');
});

test('ignora filas vacías cuyo único valor persistido es la casilla active', () => {
  const fixture = makeFixture({
    records: [
      {
        id: 'AGENTE_0001', sede_id: 'SEDE_1', sede: 'Zona Registral n.° I',
        nombre: 'Agente válido', departamento: 'Piura', provincia: 'Ayabaca',
        distrito_id: '010101', distrito: 'Paimas', active: true
      },
      {
        id: '', sede_id: '', sede: '', nombre: '', departamento: '',
        provincia: '', distrito_id: '', distrito: '', direccion: '',
        referencia: '', url_destination: '', active: false
      }
    ]
  });
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.equal(result.records.length, 1);
  assert.equal(result.diagnostics.invalidRows, 0);
});

test('sigue contabilizando una fila sin ID cuando contiene datos operativos', () => {
  const fixture = makeFixture({
    records: [{
      id: '', sede_id: 'SEDE_1', sede: '', nombre: '', departamento: '',
      provincia: '', distrito_id: '', distrito: '', direccion: '',
      referencia: '', url_destination: '', active: false
    }]
  });
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.equal(result.records.length, 0);
  assert.equal(result.diagnostics.invalidRows, 1);
});

test('excluye todas las filas cuando un identificador de agente está duplicado', () => {
  const fixture = makeFixture({
    records: [
      {
        id: 'AGENTE_DUP', sede_id: 'SEDE_1', sede: 'Zona Registral n.° I',
        nombre: 'Primera fila', departamento: 'Piura', provincia: 'Ayabaca',
        distrito_id: '010101', distrito: 'Paimas', active: true
      },
      {
        id: 'AGENTE_DUP', sede_id: 'SEDE_1', sede: 'Zona Registral n.° I',
        nombre: 'Segunda fila', departamento: 'Piura', provincia: 'Ayabaca',
        distrito_id: '010102', distrito: 'Papayal', active: true
      }
    ]
  });
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.equal(result.records.length, 0);
  assert.equal(result.diagnostics.invalidRows, 2);
});

test('los ámbitos ESTRUCTURA_ORG y LOCAL no se amplían a toda una sede', () => {
  for (const scope of [
    { tipo_ambito_id: 'ESTRUCTURA_ORG', referencia_id: 'ORG_1', incluir_descendientes: true },
    { tipo_ambito_id: 'LOCAL', referencia_id: 'LOCAL_1', incluir_descendientes: false }
  ]) {
    const result = makeFixture({ scopes: [scope] }).sandbox.getAgentsSunarpData();
    assert.equal(result.records.length, 0);
    assert.equal(result.sedes.length, 0);
    assert.equal(result.scopeSummary && result.scopeSummary.fixedSedeId, '');
    assert.match(result.scopeNotice, /TOTAL o SEDE/);
  }
});

test('el ámbito TOTAL exclusivo permite todas las sedes', () => {
  const fixture = makeFixture({
    scopes: [{ tipo_ambito_id: 'TOTAL', referencia_id: '' }]
  });
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.equal(result.records.length, 2);
  assert.equal(result.sedes.length, 2);
});

test('el alta genera ID y persiste exclusivamente los doce campos acordados', () => {
  const fixture = makeFixture();
  const result = fixture.sandbox.saveAgentsSunarpRecord({
    action: 'create',
    sede_id: 'SEDE_1',
    nombre: 'Municipalidad Distrital de Castilla',
    distrito_id: '010101',
    direccion: 'Av. Grau 320',
    referencia: 'Frente a la plaza',
    url_destination: 'https://maps.app.goo.gl/new'
  });
  assert.equal(result.id, 'AGENTE_0003');
  assert.deepEqual(Object.keys(result.record), [
    'id', 'sede_id', 'sede', 'nombre', 'departamento', 'provincia',
    'distrito_id', 'distrito', 'direccion', 'referencia',
    'url_destination', 'active'
  ]);
  assert.equal(result.record.active, true);
  assert.deepEqual(Object.keys(fixture.writes[0].record), [
    'id', 'sede_id', 'sede', 'nombre', 'departamento', 'provincia',
    'distrito_id', 'distrito', 'direccion', 'referencia',
    'url_destination', 'active'
  ]);
  assert.deepEqual(fixture.writes.map(item => item.method), [
    'insertRecord', 'aplicarConfiguracionAgenteSunarp'
  ]);
  assert.deepEqual(fixture.receiverCalls, ['AGENTE_0003']);
});

test('el alta conserva el formato AGENTE_0345 al continuar la secuencia', () => {
  const fixture = makeFixture({
    records: [{
      id: 'AGENTE_0344', sede_id: 'SEDE_1', sede: 'Zona Registral n.° I',
      nombre: 'Último agente', departamento: 'Piura', provincia: 'Ayabaca',
      distrito_id: '010101', distrito: 'Paimas', active: true
    }]
  });
  const result = fixture.sandbox.saveAgentsSunarpRecord({
    action: 'create',
    sede_id: 'SEDE_1',
    nombre: 'Agente siguiente',
    distrito_id: '010101'
  });
  assert.equal(result.id, 'AGENTE_0345');
});

test('si falla la configuración complementaria, el alta sigue siendo exitosa y advierte', () => {
  const fixture = makeFixture({ receiverError: 'Permiso denegado en el proyecto receptor.' });
  const result = fixture.sandbox.saveAgentsSunarpRecord({
    action: 'create',
    sede_id: 'SEDE_1',
    nombre: 'Agente con configuración pendiente',
    distrito_id: '010101'
  });
  assert.equal(result.success, true);
  assert.equal(result.configurationApplied, false);
  assert.match(result.message, /No vuelvas a registrarlo/);
  assert.equal(fixture.records.some(item => item.id === result.id), true);
  assert.equal(fixture.writes[0].method, 'insertRecord');
  assert.deepEqual(fixture.receiverCalls, ['AGENTE_0003']);
});

test('el error de permisos de escritura identifica el agente y la cuenta efectiva', () => {
  const fixture = makeFixture({
    insertError: 'SUNARP Core: la operación falló después de iniciar una escritura. Detalle: No tienes permiso para acceder al documento solicitado.'
  });
  assert.throws(() => fixture.sandbox.saveAgentsSunarpRecord({
    action: 'create',
    sede_id: 'SEDE_1',
    nombre: 'Agente sin permiso de escritura',
    distrito_id: '010101'
  }), error => {
    assert.match(error.message, /AGENTE_0003/);
    assert.match(error.message, /permiso Editor/);
    assert.match(error.message, /cuenta que desplegó el Web App Gestor/);
    assert.match(error.message, /Comprueba si el ID/);
    return true;
  });
  assert.equal(fixture.records.some(item => item.id === 'AGENTE_0003'), false);
  assert.deepEqual(fixture.receiverCalls, []);
});

test('el alta fuera de la sede autorizada se rechaza y se audita en backend', () => {
  const fixture = makeFixture();
  assert.throws(() => fixture.sandbox.saveAgentsSunarpRecord({
    action: 'create', sede_id: 'SEDE_2', nombre: 'Agente no autorizado', distrito_id: '010101'
  }), /ámbito de acceso/);
  assert.equal(fixture.writes.length, 0);
  assert.equal(fixture.deniedAudit.length, 1);
});

test('edición, cambio de estado y eliminación vuelven a validar el ámbito', () => {
  const fixture = makeFixture();
  const edited = fixture.sandbox.saveAgentsSunarpRecord({
    action: 'edit', id: 'AGENTE_0001', sede_id: 'SEDE_1',
    nombre: 'Agente actualizado', distrito_id: '010102',
    direccion: 'Nueva dirección', referencia: '', url_destination: ''
  });
  assert.equal(edited.record.distrito, 'Papayal');
  assert.equal(fixture.writes[fixture.writes.length - 1].method, 'updateRecord');
  assert.deepEqual(Object.keys(fixture.writes[fixture.writes.length - 1].updates).sort(), [
    'active', 'departamento', 'direccion', 'distrito', 'distrito_id',
    'nombre', 'provincia', 'referencia', 'sede', 'sede_id', 'url_destination'
  ].sort());
  assert.equal(Object.prototype.hasOwnProperty.call(
    fixture.writes[fixture.writes.length - 1].updates, 'id'
  ), false);
  assert.deepEqual(fixture.receiverCalls, []);

  const status = fixture.sandbox.setAgentsSunarpStatus('AGENTE_0001', false);
  assert.equal(status.active, false);
  assert.equal(fixture.writes[fixture.writes.length - 1].method, 'setRecordStatus');

  const deleted = fixture.sandbox.deleteAgentsSunarpRecord('AGENTE_0001');
  assert.equal(deleted.success, true);
  assert.equal(fixture.writes[fixture.writes.length - 1].method, 'deleteRecord');
});

test('no permite modificar ni eliminar un agente de otra sede', () => {
  const fixture = makeFixture();
  assert.throws(() => fixture.sandbox.saveAgentsSunarpRecord({
    action: 'edit', id: 'AGENTE_0002', sede_id: 'SEDE_1',
    nombre: 'Intento', distrito_id: '010101'
  }), /ámbito de acceso/);
  assert.throws(() => fixture.sandbox.setAgentsSunarpStatus('AGENTE_0002', false), /ámbito de acceso/);
  assert.throws(() => fixture.sandbox.deleteAgentsSunarpRecord('AGENTE_0002'), /ámbito de acceso/);
  assert.equal(fixture.writes.length, 0);
  assert.equal(fixture.deniedAudit.length, 3);
});

test('requiere permiso de módulo en cada operación de escritura', () => {
  const fixture = makeFixture({ permissions: ['AGENTES_SUNARP_VER'] });
  assert.equal(fixture.sandbox.getAgentsSunarpData().records.length, 1);
  assert.throws(() => fixture.sandbox.saveAgentsSunarpRecord({
    action: 'create', sede_id: 'SEDE_1', nombre: 'Nuevo', distrito_id: '010101'
  }), /autorización/);
});

test('active solo acepta booleanos TRUE/FALSE y no interpreta state ni Activo', () => {
  const fixture = makeFixture({
    records: [{
      id: 'AGENTE_0001', sede_id: 'SEDE_1', sede: 'Zona Registral n.° I',
      nombre: 'Fila antigua', distrito_id: '010101', active: 'ACTIVO'
    }]
  });
  const result = fixture.sandbox.getAgentsSunarpData();
  assert.equal(result.records.length, 0);
  assert.equal(result.diagnostics.invalidRows, 1);
});

test('navegación, vistas y loaders localizados quedan conectados', () => {
  const sandbox = vm.createContext({});
  vm.runInContext(navigationSource, sandbox, { filename: 'Código.js' });
  const items = Array.from(sandbox._mergeAgentsSunarpNavigationItems_([
    { id: 'CONTENIDOS', parentId: '', label: 'Gestión de contenidos', route: '', order: 1 },
    { id: 'INFO_PERSONAL', parentId: 'CONTENIDOS', label: 'Información de personal', route: 'informacion-personal', order: 2 }
  ]));
  const agent = items.find(item => item.route === 'agentes-sunarp');
  assert.ok(agent);
  assert.equal(agent.parentId, 'CONTENIDOS');
  assert.equal(agent.permissionCode, 'AGENTES_SUNARP_VER');
  assert.match(appConfigSource, /AGENTS_SUNARP:[\s\S]*1bMMjklKWjHAM8GfWPFLYmOxz-B20lbsyzeOuOabRh-0/);
  assert.match(indexSource, /include\('AgentsSunarpScripts'\)/);
  assert.match(appViewsSource, /include\('ViewAgentesSunarp'\)/);
  assert.match(agentsViewSource, /data-app-view="agentes-sunarp"/);
  assert.match(agentsUiSource, /beginSectionLoading/);
  const accessLoader = accessUiSource.slice(
    accessUiSource.indexOf('function beginAccessPanelLoading'),
    accessUiSource.indexOf('function renderInitialAccessTabs')
  );
  assert.match(accessLoader, /beginSectionLoading/);
  assert.doesNotMatch(accessLoader, /access-local-loader/);
  const directoryLoad = directoryUiSource.slice(
    directoryUiSource.indexOf('async function load(force'),
    directoryUiSource.indexOf('/* =====================================================', directoryUiSource.indexOf('async function load(force'))
  );
  assert.match(directoryLoad, /beginDirectorySectionLoading/);
  assert.doesNotMatch(directoryLoad, /SUNARPUI\.beginLoading/);
  const securityLoad = securityUiSource.slice(
    securityUiSource.indexOf('function loadData(force)'),
    securityUiSource.indexOf('function makeField')
  );
  assert.match(securityLoad, /beginLoading\(\s*panel/);
  assert.doesNotMatch(securityLoad, /SUNARPUI\.beginLoading/);
});


test('Agentes SUNARP replica la estructura, estado y acciones de Información de personal', () => {
  assert.doesNotMatch(agentsViewSource, /agentsSunarpRefresh|agentsSunarpCreate|Sede autorizada|Actualizar/);
  assert.ok(agentsViewSource.includes('<label for="agentsSunarpSedeFilter">Sede</label>'));
  assert.ok(agentsViewSource.includes('class="sunarp-filter-bar"'));
  assert.ok(agentsUiSource.includes("label: 'Ubicación'"));
  assert.match(agentsUiSource, /\.filter\(Boolean\)\.join\(' \/ '\)/);
  assert.doesNotMatch(agentsUiSource, /label: 'Ubigeo'|label: 'Código'|label: 'Referencia'/);
  assert.match(agentsUiSource, /SUNARPUI\.createStatusAction\(/);
  assert.match(agentsUiSource, /result\.configurationApplied === false \? 'warning' : 'success'/);
  assert.ok(agentsUiSource.includes("className: 'access-status-cell'"));
  assert.ok(agentsUiSource.includes("label: 'Historial'"));
  assert.ok(agentsUiSource.includes('window.SUNARPAccessHistory.open('));
  assert.ok(agentsUiSource.includes('SUNARPUI.setPageActions('));
  assert.match(agentsUiSource, /function isCurrentPage\(\)[\s\S]*active\.dataset\.navRoute === ROUTE/);
  assert.match(agentsUiSource, /function setPageActions\(\)[\s\S]*if \(!isCurrentPage\(\)\) return/);
  assert.match(agentsUiSource, /function clearPageActions\(\)[\s\S]*if \(!isCurrentPage\(\)\)/);
  assert.match(directoryUiSource, /function isCurrentPage\(\)[\s\S]*active\.dataset\.navRoute === 'informacion-personal'/);
  assert.match(directoryUiSource, /function setPageActions\(\)[\s\S]*if \(!isCurrentPage\(\)\) return/);
  assert.match(directoryUiSource, /function clearPageActions\(\)[\s\S]*if \(!isCurrentPage\(\)\)/);
  assert.match(agentsUiSource, /SUNARPUI\.confirmAction\(/);
  assert.doesNotMatch(agentsUiSource, /Swal\.fire\(/);
  assert.ok(agentsUiSource.includes('if (editing && capabilities.canEdit !== true)'));
  assert.ok(agentsUiSource.includes('if (!editing && capabilities.canCreate !== true)'));
  assert.ok(!agentsUiSource.includes('if (capabilities.canEdit === true)'));
  assert.ok(!agentsUiSource.includes('if (capabilities.canDelete === true)'));
  assert.ok(!agentsUiSource.includes('if (state.data.capabilities.canChangeStatus === true)'));
  assert.ok(uiScriptsSource.includes("createSelect(options = [], selectedValue = '', placeholder = '')"));
  assert.match(agentsUiSource, /SUNARPUI\.createField\(/);
  assert.ok(accessUiSource.includes("return SUNARPUI.createSelect(options || [], selectedValue, placeholder || '')"));
  assert.match(securityUiSource, /SUNARPUI\.createField\(/);
  assert.ok(directoryUiSource.includes("const select = SUNARPUI.createSelect("));
  assert.ok(dataTableUiSource.includes('<select class="sunarp-select" data-dt-filter='));
  assert.ok(accessSource.includes("AGENTE_SUNARP: ['AGENTE_SUNARP']"));
  assert.ok(accessSource.includes("entityType === 'AGENTE_SUNARP' && eventModule !== 'AGENTES_SUNARP'"));
  assert.ok(uiStylesSource.includes('.sunarp-form-field select:not(.sunarp-select)'));
  assert.ok(uiStylesSource.includes('.sunarp-select {'));
});

test('Agentes resuelve una sede fija solo desde referencias SEDE efectivas', () => {
  const total = makeFixture({
    scopes: [{ tipo_ambito_id: 'TOTAL', referencia_id: '' }]
  }).sandbox.getAgentsSunarpData();
  const site = makeFixture().sandbox.getAgentsSunarpData();
  const repeatedSite = makeFixture({
    scopes: [
      { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1' },
      { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1' }
    ]
  }).sandbox.getAgentsSunarpData();
  const multipleSites = makeFixture({
    scopes: [
      { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1' },
      { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_2' }
    ]
  }).sandbox.getAgentsSunarpData();
  const structureOnly = makeFixture({
    scopes: [{ tipo_ambito_id: 'ESTRUCTURA_ORG', referencia_id: 'ORG_1' }]
  }).sandbox.getAgentsSunarpData();
  const explicitSiteAndOrg = makeFixture({
    scopes: [
      { tipo_ambito_id: 'SEDE', referencia_id: 'SEDE_1' },
      { tipo_ambito_id: 'ESTRUCTURA_ORG', referencia_id: 'ORG_1' }
    ]
  }).sandbox.getAgentsSunarpData();

  assert.equal(total.scopeSummary && total.scopeSummary.total, true);
  assert.equal(total.scopeSummary && total.scopeSummary.fixedSedeId, '');
  assert.equal(site.scopeSummary && site.scopeSummary.total, false);
  assert.equal(site.scopeSummary && site.scopeSummary.fixedSedeId, 'SEDE_1');
  assert.equal(repeatedSite.scopeSummary && repeatedSite.scopeSummary.fixedSedeId, 'SEDE_1');
  assert.equal(multipleSites.scopeSummary && multipleSites.scopeSummary.fixedSedeId, '');
  assert.equal(structureOnly.scopeSummary && structureOnly.scopeSummary.fixedSedeId, '');
  assert.equal(explicitSiteAndOrg.scopeSummary && explicitSiteAndOrg.scopeSummary.fixedSedeId, 'SEDE_1');
});

test('el formulario de Agentes presenta el identificador solo al editar y resuelve sede fija', () => {
  const formSource = agentsUiSource.slice(
    agentsUiSource.indexOf('function openForm'),
    agentsUiSource.indexOf('async function deleteRecord')
  );
  assert.doesNotMatch(formSource, /add\('id',\s*'Identificador'/);
  assert.match(formSource, /if \(editing\) \{[\s\S]*agentFieldLabel\('id'\)/);
  assert.match(agentsUiSource, /function getFixedSede\(\)[\s\S]*scopeSummary\.fixedSedeId/);
  assert.match(agentsUiSource, /if \(scopeSummary\.total === true\) return null/);
  assert.match(formSource, /sede\.type = 'hidden'/);
  assert.match(formSource, /sede\.name = 'sede_id'/);
  assert.match(formSource, /if \(fixedSede\) \{[\s\S]*sede\.type = 'hidden'[\s\S]*\} else \{[\s\S]*add\('sede_id', 'Sede'/);
  assert.doesNotMatch(agentsUiSource, /const fixedSingleSede\s*=/);
  assert.match(formSource, /\.\.\.\(editing \? \{ id: record\.id \} : \{\}\)/);
  assert.doesNotMatch(formSource, /id: editing \? record\.id : ''/);
});

test('Agentes agrega el enlace de Google Maps sin alterar url_destination', () => {
  const formSource = agentsUiSource.slice(
    agentsUiSource.indexOf('function openForm'),
    agentsUiSource.indexOf('async function deleteRecord')
  );
  assert.match(formSource, /Encuentra la ubicación en Google Maps/);
  assert.match(formSource, /mapsLink\.href = 'https:\/\/www\.google\.com\/maps'/);
  assert.match(formSource, /mapsLink\.target = '_blank'/);
  assert.match(formSource, /mapsLink\.rel = 'noopener noreferrer'/);
  assert.match(formSource, /locationField\.wrapper\.appendChild\(mapsHelp\)/);
  assert.match(formSource, /url_destination: fields\.url_destination\.value\.trim\(\)/);
});

test('las operaciones del CRUD usan loaders localizados en el formulario o tabla', () => {
  const statusSource = agentsUiSource.slice(
    agentsUiSource.indexOf('function statusCell'),
    agentsUiSource.indexOf('function renderTable')
  );
  const formSource = agentsUiSource.slice(
    agentsUiSource.indexOf('function openForm'),
    agentsUiSource.indexOf('async function deleteRecord')
  );
  const deleteSource = agentsUiSource.slice(
    agentsUiSource.indexOf('async function deleteRecord'),
    agentsUiSource.indexOf('function isCurrentPage')
  );
  assert.match(agentsUiSource, /function beginContextLoading\(target, message\)[\s\S]*SUNARPUI\.beginSectionLoading\(target/);
  assert.match(agentsUiSource, /function beginTableOperationLoading\(message\)[\s\S]*\$\('agentsSunarpTable'\)/);
  assert.match(statusSource, /confirm: nextActive =>[\s\S]*beginTableOperationLoading\([\s\S]*finally \{[\s\S]*finish\(\)/);
  assert.match(formSource, /beginContextLoading\(form, 'Guardando agente SUNARP\.\.\.'\)/);
  assert.match(formSource, /finally \{[\s\S]*finish\(\)/);
  assert.match(formSource, /save\.disabled = true/);
  assert.match(deleteSource, /beginTableOperationLoading\('Eliminando agente SUNARP\.\.\.'\)/);
  assert.match(deleteSource, /finally \{[\s\S]*finish\(\)/);
  assert.match(agentsUiSource, /beginLoading: target => beginContextLoading\(target, 'Consultando historial\.\.\.'\)/);
  assert.match(accessUiSource, /function openEntityHistory\(entityType, recordId, displayName, options\)/);
  assert.match(accessUiSource, /settings\.beginLoading\(content\)/);
  assert.match(accessUiSource, /if \(typeof finishLoading === 'function'\) finishLoading\(\)/);
  assert.match(accessUiSource, /return loadNextPage\(\)/);
  assert.match(agentsUiSource, /SUNARPUI\.beginSectionLoading/);
  assert.doesNotMatch(agentsUiSource, /SUNARPUI\.beginLoading\(/);
});

test('Agentes SUNARP conserva el cierre del script incluido por la vista', () => {
  assert.ok(agentsUiSource.trimEnd().endsWith('</script>'));
});

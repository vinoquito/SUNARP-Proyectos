'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const codePath = path.join(__dirname, '..', 'Código.js');
const source = fs.readFileSync(codePath, 'utf8');

function createFixture() {
  let syncCalls = 0;
  let lastSyncRequest = null;
  const sandbox = {
    console,
    Logger: { log() {} }
  };

  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'Código.js' });

  // Aísla la publicación física y comprueba que el receptor la invoque una vez.
  sandbox.sincronizarDataServidores = function (request) {
    syncCalls += 1;
    lastSyncRequest = request || null;
    return { servidores: 3, telefonos: 2, anexos: 1 };
  };

  return {
    sandbox,
    get syncCalls() { return syncCalls; },
    get lastSyncRequest() { return lastSyncRequest; }
  };
}

function makeRequest(overrides) {
  return Object.assign({
    requestId: 'SYNC_TEST_001',
    origin: 'GLOBAL_PARAMETERS',
    source: 'GESTOR_INTRANET_MANTENIMIENTOS',
    entity: 'estructura_org',
    operation: 'REORGANIZE',
    siteId: 'SEDE_CENTRAL',
    recordIds: ['SC_ROOT', 'SC_CHILD'],
    records: [
      { id: 'SC_ROOT', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'GERENCIA', name: 'Gerencia General', order: 1, active: true },
      { id: 'SC_CHILD', sede_id: 'SEDE_CENTRAL', parent_id: 'SC_ROOT', tipo_estructura_id: 'UNIDAD_FUNCIONAL', name: 'Unidad Funcional', order: 1, active: true }
    ]
  }, overrides || {});
}

test('el receptor invoca directamente sincronizarDataServidores una sola vez', () => {
  const fixture = createFixture();
  const request = makeRequest();

  const result = fixture.sandbox.sincronizarEstructuraDesdeGlobalParameters(request);

  assert.equal(result.success, true);
  assert.equal(result.requestId, 'SYNC_TEST_001');
  assert.equal(result.operation, 'REORGANIZE');
  assert.deepEqual(
    JSON.parse(JSON.stringify(result.resumen)),
    { servidores: 3, telefonos: 2, anexos: 1 }
  );
  assert.equal(fixture.syncCalls, 1);
  assert.equal(fixture.lastSyncRequest.operation, 'REORGANIZE');
  assert.equal(fixture.lastSyncRequest.records.length, 2);
  assert.equal(fixture.lastSyncRequest.records.find(item => item.id === 'SC_CHILD').parent_id, 'SC_ROOT');
});

test('rechaza solicitudes que no proceden del CRUD de Global Parameters', () => {
  const fixture = createFixture();
  const request = makeRequest({ source: 'NAVEGADOR' });

  assert.throws(
    () => fixture.sandbox.sincronizarEstructuraDesdeGlobalParameters(request),
    /origen de la solicitud no está autorizado/
  );
  assert.equal(fixture.syncCalls, 0);
});

test('rechaza operaciones no admitidas antes de ejecutar la sincronización', () => {
  const fixture = createFixture();
  const request = makeRequest({ operation: 'READ' });

  assert.throws(
    () => fixture.sandbox.sincronizarEstructuraDesdeGlobalParameters(request),
    /no está permitida/
  );
  assert.equal(fixture.syncCalls, 0);
});

test('el punto de entrada no calcula firmas, no consulta el espejo ni espera', () => {
  const start = source.indexOf('function sincronizarEstructuraDesdeGlobalParameters');
  assert.notEqual(start, -1);
  const end = source.indexOf('\n}', start) + 2;
  const receiver = source.slice(start, end);

  assert.match(receiver, /const resumen = sincronizarDataServidores\(\{/);
  assert.doesNotMatch(receiver, /expectedStructureSnapshot|_esperarEspejo|_firmaEstructura|Utilities\.sleep|SpreadsheetApp\.openById/);
  assert.doesNotMatch(source, /MIRROR_WAIT_TIMEOUT_MS|MIRROR_POLL_INTERVAL_MS|_esperarEspejoEstructuraOrgDataServidores_|_firmaEstructuraOrgDataServidores_/);
});

test('sincronizarDataServidores abre Directorios telefónicos por ID y no depende del libro activo', () => {
  assert.match(
    source,
    /SpreadsheetApp\.openById\(\s*DATA_SERVIDORES_CONFIG\.SPREADSHEET_ID\s*\)/
  );
  assert.match(
    source,
    /SPREADSHEET_ID:\s*'1voZ8scqmrhy06J18cS1_rCPrxQADRXUq49x8Owxbg6E'/
  );
});


test('la instantánea completa de REORGANIZE reemplaza la sede aunque IMPORTRANGE conserve parent_id anterior', () => {
  const fixture = createFixture();
  const espejoAnterior = [
    { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 1, active: true },
    { id: 'MID_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'GERENCIA', name: 'Gerencia A', order: 1, active: true },
    { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'MID_A', tipo_estructura_id: 'UNIDAD_FUNCIONAL', name: 'Unidad A', order: 1, active: true },
    { id: 'OTHER_SITE', sede_id: 'ZR_I', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Otra sede', order: 1, active: true }
  ];
  const snapshotSuperior = [
    { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 1, active: true },
    { id: 'MID_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'GERENCIA', name: 'Gerencia A', order: 1, active: true },
    { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'UNIDAD_FUNCIONAL', name: 'Unidad A', order: 2, active: true }
  ];

  const actualizados = fixture.sandbox.aplicarSolicitudEstructuraOrgDataServidores_(
    espejoAnterior,
    { operation: 'REORGANIZE', siteId: 'SEDE_CENTRAL', records: snapshotSuperior }
  );
  const indice = fixture.sandbox.crearIndiceDataServidores_(actualizados, 'estructura_org');
  const ruta = fixture.sandbox.obtenerRutaEstructuraDataServidores_('CHILD_A', indice, 'ASIG_TEST');

  assert.deepEqual(Array.from(ruta, item => item.name), ['Órgano A', 'Unidad A']);
  assert.equal(actualizados.some(item => item.id === 'OTHER_SITE'), true);
  assert.equal(actualizados.find(item => item.id === 'CHILD_A').parent_id, 'ROOT_A');
});

test('la instantánea de REORGANIZE también refleja bajar una estructura a una dependencia inferior', () => {
  const fixture = createFixture();
  const espejoAnterior = [
    { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 1, active: true },
    { id: 'MID_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'GERENCIA', name: 'Gerencia A', order: 1, active: true },
    { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'UNIDAD_FUNCIONAL', name: 'Unidad A', order: 2, active: true }
  ];
  const snapshotInferior = [
    { id: 'ROOT_A', sede_id: 'SEDE_CENTRAL', parent_id: '', tipo_estructura_id: 'ORGANO', name: 'Órgano A', order: 1, active: true },
    { id: 'MID_A', sede_id: 'SEDE_CENTRAL', parent_id: 'ROOT_A', tipo_estructura_id: 'GERENCIA', name: 'Gerencia A', order: 1, active: true },
    { id: 'CHILD_A', sede_id: 'SEDE_CENTRAL', parent_id: 'MID_A', tipo_estructura_id: 'UNIDAD_FUNCIONAL', name: 'Unidad A', order: 1, active: true }
  ];

  const actualizados = fixture.sandbox.aplicarSolicitudEstructuraOrgDataServidores_(
    espejoAnterior,
    { operation: 'REORGANIZE', siteId: 'SEDE_CENTRAL', records: snapshotInferior }
  );
  const indice = fixture.sandbox.crearIndiceDataServidores_(actualizados, 'estructura_org');
  const ruta = fixture.sandbox.obtenerRutaEstructuraDataServidores_('CHILD_A', indice, 'ASIG_TEST');

  assert.deepEqual(Array.from(ruta, item => item.name), ['Órgano A', 'Gerencia A', 'Unidad A']);
});

test('las operaciones DELETE eliminan de la instantánea en memoria los IDs suprimidos', () => {
  const fixture = createFixture();
  const registros = [
    { id: 'ORG_A', sede_id: 'SEDE_CENTRAL', parent_id: '' },
    { id: 'ORG_B', sede_id: 'SEDE_CENTRAL', parent_id: '' }
  ];
  const actualizados = fixture.sandbox.aplicarSolicitudEstructuraOrgDataServidores_(
    registros,
    { operation: 'DELETE', recordIds: ['ORG_B'], records: [] }
  );
  assert.deepEqual(actualizados.map(item => item.id), ['ORG_A']);
});

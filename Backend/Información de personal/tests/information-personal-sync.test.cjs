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
  const sandbox = {
    console,
    Logger: { log() {} }
  };

  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'Código.js' });

  // Aísla la publicación física y comprueba que el receptor la invoque una vez.
  sandbox.sincronizarDataServidores = function () {
    syncCalls += 1;
    return { servidores: 3, telefonos: 2, anexos: 1 };
  };

  return {
    sandbox,
    get syncCalls() { return syncCalls; }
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
    recordIds: ['SC_ROOT', 'SC_CHILD']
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

  assert.match(receiver, /const resumen = sincronizarDataServidores\(\)/);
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

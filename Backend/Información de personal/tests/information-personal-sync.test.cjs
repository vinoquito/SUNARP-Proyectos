'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const codePath = path.join(__dirname, '..', 'Código.js');
const source = fs.readFileSync(codePath, 'utf8');

const spreadsheetId = '1voZ8scqmrhy06J18cS1_rCPrxQADRXUq49x8Owxbg6E';
const headers = [
  'id',
  'sede_id',
  'parent_id',
  'tipo_estructura_id',
  'name',
  'order',
  'active'
];

function createFixture(records) {
  let virtualNow = 0;
  let syncCalls = 0;
  const openedIds = [];
  const values = [
    headers,
    ...records.map(record => headers.map(header => record[header] === undefined ? '' : record[header]))
  ];

  class VirtualDate extends Date {
    static now() {
      return virtualNow;
    }
  }

  const sheet = {
    getName() {
      return 'estructura_org';
    },
    getLastRow() {
      return values.length;
    },
    getLastColumn() {
      return headers.length;
    },
    getRange(startRow, startColumn, rowCount, columnCount) {
      return {
        getValues() {
          return values
            .slice(startRow - 1, startRow - 1 + rowCount)
            .map(row => row.slice(startColumn - 1, startColumn - 1 + columnCount));
        }
      };
    }
  };

  const spreadsheet = {
    getSheetByName(name) {
      return name === 'estructura_org' ? sheet : null;
    }
  };

  const sandbox = {
    console,
    Date: VirtualDate,
    Logger: { log() {} },
    SpreadsheetApp: {
      openById(id) {
        openedIds.push(id);
        assert.equal(id, spreadsheetId);
        return spreadsheet;
      }
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest(_algorithm, value) {
        return Array.from(crypto.createHash('sha256').update(String(value), 'utf8').digest());
      },
      base64Encode(bytes) {
        return Buffer.from(bytes).toString('base64');
      },
      sleep(milliseconds) {
        virtualNow += milliseconds;
      }
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'Código.js' });

  // Sustituye solo la publicación para probar el contrato del receptor
  // sin modificar hojas de salida en esta prueba unitaria.
  sandbox.sincronizarDataServidores = function () {
    syncCalls += 1;
    return { servidores: 3, telefonos: 2, anexos: 1 };
  };

  return {
    sandbox,
    openedIds,
    get syncCalls() { return syncCalls; }
  };
}

function makeRequest(sandbox, records, overrides) {
  return Object.assign({
    requestId: 'SYNC_TEST_001',
    origin: 'GLOBAL_PARAMETERS',
    source: 'GESTOR_INTRANET_MANTENIMIENTOS',
    entity: 'estructura_org',
    operation: 'REORGANIZE',
    siteId: 'SEDE_CENTRAL',
    recordIds: records.map(record => record.id),
    expectedStructureSnapshot: sandbox._firmaEstructuraOrgDataServidores_(records)
  }, overrides || {});
}

const structure = [
  {
    id: 'SC_ROOT',
    sede_id: 'SEDE_CENTRAL',
    parent_id: '',
    tipo_estructura_id: 'GERENCIA',
    name: 'Gerencia General',
    order: 1,
    active: true
  },
  {
    id: 'SC_CHILD',
    sede_id: 'SEDE_CENTRAL',
    parent_id: 'SC_ROOT',
    tipo_estructura_id: 'UNIDAD_FUNCIONAL',
    name: 'Unidad Funcional',
    order: 2,
    active: false
  }
];

test('el receptor acepta una solicitud válida, verifica los siete campos y sincroniza una sola vez', () => {
  const fixture = createFixture(structure);
  const request = makeRequest(fixture.sandbox, structure);

  const result = fixture.sandbox.sincronizarEstructuraDesdeGlobalParameters(request);

  assert.equal(result.success, true);
  assert.equal(result.requestId, 'SYNC_TEST_001');
  assert.equal(result.operation, 'REORGANIZE');
  assert.equal(result.espejoVerificado.recordCount, 2);
  assert.deepEqual(
    JSON.parse(JSON.stringify(result.resumen)),
    { servidores: 3, telefonos: 2, anexos: 1 }
  );
  assert.equal(fixture.syncCalls, 1);
  assert.deepEqual(fixture.openedIds, [spreadsheetId]);
});

test('rechaza solicitudes que no proceden del CRUD de Global Parameters', () => {
  const fixture = createFixture(structure);
  const request = makeRequest(fixture.sandbox, structure, {
    source: 'NAVEGADOR'
  });

  assert.throws(
    () => fixture.sandbox.sincronizarEstructuraDesdeGlobalParameters(request),
    /origen de la solicitud no está autorizado/
  );
  assert.equal(fixture.syncCalls, 0);
  assert.equal(fixture.openedIds.length, 0);
});

test('no sincroniza cuando el espejo no refleja la instantánea maestra', () => {
  const fixture = createFixture(structure);
  const request = makeRequest(fixture.sandbox, structure, {
    expectedStructureSnapshot: {
      recordCount: structure.length + 1,
      sha256: crypto.createHash('sha256').update('estructura pendiente').digest('base64')
    }
  });

  assert.throws(
    () => fixture.sandbox.sincronizarEstructuraDesdeGlobalParameters(request),
    /no se actualizó/
  );
  assert.equal(fixture.syncCalls, 0);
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

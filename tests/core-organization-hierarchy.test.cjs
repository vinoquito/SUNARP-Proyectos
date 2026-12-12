const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sourcePath = path.join(
  __dirname, '..', 'Backend', 'SUNARP Core', 'CoreOrganizationHierarchy.js'
);
const source = fs.readFileSync(sourcePath, 'utf8');
const sandbox = vm.createContext({});
vm.runInContext(source, sandbox, { filename: 'CoreOrganizationHierarchy.js' });

function fixture() {
  return {
    sites: [
      { id: 'SEDE_1', name: 'Sede Uno', active: true },
      { id: 'SEDE_2', name: 'Sede Dos', active: true }
    ],
    records: [
      { id: 'ORG_A', name: 'Gerencia General', parent_id: '', sede_id: 'SEDE_1', order: 1, active: true },
      { id: 'ORG_B', name: 'Oficina de Asesoría', parent_id: 'ORG_A', sede_id: 'SEDE_1', order: 1, active: true },
      { id: 'ORG_C', name: 'Unidad de Contratos', parent_id: 'ORG_B', sede_id: 'SEDE_1', order: 1, active: true },
      { id: 'ORG_D', name: 'Unidad de Archivo', parent_id: 'ORG_B', sede_id: 'SEDE_1', order: 2, active: true },
      { id: 'ORG_E', name: 'Oficina Desactivada', parent_id: 'ORG_A', sede_id: 'SEDE_1', order: 3, active: false },
      { id: 'ORG_F', name: 'Jefatura Zonal', parent_id: '', sede_id: 'SEDE_2', order: 1, active: true }
    ]
  };
}

test('construye jerarquía, rutas e índices de hijos ordenados por sede', () => {
  const data = fixture();
  const hierarchy = sandbox.buildOrganizationHierarchy(data.records, { sites: data.sites });

  assert.equal(hierarchy.total, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(hierarchy.roots.map(node => node.id))), ['ORG_A', 'ORG_F']);
  const contractUnit = hierarchy.nodes.find(node => node.id === 'ORG_C');
  assert.equal(contractUnit.path, 'Gerencia General / Oficina de Asesoría / Unidad de Contratos');
  assert.deepEqual(JSON.parse(JSON.stringify(contractUnit.orderPath)), [
    { order: 1, name: 'Gerencia General' },
    { order: 1, name: 'Oficina de Asesoría' },
    { order: 1, name: 'Unidad de Contratos' }
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(contractUnit.ancestorIds)), ['ORG_A', 'ORG_B']);
  assert.deepEqual(JSON.parse(JSON.stringify(contractUnit.descendantIds)), []);
  const office = hierarchy.nodes.find(node => node.id === 'ORG_B');
  assert.deepEqual(JSON.parse(JSON.stringify(office.childrenIds)), ['ORG_C', 'ORG_D']);
  assert.equal(hierarchy.nodes.some(node => node.id === 'ORG_E'), false);
});

test('permite cortar el árbol desde una raíz autorizada sin cambiar el catálogo original', () => {
  const data = fixture();
  // El consumidor entrega solo los nodos previamente autorizados.
  const authorizedRecords = data.records.filter(node =>
    ['ORG_B', 'ORG_C', 'ORG_D'].includes(node.id)
  );
  const hierarchy = sandbox.buildOrganizationHierarchy(authorizedRecords, {
    sites: data.sites,
    rootIds: ['ORG_B']
  });
  const root = hierarchy.roots.find(node => node.id === 'ORG_B');
  assert.ok(root);
  assert.equal(root.parent_id, '');
  assert.equal(root.path, 'Oficina de Asesoría');
  assert.equal(data.records.find(node => node.id === 'ORG_B').parent_id, 'ORG_A');
  assert.equal(hierarchy.nodes.some(node => node.id === 'ORG_A'), false);
});

test('permite incluir nodos inactivos solo cuando se solicita para resolver rutas históricas', () => {
  const data = fixture();
  const activeOnly = sandbox.buildOrganizationHierarchy(data.records, { sites: data.sites });
  assert.equal(activeOnly.nodes.some(node => node.id === 'ORG_E'), false);

  const historical = sandbox.buildOrganizationHierarchy(data.records, {
    includeInactive: true,
    sites: data.sites
  });
  const inactiveNode = historical.nodes.find(node => node.id === 'ORG_E');
  assert.ok(inactiveNode);
  assert.equal(inactiveNode.path, 'Gerencia General / Oficina Desactivada');
  assert.deepEqual(JSON.parse(JSON.stringify(inactiveNode.orderPath)), [
    { order: 1, name: 'Gerencia General' },
    { order: 3, name: 'Oficina Desactivada' }
  ]);
});

test('resuelve ruta exacta dentro de una sede y no depende de nombres de otra sede', () => {
  const data = fixture();
  const result = sandbox.resolveOrganizationPath(
    data.records,
    'SEDE_1',
    ['Gerencia General', 'Oficina de Asesoría', 'Unidad de Contratos'],
    { sites: data.sites }
  );
  assert.equal(result.id, 'ORG_C');
  assert.equal(result.path, 'Gerencia General / Oficina de Asesoría / Unidad de Contratos');
  assert.deepEqual(JSON.parse(JSON.stringify(result.ancestorIds)), ['ORG_A', 'ORG_B']);
  assert.throws(() => sandbox.resolveOrganizationPath(
    data.records, 'SEDE_2', ['Gerencia General'], { sites: data.sites }
  ), /no se encontró el nivel organizacional/);
});

test('obtiene antecesores y descendientes sin duplicar la lógica en consumidores', () => {
  const data = fixture();
  const ancestors = sandbox.getOrganizationAncestors(data.records, 'ORG_C', { sites: data.sites });
  const withSelf = sandbox.getOrganizationAncestors(data.records, 'ORG_C', {
    sites: data.sites,
    includeSelf: true
  });
  const descendants = sandbox.getOrganizationDescendants(data.records, 'ORG_B', { sites: data.sites });
  assert.deepEqual(JSON.parse(JSON.stringify(ancestors.map(node => node.id))), ['ORG_A', 'ORG_B']);
  assert.deepEqual(JSON.parse(JSON.stringify(withSelf.map(node => node.id))), ['ORG_A', 'ORG_B', 'ORG_C']);
  assert.deepEqual(JSON.parse(JSON.stringify(descendants.map(node => node.id))), ['ORG_C', 'ORG_D']);
});

test('rechaza IDs duplicados, padres inexistentes o inactivos y cruces de sede', () => {
  const data = fixture();
  assert.throws(() => sandbox.buildOrganizationHierarchy([
    ...data.records,
    { id: 'ORG_A', name: 'Duplicado', parent_id: '', sede_id: 'SEDE_1' }
  ]), /identificador organizacional duplicado/);
  assert.throws(() => sandbox.buildOrganizationHierarchy([
    { id: 'ORG_X', name: 'Nodo', parent_id: 'ORG_MISSING', sede_id: 'SEDE_1' }
  ]), /padre inexistente/);
  assert.throws(() => sandbox.buildOrganizationHierarchy([
    { id: 'ORG_PARENT', name: 'Padre', parent_id: '', sede_id: 'SEDE_1', active: false },
    { id: 'ORG_CHILD', name: 'Hijo', parent_id: 'ORG_PARENT', sede_id: 'SEDE_1', active: true }
  ]), /padre inactivo/);
  assert.throws(() => sandbox.buildOrganizationHierarchy([
    { id: 'ORG_PARENT', name: 'Padre', parent_id: '', sede_id: 'SEDE_1' },
    { id: 'ORG_CHILD', name: 'Hijo', parent_id: 'ORG_PARENT', sede_id: 'SEDE_2' }
  ]), /padre de otra sede/);
});

test('rechaza ciclos, sedes desconocidas y rutas ambiguas', () => {
  const data = fixture();
  assert.throws(() => sandbox.buildOrganizationHierarchy([
    { id: 'ORG_X', name: 'X', parent_id: 'ORG_Y', sede_id: 'SEDE_1' },
    { id: 'ORG_Y', name: 'Y', parent_id: 'ORG_X', sede_id: 'SEDE_1' }
  ]), /ciclo en estructura_org.parent_id/);
  assert.throws(() => sandbox.buildOrganizationHierarchy([
    { id: 'ORG_X', name: 'X', parent_id: '', sede_id: 'SEDE_UNKNOWN' }
  ], { sites: data.sites }), /sede inexistente o inactiva/);
  assert.throws(() => sandbox.resolveOrganizationPath([
    { id: 'ROOT_1', name: 'Gerencia', parent_id: '', sede_id: 'SEDE_1' },
    { id: 'ROOT_2', name: 'Gerencia', parent_id: '', sede_id: 'SEDE_1' }
  ], 'SEDE_1', ['Gerencia'], { sites: data.sites }), /es ambiguo/);
});

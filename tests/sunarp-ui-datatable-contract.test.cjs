const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const dataTable = fs.readFileSync(
  path.join(root, 'Backend/SUNARP UI/UIDataTableScripts.html'),
  'utf8'
);
const shellUi = fs.readFileSync(
  path.join(root, 'Backend/SUNARP UI/UIScripts.html'),
  'utf8'
);
const layout = fs.readFileSync(
  path.join(root, 'Backend/SUNARP UI/UILayout.html'),
  'utf8'
);
const uiLoader = fs.readFileSync(
  path.join(root, 'Backend/SUNARP UI/UI.js'),
  'utf8'
);
const appShell = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/Código.js'),
  'utf8'
);
const accessScripts = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/AccessManagementScripts.html'),
  'utf8'
);
const directoryScripts = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/DirectoryScripts.html'),
  'utf8'
);
const normativeScripts = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/NormativeDocumentsScripts.html'),
  'utf8'
);
const agentsScripts = fs.readFileSync(
  path.join(root, 'Backend/Gestor de intranet SUNARP/AgentsSunarpScripts.html'),
  'utf8'
);

test('DataTable centraliza Ver, Limpiar filtros y exportación', () => {
  assert.match(dataTable, /label: 'Ver'/);
  assert.match(dataTable, /function openRecordDetails\(row\)/);
  assert.match(dataTable, /function clearFilters\(\)/);
  assert.match(dataTable, /dataset\.dtClearFilters/);
  assert.match(dataTable, /function exportTable\(format\)/);
  assert.match(dataTable, /options\.exportData/);
  assert.match(dataTable, /getFilteredData\(\)/);
  assert.match(dataTable, /dataset\.dtExport/);
});

test('el DataTable oculta Historial y Eliminar para el rol efectivo Editor', () => {
  assert.match(shellUi, /function getCurrentRoleName\(\)/);
  assert.match(shellUi, /getCurrentRoleName\s*,/);
  assert.match(dataTable, /isEditorRole/);
  assert.match(dataTable, /historial\|eliminar/);
  assert.match(dataTable, /getCurrentRoleName/);
});

test('el encabezado no tiene monograma y SUNARP UI carga los exportadores', () => {
  assert.doesNotMatch(layout, /sunarp-brand-mark/);
  assert.match(layout, /Gestor de contenidos Sunarp/);
  assert.match(uiLoader, /xlsx@0\.18\.5/);
  assert.match(uiLoader, /jspdf-autotable/);
});


test('las páginas integran filtros externos y exportación paginada de usuarios', () => {
  assert.ok(accessScripts.includes('externalFilters: config.externalFilters || []'));
  assert.ok(accessScripts.includes('onClearFilters: config.onClearFilters'));
  assert.ok(accessScripts.includes('externalFilters: ['));
  assert.ok(accessScripts.includes('exportData: async params => {'));
  assert.ok(directoryScripts.includes('externalFilters: () => {'));
  assert.ok(normativeScripts.includes('externalFilters: () => {'));
  assert.ok(agentsScripts.includes('externalFilters: () => {'));
});

test('el menú requiere módulos registrados y activos en el contexto de Core', () => {
  assert.ok(appShell.includes('function _isRegisteredNavigationModule_(auth, item)'));
  assert.ok(appShell.includes('auth.permissionsCatalog'));
  assert.ok(appShell.includes('auth.modules'));
  assert.ok(appShell.includes('hasNewVisibleParent'));
});

test('DataTable resuelve selectores externos dinámicos cuando se limpian filtros en cascada', () => {
  assert.ok(dataTable.includes("typeof options.externalFilters === 'function'"));
  assert.ok(dataTable.includes('externalFilterSource'));
});

test('la ficha de detalle excluye identificadores técnicos y sus arreglos', () => {
  assert.ok(dataTable.includes('id_.*'));
  assert.ok(dataTable.includes('.*_ids'));
  assert.ok(dataTable.includes('sede_ids') === false);
});


test('Anterior/Siguiente permanecen debajo de la tabla y el tamaño de página arriba', () => {
  const tableMarkup = dataTable.indexOf('<div class="sunarp-datatable-wrap">');
  const mainFooterMarkup = dataTable.indexOf('<div class="sunarp-datatable-footer">');
  const paginationFooterMarkup = dataTable.indexOf('<div class="sunarp-datatable-pagination-footer">');
  const previousButton = dataTable.indexOf('data-dt-prev', paginationFooterMarkup);
  const nextButton = dataTable.indexOf('data-dt-next', previousButton);
  assert.ok(tableMarkup >= 0 && mainFooterMarkup > tableMarkup);
  assert.ok(paginationFooterMarkup > mainFooterMarkup);
  assert.ok(previousButton > paginationFooterMarkup && nextButton > previousButton);
  assert.ok(dataTable.includes('root.insertBefore(footer, tableWrap);'));
  assert.ok(dataTable.includes("const footerPageSize = root.querySelector('.sunarp-datatable-page-size');"));
  assert.doesNotMatch(dataTable, /footerPagination/);
});

test('Ver, Excel y PDF comparten los campos que se muestran al editar Agentes SUNARP', () => {
  assert.match(dataTable, /function resolveRecordFields\\(\\)/);
  assert.match(dataTable, /const recordFields = resolveRecordFields\\(\\)/);
  assert.match(dataTable, /const configuredRecordFields = resolveRecordFields\\(\\)/);
  assert.match(dataTable, /getRecordFieldValue\\(column, row\\)/);
  assert.match(agentsScripts, /recordFields: getAgentRecordFields/);
  assert.match(agentsScripts, /agentFieldLabel\\('id'\\)/);
  assert.match(agentsScripts, /agentFieldLabel\\('url_destination'\\)/);

  const schemaStart = agentsScripts.indexOf('const AGENT_RECORD_FIELD_DEFINITIONS = [');
  const schemaEnd = agentsScripts.indexOf('];', schemaStart);
  assert.ok(schemaStart >= 0 && schemaEnd > schemaStart);
  const schema = agentsScripts.slice(schemaStart, schemaEnd);
  [
    "key: 'id'", "key: 'sede'", "key: 'nombre'", "key: 'departamento'",
    "key: 'provincia'", "key: 'distrito'", "key: 'direccion'",
    "key: 'referencia'", "key: 'url_destination'"
  ].forEach(field => assert.ok(schema.includes(field), 'Falta ' + field));
  assert.doesNotMatch(schema, /active/);
  assert.match(agentsScripts, /agentFieldLabel\\(key\\)/);
});

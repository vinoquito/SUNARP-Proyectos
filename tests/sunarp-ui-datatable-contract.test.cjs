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

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const gestor = path.join(__dirname, '../Backend/Gestor de intranet SUNARP');
const read = name => fs.readFileSync(path.join(gestor, name), 'utf8');

test('los siete módulos delegan campos simples en SUNARP UI', () => {
  for (const name of [
    'DirectoryScripts.html',
    'AccessManagementScripts.html',
    'AgentsSunarpScripts.html',
    'GeographicMaintenanceScripts.html',
    'SiteOrganizationMaintenanceScripts.html',
    'PersonnelTelephoneMaintenanceScripts.html',
    'SecurityMaintenanceScripts.html'
  ]) {
    assert.match(read(name), /SUNARPUI\.createField\s*\(/, name);
  }
});

test('los módulos que crean botones delegan en SUNARP UI y no duplican el DOM del botón', () => {
  for (const name of [
    'DirectoryScripts.html',
    'AccessManagementScripts.html',
    'GeographicMaintenanceScripts.html',
    'SecurityMaintenanceScripts.html'
  ]) {
    const source = read(name);
    assert.match(source, /SUNARPUI\.createButton\s*\(/, name);
    assert.doesNotMatch(source, /document\.createElement\(['"]button['"]\)/, name);
  }
  assert.doesNotMatch(read('DirectoryScripts.html'), /document\.createElement\(['"]textarea['"]\)/);
});

test('Administración de accesos utiliza el loader localizado compartido', () => {
  assert.match(read('AccessManagementScripts.html'), /SUNARPUI\.beginSectionLoading\s*\(/);
  assert.doesNotMatch(read('AccessManagementScripts.html'), /access-element-loader|access-local-loader-spinner/);
  assert.doesNotMatch(read('ViewAccesos.html'), /access-element-loader|access-local-loader-spinner|access-local-loader-message/);
});

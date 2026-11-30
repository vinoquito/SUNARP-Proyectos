const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const gestor = path.join(__dirname, '../Backend/Gestor de intranet SUNARP');
const read = name => fs.readFileSync(path.join(gestor, name), 'utf8');

test('los módulos con columna de estado consumen SUNARP UI createStatusAction', () => {
  for (const name of [
    'DirectoryScripts.html',
    'AccessManagementScripts.html',
    'AgentsSunarpScripts.html',
    'SiteOrganizationMaintenanceScripts.html'
  ]) {
    assert.match(read(name), /SUNARPUI\.createStatusAction\s*\(/, name);
  }
});

test('las confirmaciones migradas pasan por SUNARP UI', () => {
  for (const name of [
    'DirectoryScripts.html',
    'AccessManagementScripts.html',
    'AgentsSunarpScripts.html',
    'GeographicMaintenanceScripts.html',
    'SiteOrganizationMaintenanceScripts.html'
  ]) {
    const source = read(name);
    assert.doesNotMatch(source, /window\.confirm\s*\(/, name);
    assert.doesNotMatch(source, /Swal\.fire\s*\(/, name);
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const gestor = path.join(__dirname, '../Backend/Gestor de intranet SUNARP');
const read = name => fs.readFileSync(path.join(gestor, name), 'utf8');

test('todos los módulos con estado inline consumen SUNARP UI createStatusAction', () => {
  for (const name of [
    'DirectoryScripts.html',
    'AccessManagementScripts.html',
    'AgentsSunarpScripts.html',
    'SiteOrganizationMaintenanceScripts.html',
    'PersonnelTelephoneMaintenanceScripts.html',
    'SecurityMaintenanceScripts.html'
  ]) {
    assert.match(read(name), /SUNARPUI\.createStatusAction\s*\(/, name);
  }
});

test('las confirmaciones de módulos se centralizan en SUNARP UI', () => {
  for (const name of [
    'DirectoryScripts.html',
    'AccessManagementScripts.html',
    'AgentsSunarpScripts.html',
    'GeographicMaintenanceScripts.html',
    'SiteOrganizationMaintenanceScripts.html',
    'PersonnelTelephoneMaintenanceScripts.html',
    'SecurityMaintenanceScripts.html'
  ]) {
    const source = read(name);
    assert.doesNotMatch(source, /window\.confirm\s*\(/, name);
    assert.doesNotMatch(source, /Swal\.fire\s*\(/, name);
  }
});

test('los dos servicios de mantenimiento usan el método transversal setRecordStatus', () => {
  for (const name of ['SiteOrganizationMaintenanceService.js', 'PersonnelTelephoneMaintenanceService.js']) {
    const source = fs.readFileSync(path.join(gestor, name), 'utf8');
    assert.match(source, /SUNARPCore\.setRecordStatus\(/, name);
    assert.doesNotMatch(source, /SUNARPCore\.updateRecord\([\s\S]{0,240}\{\s*active\s*:/, name);
  }
});

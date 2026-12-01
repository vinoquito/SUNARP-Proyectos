const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const gestor = path.join(root, 'Backend', 'Gestor de intranet SUNARP');
const ui = path.join(root, 'Backend', 'SUNARP UI');
const read = (base, name) => fs.readFileSync(path.join(base, name), 'utf8');

test('los botones Nuevo de mantenimiento usan la variante primaria de SUNARP UI', () => {
  const geographic = read(gestor, 'GeographicMaintenanceScripts.html');
  const security = read(gestor, 'SecurityMaintenanceScripts.html');
  const organization = read(gestor, 'SiteOrganizationMaintenanceScripts.html');
  const personnel = read(gestor, 'PersonnelTelephoneMaintenanceScripts.html');

  const geographicHelper = geographic.slice(
    geographic.indexOf('function geoCreateButton'),
    geographic.indexOf('function geoBeginLoading')
  );
  assert.match(geographicHelper, /variant: 'primary'/);
  assert.match(geographicHelper, /!\/\^sunarp-btn--\//);

  const securityHelper = security.slice(
    security.indexOf('function button(label'),
    security.indexOf('function configFor(entity)')
  );
  assert.match(securityHelper, /variantClass/);
  assert.match(securityHelper, /variant: variant/);

  assert.match(organization, /SUNARPUI\.createButton\(\{\s*label: 'Nuevo registro',\s*variant: 'primary'/);
  assert.match(personnel, /SUNARPUI\.createButton\(\{\s*label: 'Nuevo registro',\s*variant: 'primary'/);
  assert.doesNotMatch(organization, /el\('button', 'sunarp-btn sunarp-btn--primary', 'Nuevo registro'\)/);
  assert.doesNotMatch(personnel, /element\('button', 'sunarp-btn sunarp-btn--primary', 'Nuevo registro'\)/);
});

test('Seguridad informa visualmente que los registros esenciales no se pueden desactivar', () => {
  const uiSource = read(ui, 'UIScripts.html');
  const security = read(gestor, 'SecurityMaintenanceScripts.html');
  const service = read(gestor, 'SecurityMaintenanceService.js');

  assert.match(uiSource, /showUnavailableAction/);
  assert.match(uiSource, /button\.disabled = state\.pending \|\| options\.disabled === true \|\| !canChange/);
  assert.match(security, /canChange: active => !locked \|\| active === false/);
  assert.match(security, /showUnavailableAction: true/);
  assert.match(security, /unavailableActionTitle:/);
  assert.match(service, /_securityMaintenanceIsProtected_\(config\.key, record\)/);
  assert.match(service, /_securityMaintenanceAssertNoReferences_\(config\.key, record\[config\.idField\]\)/);
});

test('Permisos obtiene el nombre de la fila del backend o del mismo catálogo usado por el selector', () => {
  const source = read(gestor, 'AccessManagementScripts.html');
  const start = source.indexOf('function renderPermissions(host)');
  const end = source.indexOf('function openPermissionModal(row)', start);
  assert.ok(start >= 0 && end > start);
  const render = source.slice(start, end);
  assert.match(render, /const moduleNamesById = new Map/);
  assert.match(render, /item\.modulo_nombre/);
  assert.match(render, /moduleNamesById\.get\(moduleId\)/);
  assert.match(render, /key: 'modulo_nombre', label: 'Módulo'/);
});

test('Información de personal y Agentes conservan el loader en la tarjeta durante el render de la tabla', () => {
  const directory = read(gestor, 'DirectoryScripts.html');
  const agents = read(gestor, 'AgentsSunarpScripts.html');
  assert.match(directory, /requestedHost\.closest\('\.sunarp-card'\)/);
  assert.match(agents, /table\.closest\('\.sunarp-card'\)/);
});

test('Ubicación de Agentes presenta departamento, provincia y distrito sin títulos repetidos', () => {
  const agents = read(gestor, 'AgentsSunarpScripts.html');
  const view = read(gestor, 'ViewAgentesSunarp.html');
  assert.match(agents, /label: 'Ubicación'/);
  assert.match(agents, /\.filter\(Boolean\)\.join\(' \/ '\)/);
  assert.match(agents, /record\.departamento,[\s\S]*?record\.provincia,[\s\S]*?record\.distrito/);
  assert.doesNotMatch(agents, /\['Departamento',\s*record\.departamento\]/);
  assert.doesNotMatch(agents, /\['Provincia',\s*record\.provincia\]/);
  assert.doesNotMatch(agents, /\['Distrito',\s*record\.distrito\]/);
  assert.doesNotMatch(view, /agents-sunarp-ubigeo-line/);
});

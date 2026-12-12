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


test('las vistas usan exclusivamente la cabecera del shell y no repiten título o descripción', () => {
  const maintenanceView = read(gestor, 'ViewMantenimientos.html');
  const directoryView = read(gestor, 'ViewDirectorios.html');
  const agentsView = read(gestor, 'ViewAgentesSunarp.html');

  const securityStart = maintenanceView.indexOf('<section data-app-view="seguridad"');
  const securityView = maintenanceView.slice(securityStart);
  assert.doesNotMatch(securityView, /maintenance-section-heading|<h2>|<p>/);

  assert.doesNotMatch(directoryView, /directory-page-heading|<h2>|<header/);
  assert.doesNotMatch(agentsView, /directory-page-heading|<h2>|<header/);
});

test('los filtros y el aviso de ámbito están dentro de la misma tarjeta que la tabla', () => {
  const directoryView = read(gestor, 'ViewDirectorios.html');
  const agentsView = read(gestor, 'ViewAgentesSunarp.html');

  const directoryCardStart = directoryView.indexOf('<article class="sunarp-card">');
  const directoryCardEnd = directoryView.indexOf('</article>', directoryCardStart);
  const directoryCard = directoryView.slice(directoryCardStart, directoryCardEnd);
  assert.ok(directoryCard.indexOf('sunarp-filter-bar') >= 0);
  assert.ok(directoryCard.indexOf('directorySedeFilter') >= 0);
  assert.ok(directoryCard.indexOf('directoryHierarchyFilters') >= 0);
  assert.ok(directoryCard.indexOf('directoryCargoFilter') >= 0);
  assert.ok(directoryCard.indexOf('directoryTableContainer') >= 0);

  const agentsCardStart = agentsView.indexOf('<article class="sunarp-card">');
  const agentsCardEnd = agentsView.indexOf('</article>', agentsCardStart);
  const agentsCard = agentsView.slice(agentsCardStart, agentsCardEnd);
  assert.ok(agentsCard.indexOf('sunarp-filter-bar') >= 0);
  assert.ok(agentsCard.indexOf('agentsSunarpSedeFilter') >= 0);
  assert.ok(agentsCard.indexOf('agentsSunarpScopeNotice') >= 0);
  assert.ok(agentsCard.indexOf('agentsSunarpTable') >= 0);
});

test('el encabezado geográfico agrupa el título y la descripción en bloque vertical', () => {
  const geographic = read(gestor, 'GeographicMaintenanceScripts.html');
  const start = geographic.indexOf('function geoRenderTab()');
  const end = geographic.indexOf('function geoField(', start);
  const render = geographic.slice(start, end);
  assert.match(render, /const headingCopy = geoElement\('div', 'maintenance-section-copy'\)/);
  assert.match(render, /headingCopy\.appendChild\(geoElement\('h2'/);
  assert.match(render, /headingCopy\.appendChild\(geoElement\('p'/);
  assert.match(render, /heading\.appendChild\(headingCopy\)/);
});

test('todos los botones Nuevo/Nueva usan el icono semántico add de forma consistente', () => {
  const geographic = read(gestor, 'GeographicMaintenanceScripts.html');
  const security = read(gestor, 'SecurityMaintenanceScripts.html');
  const organization = read(gestor, 'SiteOrganizationMaintenanceScripts.html');
  const personnel = read(gestor, 'PersonnelTelephoneMaintenanceScripts.html');
  const directory = read(gestor, 'DirectoryScripts.html');
  const agents = read(gestor, 'AgentsSunarpScripts.html');
  const access = read(gestor, 'AccessManagementScripts.html');

  assert.match(geographic, /variant: 'primary',[\s\S]*?icon: 'add'/);
  assert.match(security, /icon: \/\^\(Nuevo\|Nueva\)\\b\/.test\(String\(label \|\| ''\)\) \? 'add'/);
  assert.match(organization, /label: 'Nuevo registro',[\s\S]*?icon: 'add'/);
  assert.match(personnel, /label: 'Nuevo registro',[\s\S]*?icon: 'add'/);
  assert.match(directory, /label: 'Nuevo servidor',[\s\S]*?icon: 'add'/);
  assert.match(agents, /label: 'Nuevo agente',[\s\S]*?icon: 'add'/);
  assert.match(access, /actions\.appendChild\(createButton\(actionLabel, 'primary', action, 'add'\)\)/);
  assert.doesNotMatch(directory, /icon: 'person_add'/);
  assert.doesNotMatch(agents, /icon: 'person_add'/);
});

test('la tabla de Agentes SUNARP no muestra ni busca la columna Dirección', () => {
  const agents = read(gestor, 'AgentsSunarpScripts.html');
  const tableStart = agents.indexOf('function renderTable()');
  const tableEnd = agents.indexOf('function renderSedes()', tableStart);
  const render = agents.slice(tableStart, tableEnd);
  assert.doesNotMatch(render, /key: 'direccion'|label: 'Dirección'/);
  assert.match(render, /searchPlaceholder: 'Buscar por agente, sede, departamento, provincia o distrito/);
});

test('Administración de accesos no repite el encabezado dentro de la tarjeta', () => {
  const accessView = read(gestor, 'ViewAccesos.html');
  const cardStart = accessView.indexOf('<div class="sunarp-card access-card">');
  const cardEnd = accessView.indexOf('</div>', accessView.indexOf('<div id="accessTabPanel"', cardStart));
  assert.ok(cardStart >= 0, 'Debe existir la tarjeta de Administración de accesos');
  assert.ok(cardEnd > cardStart, 'Debe conservarse el panel de pestañas dentro de la tarjeta');

  const card = accessView.slice(cardStart);
  assert.doesNotMatch(card, /access-page-heading|<h2>\s*Administración de accesos/);
  assert.doesNotMatch(card, /Gestiona usuarios, roles, permisos, ámbitos de acceso/);
  assert.match(card, /id="accessPageMessage"/);
  assert.match(card, /id="accessTabs"/);
  assert.match(card, /id="accessTabPanel"/);
});

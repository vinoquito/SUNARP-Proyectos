const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const gestor = path.join(root, 'Backend', 'Gestor de intranet SUNARP');
const uiRoot = path.join(root, 'Backend', 'SUNARP UI');
const read = (base, name) => fs.readFileSync(path.join(base, name), 'utf8');

const appSource = read(gestor, 'Código.js');
const layoutSource = read(uiRoot, 'UILayout.html');
const uiSource = read(uiRoot, 'UIScripts.html')
  .replace(/^<script>\s*/i, '')
  .replace(/\s*<\/script>\s*$/i, '');
const stylesSource = read(uiRoot, 'UIStyles.html');

function resolveShellConfig(auth, navigation, permissionCodes = []) {
  const moduleMap = new Map();
  const catalogPermissions = [];
  (auth.moduleAccess || []).forEach(access => {
    const module = access && access.module || {};
    const moduleId = String(module.modulo_id || module.codigo || '').trim();
    if (moduleId) {
      moduleMap.set(moduleId, Object.assign({ modulo_id: moduleId, active: true }, module));
    }
    (access.permissionCodes || []).forEach(code => {
      catalogPermissions.push({ codigo: code, modulo_id: moduleId, active: true });
    });
  });
  const authContext = Object.assign({}, auth, {
    modules: auth.modules || Array.from(moduleMap.values()),
    permissionsCatalog: auth.permissionsCatalog || catalogPermissions
  });
  const sandbox = vm.createContext({
    INTRANET_CONFIG: { APP_NAME: 'Pruebas del shell' },
    getAuthContext_: () => authContext,
    getNavigationItems_: () => navigation,
    _mergeMaintenanceNavigationItems_: items => items,
    _mergeAgentsSunarpNavigationItems_: items => items,
    _mergeNormativeDocumentsNavigationItems_: items => items,
    _accessIsActive_: value => value === true || String(value || '').trim().toUpperCase() === 'TRUE',
    hasPermission_: (_auth, code) => permissionCodes.includes(code),
    _accessIsGlobalAdministrator_: auth => (auth && auth.moduleAccess || []).some(access =>
      String(access && access.module && access.module.codigo || '').toUpperCase() === 'ACCESOS' &&
      String(access && access.role && access.role.nombre || '').toUpperCase() === 'ADMINISTRADOR'
    )
  });
  const start = appSource.indexOf('function getAppShellConfig()');
  const end = appSource.indexOf('function _mergeMaintenanceNavigationItems_', start);
  if (start < 0 || end <= start) {
    throw new Error('No se pudo aislar el contrato de configuración del shell.');
  }
  const shellFunctionsSource = appSource.slice(start, end);
  vm.runInContext(shellFunctionsSource, sandbox, { filename: 'Código.js shell contract' });
  return sandbox.getAppShellConfig();
}

test('el shell usa el nombre de la identidad y asigna el rol efectivo de cada módulo a su ruta', () => {
  const auth = {
    email: 'no-debe-mostrarse@sunarp.gob.pe',
    name: '<img src=x onerror=alert(1)> Ana María Pérez',
    moduleAccess: [
      {
        module: { codigo: 'INFORMACION_PERSONAL' },
        role: { nombre: 'Editor' },
        permissionCodes: ['INFORMACION_PERSONAL_VER']
      },
      {
        module: { codigo: 'ACCESOS' },
        role: { nombre: 'Administrador' },
        permissionCodes: ['ACCESOS_ADMINISTRAR']
      },
      {
        module: { codigo: 'AGENTES_SUNARP' },
        role: { nombre: 'Consulta' },
        permissionCodes: ['AGENTES_SUNARP_VER']
      }
    ]
  };
  const navigation = [
    { id: 'INFO', route: 'informacion-personal', label: 'Información', permissionCode: 'INFORMACION_PERSONAL_VER' },
    { id: 'ACCESS', route: 'accesos', label: 'Accesos', permissionCode: 'ACCESOS_ADMINISTRAR' },
    { id: 'AGENTS', route: 'agentes-sunarp', label: 'Agentes', permissionCode: 'AGENTES_SUNARP_VER' },
    { id: 'HOME', route: 'inicio', label: 'Inicio', permissionCode: '' }
  ];

  const result = resolveShellConfig(
    auth,
    navigation,
    ['INFORMACION_PERSONAL_VER', 'ACCESOS_ADMINISTRAR', 'AGENTES_SUNARP_VER']
  );

  assert.deepEqual(JSON.parse(JSON.stringify(result.user)), {
    name: '<img src=x onerror=alert(1)> Ana María Pérez',
    roleName: 'Varios roles'
  });
  assert.equal(Object.prototype.hasOwnProperty.call(result.user, 'email'), false);
  const rolesByRoute = Object.fromEntries(result.navigation.map(item => [item.route, item.roleName]));
  assert.equal(rolesByRoute['informacion-personal'], 'Editor');
  assert.equal(rolesByRoute.accesos, 'Administrador');
  assert.equal(rolesByRoute['agentes-sunarp'], 'Consulta');
  assert.equal(rolesByRoute.inicio, 'Varios roles');
});

test('Administración de accesos muestra el rol de ACCESOS cuando el permiso efectivo es AUDITORIA_VER', () => {
  const auth = {
    name: 'Persona de prueba',
    moduleAccess: [{
      module: { codigo: 'ACCESOS' },
      role: { nombre: 'Consulta' },
      permissionCodes: ['AUDITORIA_VER']
    }]
  };
  const result = resolveShellConfig(
    auth,
    [{ id: 'ACCESS', route: 'accesos', label: 'Accesos', permissionCode: 'ACCESOS_ADMINISTRAR' }],
    ['AUDITORIA_VER']
  );

  assert.equal(result.navigation[0].roleName, 'Consulta');
});

test('el shell no inventa un rol cuando la sesión no tiene asignaciones efectivas', () => {
  const result = resolveShellConfig(
    { name: 'Persona de prueba', moduleAccess: [] },
    [{ id: 'HOME', route: 'inicio', label: 'Inicio', permissionCode: '' }]
  );
  assert.equal(result.user.roleName, 'Sin rol asignado');
});

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(...tokens) { tokens.forEach(token => this.values.add(String(token))); }
  remove(...tokens) { tokens.forEach(token => this.values.delete(String(token))); }
  contains(token) { return this.values.has(String(token)); }
  toggle(token, force) {
    const value = force === undefined ? !this.contains(token) : Boolean(force);
    if (value) this.add(token);
    else this.remove(token);
    return value;
  }
}

class FakeElement {
  constructor(tagName = 'div') {
    this.tagName = String(tagName).toUpperCase();
    this.children = [];
    this.listeners = {};
    this.attributes = {};
    this.dataset = {};
    this.classList = new FakeClassList();
    this.style = {};
    this.hidden = false;
    this.inert = false;
    this.textContent = '';
    this.innerHTML = '';
    this.title = '';
    this.parentNode = null;
  }
  appendChild(child) {
    this.children.push(child);
    child.parentNode = this;
    return child;
  }
  replaceChildren(...children) {
    this.children = [];
    children.forEach(child => this.appendChild(child));
  }
  addEventListener(type, callback) {
    (this.listeners[type] ||= []).push(callback);
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; }
  removeAttribute(name) { delete this.attributes[name]; }
  remove() { this.removed = true; }
  async click() {
    for (const callback of this.listeners.click || []) {
      await callback({ preventDefault() {}, target: this });
    }
  }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
}

function createShellUi(config, initialWidth = 1024, storedPreference = null) {
  const ids = [
    'sunarpLoader', 'sunarpShell', 'sunarpSidebar', 'sunarpSidebarOverlay',
    'sunarpMobileMenuButton', 'sunarpSidebarToggleButton', 'sunarpSidebarToggleIcon',
    'sunarpNavigation', 'sunarpBrandName', 'sunarpUserProfile', 'sunarpUserName',
    'sunarpUserRole', 'sunarpPageActions', 'sunarpBreadcrumbs',
    'sunarpPageTitle', 'sunarpPageDescription', 'sunarpModalLayer',
    'sunarpModalTitle', 'sunarpModalBody', 'sunarpModalFooter', 'sunarpToastRegion'
  ];
  const elements = Object.fromEntries(ids.map(id => [id, new FakeElement()]));
  const document = {
    readyState: 'complete',
    body: Object.assign(new FakeElement('body'), { style: {} }),
    listeners: {},
    querySelector(selector) {
      return selector.startsWith('#') ? elements[selector.slice(1)] || null : null;
    },
    querySelectorAll() { return []; },
    getElementById(id) { return elements[id] || null; },
    createElement(tagName) { return new FakeElement(tagName); },
    createDocumentFragment() { return new FakeElement('fragment'); },
    addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); },
    dispatchEvent() { return true; }
  };
  const storage = new Map();
  if (storedPreference !== null) storage.set('sunarp.ui.sidebar.collapsed.v1', storedPreference);
  const window = {
    innerWidth: initialWidth,
    listeners: {},
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); },
    setTimeout() { return 1; },
    clearTimeout() {}
  };
  const run = {
    withSuccessHandler(callback) { this.success = callback; return this; },
    withFailureHandler(callback) { this.failure = callback; return this; },
    getAppShellConfig() { this.success(config); }
  };
  const context = {
    window,
    document,
    console: { log() {}, info() {}, warn() {}, error() {} },
    Node: FakeElement,
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options && options.detail; } },
    google: { script: { run } },
    setTimeout: window.setTimeout,
    clearTimeout: window.clearTimeout
  };
  vm.runInNewContext(uiSource, context, { filename: 'UIScripts.html' });
  document.listeners.DOMContentLoaded[0]();
  return { window, document, elements, storage, ui: window.SUNARPUI };
}

test('SUNARP UI renderiza nombre y rol como texto y actualiza el rol al cambiar de módulo', () => {
  const rawName = '<img src=x onerror=alert(1)> Ana María Pérez';
  const shell = createShellUi({
    appName: 'Gestor SUNARP',
    user: { name: rawName, roleName: 'Varios roles' },
    navigation: [
      { id: 'INFO', route: 'informacion-personal', label: 'Información', description: '', roleName: 'Editor' },
      { id: 'ACCESS', route: 'accesos', label: 'Accesos', description: '', roleName: 'Administrador' }
    ]
  });

  assert.equal(shell.elements.sunarpUserName.textContent, rawName);
  assert.equal(shell.elements.sunarpUserName.innerHTML, '');
  assert.equal(shell.elements.sunarpUserRole.textContent, 'Editor');
  assert.equal(shell.elements.sunarpUserProfile.hidden, false);

  shell.ui.navigate('accesos');
  assert.equal(shell.elements.sunarpUserRole.textContent, 'Administrador');
});

test('el control de sidebar conserva la preferencia y actualiza accesibilidad sin interferir con el menú móvil', async () => {
  const shell = createShellUi({
    appName: 'Gestor SUNARP',
    user: { name: 'Persona de prueba', roleName: 'Editor' },
    navigation: [{ id: 'INFO', route: 'informacion-personal', label: 'Información', roleName: 'Editor' }]
  }, 1024, 'true');

  const root = shell.elements.sunarpShell;
  const sidebar = shell.elements.sunarpSidebar;
  const desktopToggle = shell.elements.sunarpSidebarToggleButton;
  const mobileToggle = shell.elements.sunarpMobileMenuButton;

  assert.equal(root.classList.contains('is-sidebar-collapsed'), true);
  assert.equal(sidebar.getAttribute('aria-hidden'), 'true');
  assert.equal(sidebar.inert, true);
  assert.equal(desktopToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(desktopToggle.getAttribute('aria-label'), 'Mostrar menú lateral');

  await desktopToggle.click();
  assert.equal(root.classList.contains('is-sidebar-collapsed'), false);
  assert.equal(sidebar.getAttribute('aria-hidden'), 'false');
  assert.equal(sidebar.inert, false);
  assert.equal(desktopToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(shell.storage.get('sunarp.ui.sidebar.collapsed.v1'), 'false');

  await desktopToggle.click();
  assert.equal(shell.storage.get('sunarp.ui.sidebar.collapsed.v1'), 'true');

  shell.window.innerWidth = 390;
  shell.window.listeners.resize[0]();
  assert.equal(sidebar.getAttribute('aria-hidden'), 'false');
  assert.equal(sidebar.inert, false);

  await mobileToggle.click();
  assert.equal(sidebar.classList.contains('is-open'), true);
  assert.equal(shell.elements.sunarpSidebarOverlay.hidden, false);
  assert.equal(mobileToggle.getAttribute('aria-expanded'), 'true');

  await mobileToggle.click();
  assert.equal(sidebar.classList.contains('is-open'), false);
  assert.equal(shell.elements.sunarpSidebarOverlay.hidden, true);
  assert.equal(mobileToggle.getAttribute('aria-expanded'), 'false');
});

test('los estilos colapsan el sidebar solo en escritorio y ocultan el control duplicado en móvil', () => {
  assert.match(layoutSource, /id="sunarpSidebarToggleButton"[\s\S]*?aria-controls="sunarpSidebar"[\s\S]*?aria-expanded="true"/);
  assert.match(layoutSource, /id="sunarpUserName"/);
  assert.match(layoutSource, /id="sunarpUserRole"/);
  assert.match(stylesSource, /@media \(min-width: 768px\)[\s\S]*?\.sunarp-shell\.is-sidebar-collapsed \.sunarp-main\s*\{\s*margin-left:\s*0;/);
  assert.match(stylesSource, /@media \(max-width: 767\.98px\)[\s\S]*?\.sunarp-sidebar-toggle-button\s*\{\s*display:\s*none !important;/);
  assert.match(uiSource, /window\.localStorage\.setItem\(\s*SIDEBAR_PREFERENCE_KEY/);
  assert.match(uiSource, /sidebar\.inert = collapsedOnDesktop/);
});


test('el menú excluye módulos no registrados, rutas sin permiso y contenedores vacíos', () => {
  const auth = {
    name: 'Persona de prueba',
    moduleAccess: [{
      module: { codigo: 'MOD_INFO', modulo_id: 'MOD_INFO' },
      role: { nombre: 'Consulta' },
      permissionCodes: ['INFO_VER', 'MISSING_VER']
    }],
    modules: [
      { modulo_id: 'MOD_INFO', codigo: 'MOD_INFO', active: true }
    ],
    permissionsCatalog: [
      { codigo: 'INFO_VER', modulo_id: 'MOD_INFO', active: true },
      { codigo: 'MISSING_VER', modulo_id: 'MOD_NOT_REGISTERED', active: true },
      { codigo: 'INACTIVE_VER', modulo_id: 'MOD_INACTIVE', active: true }
    ]
  };
  const navigation = [
    { id: 'CONTENT', route: '', label: 'Gestión de contenidos', permissionCode: '' },
    { id: 'CONTENT_CHILD', parentId: 'CONTENT', route: 'contenido', label: 'Contenido', permissionCode: 'INFO_VER' },
    { id: 'MISSING', parentId: 'CONTENT', route: 'missing', label: 'Módulo sin registrar', permissionCode: 'MISSING_VER' },
    { id: 'NO_PERMISSION', parentId: 'CONTENT', route: 'sin-permiso', label: 'Sin permiso', permissionCode: '' },
    { id: 'EMPTY', parentId: 'CONTENT', route: '', label: 'Contenedor vacío', permissionCode: '' },
    { id: 'HOME', route: 'inicio', label: 'Inicio', permissionCode: '' },
    { id: 'INACTIVE', route: 'inactivo', label: 'Módulo inactivo', permissionCode: 'INACTIVE_VER' }
  ];

  const result = resolveShellConfig(auth, navigation, ['INFO_VER', 'MISSING_VER', 'INACTIVE_VER']);
  const ids = result.navigation.map(item => item.id).sort();
  assert.deepEqual(ids, ['CONTENT', 'CONTENT_CHILD', 'HOME']);
  assert.equal(result.navigation.some(item => item.id === 'MISSING'), false);
  assert.equal(result.navigation.some(item => item.id === 'NO_PERMISSION'), false);
  assert.equal(result.navigation.some(item => item.id === 'EMPTY'), false);
  assert.equal(result.navigation.some(item => item.id === 'INACTIVE'), false);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sourcePath = path.join(__dirname, '../Backend/SUNARP UI/UIScripts.html');
const source = fs.readFileSync(sourcePath, 'utf8')
  .replace(/^<script>\s*/i, '')
  .replace(/\s*<\/script>\s*$/i, '');

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName || '').toUpperCase();
    this.children = [];
    this.listeners = {};
    this.attributes = {};
    this.className = '';
    this.disabled = false;
    this.required = false;
    this.readOnly = false;
    this.selected = false;
    this._value = '';
    this._textContent = '';
    this.rows = 0;
  }
  appendChild(child) { this.children.push(child); return child; }
  replaceChildren(...children) { this.children = children; this._textContent = ''; }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  remove() { this.removed = true; }
  get options() { return this.children.filter(child => child.tagName === 'OPTION'); }
  get value() {
    if (this.tagName === 'SELECT') {
      const selected = this.options.find(option => option.selected);
      return selected ? selected.value : '';
    }
    return this._value;
  }
  set value(value) {
    if (this.tagName === 'SELECT') {
      const expected = String(value ?? '');
      this.options.forEach(option => { option.selected = option.value === expected; });
    } else this._value = String(value ?? '');
  }
  get selectedIndex() { return this.options.findIndex(option => option.selected); }
  set selectedIndex(index) {
    this.options.forEach((option, current) => { option.selected = current === Number(index); });
  }
  get textContent() {
    return this._textContent + this.children.map(child => child.textContent).join('');
  }
  set textContent(value) { this._textContent = String(value ?? ''); this.children = []; }
  async click() {
    for (const callback of this.listeners.click || []) {
      await callback({ preventDefault() {} });
    }
  }
}

function createUi(overrides = {}) {
  const document = {
    listeners: {},
    readyState: 'loading',
    createElement: tag => new FakeElement(tag),
    createDocumentFragment: () => new FakeElement('fragment'),
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  };
  const window = Object.assign({
    listeners: {},
    addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); },
    removeEventListener(type, callback) {
      this.listeners[type] = (this.listeners[type] || []).filter(item => item !== callback);
    },
    confirm: () => false,
    setTimeout: () => 0,
    clearTimeout: () => {},
    Swal: { fire: async () => ({ isConfirmed: true }) }
  }, overrides.window || {});
  const context = {
    window, document, console: { log() {}, info() {}, warn() {}, error() {} },
    Node: FakeElement, google: { script: { run: {} } },
    setTimeout: window.setTimeout, clearTimeout: window.clearTimeout
  };
  vm.runInNewContext(source, context, { filename: 'UIScripts.html' });
  return { ui: window.SUNARPUI, window, document };
}

function findByClass(node, className) {
  if (String(node.className || '').split(/\s+/).includes(className)) return node;
  for (const child of node.children || []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

test('SUNARP UI crea campos input, textarea y select con su configuración', () => {
  const { ui } = createUi();
  const input = ui.createField({
    label: 'Código', value: 'ABC-01', inputType: 'text', name: 'codigo',
    required: true, readOnly: true, maxLength: 40, hint: 'Identificador inmutable'
  });
  assert.equal(input.wrapper.tagName, 'LABEL');
  assert.equal(input.input.value, 'ABC-01');
  assert.equal(input.input.name, 'codigo');
  assert.equal(input.input.required, true);
  assert.equal(input.input.readOnly, true);
  assert.equal(input.input.maxLength, 40);
  assert.ok(input.wrapper.textContent.includes('Identificador inmutable'));

  const textarea = ui.createField({
    label: 'Descripción', kind: 'textarea', value: 'Detalle', rows: 4
  });
  assert.equal(textarea.input.tagName, 'TEXTAREA');
  assert.equal(textarea.input.rows, 4);
  assert.equal(textarea.input.value, 'Detalle');

  const select = ui.createField({
    label: 'Módulo', kind: 'select', value: 'MOD_INFO',
    options: [
      { value: 'MOD_INFO', label: 'Información de personal' },
      { value: 'MOD_ACCESS', label: 'Administración de accesos' }
    ]
  });
  assert.equal(select.input.tagName, 'SELECT');
  assert.equal(select.input.value, 'MOD_INFO');

  const existing = new FakeElement('input');
  existing.value = 'from-module';
  existing.required = true;
  existing.id = 'existing-code';
  const wrapped = ui.createField({
    label: 'Código',
    control: existing,
    wrapperClassName: 'access-field'
  });
  assert.equal(wrapped.input, existing);
  assert.equal(wrapped.input.value, 'from-module');
  assert.equal(wrapped.input.required, true);
  assert.equal(wrapped.wrapper.className, 'access-field');
});

test('SUNARP UI crea botones configurables y ejecuta el callback', async () => {
  const { ui } = createUi();
  let calls = 0;
  const button = ui.createButton({
    label: 'Guardar', icon: 'save', variant: 'primary', size: 'sm',
    onClick: () => { calls += 1; }
  });
  assert.equal(button.type, 'button');
  assert.match(button.className, /sunarp-btn--primary/);
  assert.match(button.className, /sunarp-btn--sm/);
  await button.click();
  assert.equal(calls, 1);
});

test('confirmAction usa SweetAlert2 y solo acepta una confirmación explícita', async () => {
  let received;
  const { ui } = createUi({
    window: { Swal: { fire: async options => { received = options; return { isConfirmed: true }; } } }
  });
  assert.equal(await ui.confirmAction({
    title: '¿Eliminar registro?', text: 'La operación se auditará.',
    confirmButtonText: 'Eliminar'
  }), true);
  assert.equal(received.title, '¿Eliminar registro?');
  assert.equal(received.confirmButtonText, 'Eliminar');
  assert.equal(received.customClass.popup, 'sunarp-swal-popup');

  const cancelled = createUi({
    window: { Swal: { fire: async () => ({ isConfirmed: false }) } }
  });
  assert.equal(await cancelled.ui.confirmAction(), false);
});

test('confirmAction usa confirmación nativa solo cuando SweetAlert2 no existe', async () => {
  let message = '';
  const { ui } = createUi({
    window: { Swal: undefined, confirm: value => { message = value; return true; } }
  });
  assert.equal(await ui.confirmAction({ title: 'Confirmar', text: 'Continuar' }), true);
  assert.equal(message, 'Confirmar\n\nContinuar');
});

test('createStatusAction centraliza badge, acción inline, confirmación y actualización', async () => {
  let requested;
  const { ui } = createUi();
  const status = ui.createStatusAction({
    active: true,
    confirm: { title: '¿Desactivar?', text: 'Se registrará la operación.' },
    onChange: async nextActive => { requested = nextActive; return { success: true, active: nextActive }; }
  });
  assert.equal(status.getState().active, true);
  assert.ok(findByClass(status, 'sunarp-badge'));
  let button = findByClass(status, 'sunarp-datatable-status-link');
  assert.equal(button.textContent, 'Desactivar');
  await button.click();
  assert.equal(requested, false);
  assert.equal(status.getState().active, false);
  button = findByClass(status, 'sunarp-datatable-status-link');
  assert.equal(button.textContent, 'Activar');
  assert.ok(status.textContent.includes('Inactivo'));
});

test('createStatusAction no muta el estado ni llama al servidor cuando se cancela', async () => {
  let calls = 0;
  const { ui } = createUi({
    window: { Swal: { fire: async () => ({ isConfirmed: false }) } }
  });
  const status = ui.createStatusAction({
    active: true, confirm: { title: '¿Desactivar?' },
    onChange: async () => { calls += 1; return { active: false }; }
  });
  await findByClass(status, 'sunarp-datatable-status-link').click();
  assert.equal(calls, 0);
  assert.equal(status.getState().active, true);
  assert.equal(findByClass(status, 'sunarp-datatable-status-link').textContent, 'Desactivar');
});

test('createStatusAction respeta visibilidad y permisos de cambio', () => {
  const { ui } = createUi();
  const hidden = ui.createStatusAction({
    active: true, canChange: false, onChange: async () => ({ active: false })
  });
  assert.equal(findByClass(hidden, 'sunarp-datatable-status-link'), null);

  const disabled = ui.createStatusAction({
    active: true, disabled: true, onChange: async () => ({ active: false })
  });
  assert.equal(findByClass(disabled, 'sunarp-datatable-status-link').disabled, true);
});


test('createStatusAction muestra la acción protegida deshabilitada cuando se solicita', () => {
  const { ui } = createUi();
  let calls = 0;
  const status = ui.createStatusAction({
    active: true,
    canChange: false,
    showUnavailableAction: true,
    unavailableActionTitle: 'No se puede desactivar.',
    onChange: async () => { calls += 1; return { active: false }; }
  });
  const button = findByClass(status, 'sunarp-datatable-status-link');
  assert.ok(button);
  assert.equal(button.textContent, 'Desactivar');
  assert.equal(button.disabled, true);
  assert.equal(button.title, 'No se puede desactivar.');
  assert.equal(calls, 0);
});

const INTRANET_CONFIG = Object.freeze({
  DATA_SPREADSHEET_ID: '19_hmffEafIne-TfDEin9zLg1eOtSbJXkwk7__A6X64A',
  DIRECTORY_SPREADSHEET_ID: '1voZ8scqmrhy06J18cS1_rCPrxQADRXUq49x8Owxbg6E',
  NAVIGATION_SHEET_NAME: 'Menu',
  APP_NAME: 'Gestor de contenidos Sunarp'
});

/**
 * Entrada de la aplicación web.
 */
function doGet() {
  return HtmlService
    .createTemplateFromFile('Index')
    .evaluate()
    .setTitle(INTRANET_CONFIG.APP_NAME)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1'
    );
}

/**
 * Incluye archivos HTML del proyecto de la aplicación.
 * No es necesario para los archivos alojados en SUNARP UI.
 */
function include(fileName) {
  return HtmlService
    .createTemplateFromFile(fileName)
    .evaluate()
    .getContent();
}

/**
 * Entrega a SUNARP UI la configuración de esta aplicación.
 */
/**
 * Reemplaza únicamente getAppShellConfig() en Code.gs.
 */
function getAppShellConfig() {
  const auth = getAuthContext_();
  const sourceItems = _mergeNormativeDocumentsNavigationItems_(
    _mergeAgentsSunarpNavigationItems_(
      _mergeMaintenanceNavigationItems_(getNavigationItems_())
    )
  );

  const allowedItems = sourceItems.filter(item => {
    const requiredCode = String(item.permissionCode || '')
      .trim()
      .toUpperCase();
    const route = String(item.route || '')
      .trim()
      .toLowerCase();

    // Solo Inicio es una ruta pública sin permiso. Los nodos sin ruta son
    // contenedores y se validan por sus descendientes visibles.
    if (!requiredCode) {
      return !route || ['inicio', 'home', 'dashboard'].includes(route);
    }

    if (!_isRegisteredNavigationModule_(auth, item)) return false;

    if (route === 'seguridad') {
      return _accessIsGlobalAdministrator_(auth);
    }

    if (!route && requiredCode === 'MANTENIMIENTOS_VER') {
      return hasPermission_(auth, requiredCode) ||
        _accessIsGlobalAdministrator_(auth);
    }

    if (requiredCode === 'ACCESOS_ADMINISTRAR' || route === 'accesos') {
      return (
        _accessIsGlobalAdministrator_(auth) ||
        hasPermission_(auth, 'AUDITORIA_VER')
      );
    }

    return hasPermission_(auth, requiredCode);
  });

  // Añade contenedores solo cuando contienen una ruta autorizada.
  const visibleIds = new Set(
    allowedItems
      .filter(item => String(item.route || '').trim())
      .map(item => String(item.id || '').toUpperCase())
  );
  let hasNewVisibleParent = true;
  while (hasNewVisibleParent) {
    hasNewVisibleParent = false;
    allowedItems.forEach(item => {
      const id = String(item.id || '').toUpperCase();
      if (!item.route && !visibleIds.has(id) &&
          allowedItems.some(child =>
            String(child.parentId || '').toUpperCase() === id &&
            visibleIds.has(String(child.id || '').toUpperCase())
          )) {
        visibleIds.add(id);
        hasNewVisibleParent = true;
      }
    });
  }

  const visibleItems = allowedItems.filter(item =>
    visibleIds.has(String(item.id || '').toUpperCase()) &&
    (!item.parentId || visibleIds.has(String(item.parentId).toUpperCase()))
  );
  const user = {
    name: String(auth && auth.name || '').trim(),
    roleName: _getShellDefaultRoleName_(auth)
  };
  const navigation = visibleItems.map(item => Object.assign({}, item, {
    roleName: _getShellRoleNameForNavigationItem_(auth, item, user.roleName)
  }));

  return {
    appName: INTRANET_CONFIG.APP_NAME,
    user,
    navigation
  };
}

/**
 * Exige que cada ruta de módulo esté vinculada con un permiso activo y con
 * un módulo registrado/activo en el snapshot ya resuelto por SUNARP Core.
 */
function _isRegisteredNavigationModule_(auth, item) {
  const route = String(item && item.route || '').trim().toLowerCase();
  const permissionCode = String(item && item.permissionCode || '').trim().toUpperCase();
  const modules = auth && Array.isArray(auth.modules) ? auth.modules : [];
  let module = null;

  if (route === 'accesos' || route === 'seguridad') {
    module = modules.find(candidate =>
      String(candidate && candidate.codigo || '').trim().toUpperCase() === 'ACCESOS'
    ) || null;
  } else {
    if (!permissionCode) return false;
    const permissions = auth && Array.isArray(auth.permissionsCatalog)
      ? auth.permissionsCatalog
      : [];
    const matches = permissions.filter(permission =>
      String(permission && permission.codigo || '').trim().toUpperCase() === permissionCode &&
      _accessIsActive_(permission && permission.active)
    );
    if (matches.length !== 1) return false;
    module = modules.find(candidate =>
      String(candidate && candidate.modulo_id || '').trim() ===
      String(matches[0].modulo_id || '').trim()
    ) || null;
  }

  return Boolean(module && _accessIsActive_(module.active));
}

/**
 * El rol visible es el que Core ya resolvió para el módulo de la ruta.
 * No convierte permisos ni ámbitos en roles ni elige arbitrariamente entre módulos.
 */
function _getShellDefaultRoleName_(auth) {
  const accesses = auth && Array.isArray(auth.moduleAccess)
    ? auth.moduleAccess
    : [];
  const names = Array.from(new Set(accesses
    .map(access => String(access && access.role && access.role.nombre || '').trim())
    .filter(Boolean)));

  if (names.length === 1) return names[0];
  if (names.length > 1) return 'Varios roles';
  return 'Sin rol asignado';
}

function _getShellRoleNameForNavigationItem_(auth, item, fallbackRoleName) {
  const accesses = auth && Array.isArray(auth.moduleAccess)
    ? auth.moduleAccess
    : [];
  const route = String(item && item.route || '').trim().toLowerCase();
  const permissionCode = String(item && item.permissionCode || '')
    .trim()
    .toUpperCase();
  let matches = [];

  if (route === 'accesos' || route === 'seguridad') {
    matches = accesses.filter(access =>
      String(access && access.module && access.module.codigo || '')
        .trim().toUpperCase() === 'ACCESOS'
    );

  } else if (permissionCode) {
    matches = accesses.filter(access =>
      (access.permissionCodes || []).some(code =>
        String(code || '').trim().toUpperCase() === permissionCode
      )
    );
  }

  const roleNames = Array.from(new Set(matches
    .map(access => String(access && access.role && access.role.nombre || '').trim())
    .filter(Boolean)));

  return roleNames.length === 1
    ? roleNames[0]
    : String(fallbackRoleName || 'Sin rol asignado');
}

/**
 * Incorpora los cinco grupos de mantenimiento al árbol del shell.
 * Las rutas se mantienen bajo un único nodo padre. Los permisos se verifican
 * al construir el menú y de nuevo en cada servicio del backend.
 */
function _mergeMaintenanceNavigationItems_(sourceItems) {
  const items = (sourceItems || []).map(item => Object.assign({}, item));
  const normalize = value => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  let parent = items.find(item =>
    normalize(item.label) === 'modulos de mantenimiento'
  );

  const usedIds = new Set(items.map(item => String(item.id || '').toUpperCase()));
  if (!parent) {
    let id = 'MANTENIMIENTOS';
    let suffix = 2;
    while (usedIds.has(id)) id = 'MANTENIMIENTOS_' + suffix++;
    parent = {
      id: id,
      parentId: '',
      label: 'Módulos de mantenimiento',
      description: 'Administración centralizada de catálogos institucionales.',
      icon: 'settings',
      route: '',
      order: 80,
      permissionCode: 'MANTENIMIENTOS_VER'
    };
    items.push(parent);
    usedIds.add(id);
  } else {
    parent.parentId = '';
    parent.label = 'Módulos de mantenimiento';
    parent.description = 'Administración centralizada de catálogos institucionales.';
    parent.icon = parent.icon || 'settings';
    parent.route = '';
    parent.permissionCode = 'MANTENIMIENTOS_VER';
  }

  const parentId = String(parent.id);
  const groups = [
    {
      id: 'MANT_UBICACION_GEOGRAFICA',
      label: 'Ubicación geográfica',
      route: 'ubicacion-geografica',
      description: 'Administra departamentos, provincias y distritos.',
      icon: 'public',
      order: 1
    },
    {
      id: 'MANT_SEDES_LOCALES',
      label: 'Sedes y locales',
      route: 'sedes-locales',
      description: 'Administra sedes, tipos de local y locales.',
      icon: 'location_city',
      order: 2
    },
    {
      id: 'MANT_ORGANIZACION_INSTITUCIONAL',
      label: 'Organización institucional',
      route: 'organizacion-institucional',
      description: 'Administra tipos de estructura y estructura orgánica.',
      icon: 'account_tree',
      order: 3
    },
    {
      id: 'MANT_DATOS_PERSONAL',
      label: 'Datos de personal',
      route: 'datos-personal',
      description: 'Administra cargos, condiciones de cargo y tipos de documento de identidad.',
      icon: 'badge',
      order: 4
    },
    {
      id: 'MANT_DIRECTORIO_TELEFONICO',
      label: 'Directorio telefónico',
      route: 'directorio-telefonico',
      description: 'Administra tipos de teléfono y teléfonos.',
      icon: 'phone',
      order: 5
    },
    {
      id: 'MANT_SEGURIDAD',
      label: 'Seguridad',
      route: 'seguridad',
      description: 'Administra los catálogos centrales de autorización del sistema.',
      icon: 'shield',
      order: 6
    }
  ];

  groups.forEach(group => {
    let item = items.find(candidate =>
      String(candidate.route || '').trim().toLowerCase() === group.route
    );

    if (!item) {
      let id = group.id;
      let suffix = 2;
      while (usedIds.has(id.toUpperCase())) id = group.id + '_' + suffix++;
      item = {
        id: id,
        parentId: parentId,
        label: group.label,
        description: group.description,
        icon: group.icon,
        route: group.route,
        order: group.order,
        permissionCode: 'MANTENIMIENTOS_VER'
      };
      items.push(item);
      usedIds.add(id.toUpperCase());
    } else {
      item.parentId = parentId;
      item.label = group.label;
      item.description = group.description;
      item.icon = item.icon || group.icon;
      item.permissionCode = 'MANTENIMIENTOS_VER';
      item.order = group.order;
    }
  });

  return items.sort((a, b) => Number(a.order || 9999) - Number(b.order || 9999));
}


/**
 * Incorpora Agentes SUNARP a Gestión de contenidos.
 * El enlace se filtra posteriormente con AGENTES_SUNARP_VER.
 */
function _mergeAgentsSunarpNavigationItems_(sourceItems) {
  const items = (sourceItems || []).map(item => Object.assign({}, item));
  const normalize = value => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  let parent = items.find(item =>
    normalize(item.label) === 'gestion de contenidos'
  );
  if (!parent) {
    const used = new Set(items.map(item => String(item.id || '').toUpperCase()));
    let id = 'GESTION_CONTENIDOS';
    let suffix = 2;
    while (used.has(id)) id = 'GESTION_CONTENIDOS_' + suffix++;
    parent = {
      id, parentId: '', label: 'Gestión de contenidos',
      description: 'Administración de contenidos y recursos institucionales.',
      icon: 'article', route: '', order: 20, permissionCode: ''
    };
    items.push(parent);
  }
  const infoPersonal = items.find(item =>
    String(item.route || '').trim().toLowerCase() === 'informacion-personal'
  );
  const nextOrder = infoPersonal ? Number(infoPersonal.order || 1) + 1 : 2;
  let item = items.find(candidate =>
    String(candidate.route || '').trim().toLowerCase() === 'agentes-sunarp'
  );
  if (!item) {
    const usedIds = new Set(items.map(candidate => String(candidate.id || '').toUpperCase()));
    let id = 'GESTION_CONTENIDOS_AGENTES_SUNARP';
    let suffix = 2;
    while (usedIds.has(id)) id = 'GESTION_CONTENIDOS_AGENTES_SUNARP_' + suffix++;
    item = { id };
    items.push(item);
  }
  Object.assign(item, {
    parentId: String(parent.id),
    label: 'Agentes SUNARP',
    description: 'Administra los agentes SUNARP y sus datos de ubicación.',
    icon: 'location_on',
    route: 'agentes-sunarp',
    order: nextOrder,
    permissionCode: 'AGENTES_SUNARP_VER'
  });
  return items.sort((a, b) => Number(a.order || 9999) - Number(b.order || 9999));
}


/**
 * Incorpora Documentos normativos al grupo Gestión de contenidos.
 * El elemento es virtual y no escribe en la hoja APP_DATA.Menu.
 */
function _mergeNormativeDocumentsNavigationItems_(sourceItems) {
  const items = (sourceItems || []).map(item => Object.assign({}, item));
  const item = items.find(candidate =>
    String(candidate.route || '').trim().toLowerCase() === 'normativa-administrativa'
  );

  // La ruta y su ubicación ya están definidas en APP_DATA.Menu:
  // CONTENIDOS > NORMATIVA > NORMATIVA_ADMIN.
  // Solo se incorpora el permiso efectivo del módulo; no se crea otra opción.
  if (item) {
    item.permissionCode = 'DOCUMENTOS_NORMATIVOS_VER';
  }

  return items.sort((a, b) =>
    Number(a.order || 9999) - Number(b.order || 9999)
  );
}

/**
 * Lee y valida la configuración del menú.
 */
function getNavigationItems_() {
  const requiredHeaders = [
    'id',
    'parent_id',
    'label',
    'description',
    'icon',
    'route',
    'order',
    'permission_code',
    'active'
  ];

  const result = SUNARPCore.listRecordsFromSourcesCached([{
    key: 'menu',
    source: getIntranetDataSource(
      'APP_DATA',
      INTRANET_CONFIG.NAVIGATION_SHEET_NAME,
      1
    ),
    requiredHeaders
  }], 300);

  const rows = result.menu || [];
  const seenIds = new Set();
  const items = [];

  rows.forEach((row, index) => {
    const get = name => String(row[name] === null || row[name] === undefined ? '' : row[name]).trim();

    const id = get('id');
    const label = get('label');

    if (!id || !label) {
      throw new Error(
        `La fila ${index + 2} debe tener id y label.`
      );
    }

    const normalizedId = id.toUpperCase();

    if (seenIds.has(normalizedId)) {
      throw new Error(
        `El id "${id}" está duplicado en la hoja Menu.`
      );
    }

    seenIds.add(normalizedId);

    const activeValue = get('active').toUpperCase();
    const active = [
      'TRUE',
      'VERDADERO',
      '1',
      'SI',
      'SÍ',
      'ACTIVO',
      'ACTIVA'
    ].includes(activeValue);

    if (!active) return;

    const orderValue = Number(get('order'));

    items.push({
      id,
      parentId: get('parent_id'),
      label,
      description: get('description'),
      icon: get('icon'),
      route: get('route'),
      order: Number.isFinite(orderValue) ? orderValue : 9999,
      permissionCode: get('permission_code')
    });
  });

  const activeIds = new Set(
    items.map(item => item.id.toUpperCase())
  );

  items.forEach(item => {
    if (
      item.parentId &&
      !activeIds.has(item.parentId.toUpperCase())
    ) {
      throw new Error(
        `El elemento "${item.label}" tiene un parent_id inexistente o inactivo.`
      );
    }
  });

  return items.sort((a, b) => a.order - b.order);
}

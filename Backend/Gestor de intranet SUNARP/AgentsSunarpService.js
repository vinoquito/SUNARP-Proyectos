/**
 * CRUD Agentes SUNARP.
 * La hoja expone sede_id como única dimensión organizacional. Core evalúa
 * TOTAL y SEDE sobre esa columna. ESTRUCTURA_ORG/LOCAL se deniegan porque
 * la fila no contiene una referencia que permita comprobarlos sin ampliar
 * indebidamente el alcance del usuario.
 */
const AGENTS_SUNARP_CONFIG = Object.freeze({
  sourceKey: 'AGENTS_SUNARP',
  moduleCode: 'AGENTES_SUNARP',
  sheetName: 'data agentes sunarp',
  cacheTtlSeconds: 120,
  headers: Object.freeze([
    'id', 'sede_id', 'sede', 'nombre', 'departamento', 'provincia',
    'distrito_id', 'distrito', 'direccion', 'referencia',
    'url_destination', 'active'
  ])
});

function _agentsText_(value) {
  return String(value === null || value === undefined ? '' : value).trim();
}

function _agentsNameKey_(value) {
  return _agentsText_(value).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase();
}

function _agentsSource_() {
  return getIntranetDataSource(
    AGENTS_SUNARP_CONFIG.sourceKey,
    AGENTS_SUNARP_CONFIG.sheetName,
    1
  );
}

function _agentsRequirePermission_(operation) {
  const code = 'AGENTES_SUNARP_' + _agentsText_(operation).toUpperCase();
  const auth = _accessRequirePermission_(code, AGENTS_SUNARP_CONFIG.moduleCode);
  const moduleId = _accessResolveModuleId_(auth, AGENTS_SUNARP_CONFIG.moduleCode);
  return { auth, moduleId, permissionCode: code };
}

function _agentsRecordAllowed_(authorization, record) {
  return SUNARPCore.authorizationIsRecordInScope(
    authorization.auth,
    authorization.moduleId,
    record || {},
    [],
    { recordSiteId: 'sede_id' },
    []
  ) === true;
}

function _agentsDenyScope_(authorization, record, action) {
  _accessWriteAudit_(authorization.auth, {
    accion: 'AUTORIZACION_DENEGADA',
    modulo: AGENTS_SUNARP_CONFIG.moduleCode,
    tipo_entidad: 'AGENTE_SUNARP',
    registro_id: _agentsText_(record && record.id),
    registro_nombre: _agentsText_(record && record.nombre),
    resultado: 'DENEGADO',
    detalle: action || 'El agente está fuera de los ámbitos de sede autorizados.'
  });
  throw new Error('No tienes ámbito de acceso para operar sobre este agente.');
}

function _agentsParseActive_(value, label) {
  if (value === true || _agentsText_(value).toUpperCase() === 'TRUE') return true;
  if (value === false || _agentsText_(value).toUpperCase() === 'FALSE') return false;
  throw new Error((label || 'El estado') + ' debe ser booleano TRUE o FALSE.');
}

function _agentsLoadRawData_() {
  const result = SUNARPCore.listRecordsFromSourcesCached([{
    key: 'agents',
    source: _agentsSource_(),
    requiredHeaders: AGENTS_SUNARP_CONFIG.headers,
    valueMode: 'display'
  }], AGENTS_SUNARP_CONFIG.cacheTtlSeconds);
  if (!result || !Array.isArray(result.agents)) {
    throw new Error('SUNARP Core no devolvió los registros de Agentes SUNARP.');
  }
  return result.agents;
}

function _agentsLoadReferenceCatalogs_() {
  const catalog = SUNARPCore.listRecordsFromSourcesCached([{
    key: 'sedes',
    source: getIntranetDataSource('AGENTS_SUNARP', 'sede', 1),
    requiredHeaders: ['id', 'name']
  }], AGENTS_SUNARP_CONFIG.cacheTtlSeconds);
  const sedes = (catalog.sedes || []).filter(_accessCatalogIsActive_).map(item => ({
    id: _agentsText_(item.id),
    name: _agentsText_(item.name),
    active: true
  })).filter(item => item.id && item.name);

  if (typeof _geoLoadCatalogs_ !== 'function') {
    throw new Error('No está disponible el catálogo geográfico para validar distrito_id.');
  }
  const geography = _geoLoadCatalogs_();
  const departments = (geography.departments || []).map(item => ({
    id: _agentsText_(item.id),
    name: _agentsText_(item.name)
  }));
  const provinces = (geography.provinces || []).map(item => {
    const department = departments.find(candidate =>
      candidate.id === _agentsText_(item.id_departamento)
    );
    return {
      id: _agentsText_(item.id),
      name: _agentsText_(item.name),
      id_departamento: _agentsText_(item.id_departamento),
      departamento: department ? department.name : ''
    };
  });
  const districts = (geography.districts || []).map(item => {
    const province = provinces.find(candidate =>
      candidate.id === _geoNormalizeCode_(item.id_provincia, 4)
    );
    return {
      id: _geoNormalizeCode_(item.id, 6),
      name: _agentsText_(item.name),
      id_provincia: _geoNormalizeCode_(item.id_provincia, 4),
      provincia: province ? province.name : '',
      id_departamento: province ? province.id_departamento : '',
      departamento: province ? province.departamento : ''
    };
  });
  return { sedes, departments, provinces, districts };
}

function _agentsResolveSede_(record, references) {
  let sedeId = _agentsText_(record && record.sede_id);
  const sedeName = _agentsText_(record && record.sede);
  let sede = sedeId ? references.sedes.find(item => item.id === sedeId) : null;

  // Solo lectura compatible con la muestra original: el nombre debe coincidir
  // inequívocamente con una sede del catálogo para derivar sede_id.
  if (!sede && !sedeId && sedeName) {
    const matches = references.sedes.filter(item =>
      _agentsNameKey_(item.name) === _agentsNameKey_(sedeName)
    );
    if (matches.length === 1) {
      sede = matches[0];
      sedeId = sede.id;
    }
  }
  if (!sede) return null;
  if (sedeName && _agentsNameKey_(sedeName) !== _agentsNameKey_(sede.name)) {
    throw new Error('El nombre de sede del agente no coincide con sede_id.');
  }
  return { sede_id: sede.id, sede: sede.name };
}

function _agentsNormalizeStoredRecord_(record, references) {
  const id = _agentsText_(record && record.id);
  if (!id) throw new Error('Existe un agente sin identificador.');
  const sede = _agentsResolveSede_(record, references);
  if (!sede) throw new Error('El agente ' + id + ' no tiene una sede_id válida o su sede no existe.');
  let districtId = _geoNormalizeCode_(record.distrito_id, 6);
  let district = districtId
    ? references.districts.find(item => item.id === districtId)
    : null;
  // Las filas originales pueden carecer de distrito_id. Solo se deriva
  // cuando distrito + provincia (+ departamento) identifican un UBIGEO único.
  if (!district && !districtId && _agentsText_(record.distrito)) {
    const districtName = _agentsNameKey_(record.distrito);
    const provinceName = _agentsNameKey_(record.provincia);
    const departmentName = _agentsNameKey_(record.departamento);
    const matches = references.districts.filter(item =>
      _agentsNameKey_(item.name) === districtName &&
      (!provinceName || _agentsNameKey_(item.provincia) === provinceName) &&
      (!departmentName || _agentsNameKey_(item.departamento) === departmentName)
    );
    if (matches.length === 1) {
      district = matches[0];
      districtId = district.id;
    }
  }
  if (!district) throw new Error('El agente ' + id + ' no puede resolverse a un distrito_id único y válido.');

  return {
    id,
    sede_id: sede.sede_id,
    sede: sede.sede,
    nombre: _agentsText_(record.nombre),
    departamento: district.departamento,
    provincia: district.provincia,
    distrito_id: district.id,
    distrito: district.name,
    direccion: _agentsText_(record.direccion),
    referencia: _agentsText_(record.referencia),
    url_destination: _agentsText_(record.url_destination),
    active: _agentsParseActive_(record.active, 'active del agente ' + id)
  };
}

function _agentsGetAuthorizedSedes_(authorization, references) {
  return references.sedes.filter(sede =>
    _agentsRecordAllowed_(authorization, { sede_id: sede.id })
  );
}

function _agentsHasBusinessData_(record) {
  return AGENTS_SUNARP_CONFIG.headers.some(field => {
    if (field === 'id' || field === 'active') return false;
    return _agentsText_(record && record[field]) !== '';
  });
}

function _agentsGetAllNormalized_(authorization, references, rawRows) {
  const records = [];
  const raw = Array.isArray(rawRows) ? rawRows : [];
  const counts = new Map();
  raw.forEach(row => {
    const id = _agentsText_(row && row.id);
    if (id) counts.set(id, (counts.get(id) || 0) + 1);
  });
  const duplicatedIds = new Set(Array.from(counts.entries())
    .filter(entry => entry[1] > 1)
    .map(entry => entry[0]));
  let invalidRows = 0;

  raw.forEach(row => {
    const id = _agentsText_(row && row.id);
    if (!id) {
      // Las casillas de verificación pueden devolver FALSE en filas sin agente.
      // Una fila sin ID y sin datos operativos no representa un registro.
      if (!_agentsHasBusinessData_(row)) return;
      invalidRows += 1;
      console.warn('[AgentsSunarp] Se omitió una fila con datos operativos pero sin identificador.');
      return;
    }
    if (duplicatedIds.has(id)) {
      invalidRows += 1;
      return;
    }
    try {
      const record = _agentsNormalizeStoredRecord_(row, references);
      if (_agentsRecordAllowed_(authorization, { sede_id: record.sede_id })) {
        records.push(record);
      }
    } catch (error) {
      invalidRows += 1;
      console.warn('[AgentsSunarp] Fila omitida por integridad referencial:', error.message || error);
    }
  });
  if (duplicatedIds.size) {
    console.error('[AgentsSunarp] Se omitieron todas las filas con identificadores duplicados:', Array.from(duplicatedIds));
  }
  return { records, invalidRows };
}

function getAgentsSunarpData() {
  const authorization = _agentsRequirePermission_('VER');
  const references = _agentsLoadReferenceCatalogs_();
  const result = _agentsGetAllNormalized_(authorization, references, _agentsLoadRawData_());
  const moduleAccess = (authorization.auth.moduleAccess || []).find(item =>
    _accessText_(item.modulo_id) === authorization.moduleId
  );
  const scopes = moduleAccess && Array.isArray(moduleAccess.scopes)
    ? moduleAccess.scopes
    : [];
  const totalScopes = scopes.filter(scope =>
    _accessUpper_(scope.tipo_ambito_id || scope.tipo_ambito) === 'TOTAL'
  );
  const hasExclusiveTotal = scopes.length === 1 &&
    totalScopes.length === 1 &&
    !_accessText_(totalScopes[0].referencia_id);
  const siteScopes = scopes.filter(scope =>
    _accessUpper_(scope.tipo_ambito_id || scope.tipo_ambito) === 'SEDE'
  );
  const siteScopeIds = Array.from(new Set(siteScopes.map(scope =>
    _accessText_(scope.referencia_id)
  ).filter(Boolean)));
  const hasSiteScope = siteScopeIds.length > 0;
  const sedes = _agentsGetAuthorizedSedes_(authorization, references);
  const hasSingleEffectiveSede = totalScopes.length === 0 &&
    siteScopes.length > 0 &&
    siteScopes.every(scope => Boolean(_accessText_(scope.referencia_id))) &&
    siteScopeIds.length === 1 &&
    sedes.length === 1 &&
    sedes[0].id === siteScopeIds[0];
  const fixedSedeId = hasSingleEffectiveSede ? siteScopeIds[0] : '';
  const scopeNotice = hasExclusiveTotal || hasSiteScope
    ? ''
    : 'Agentes SUNARP solo puede comprobar ámbitos TOTAL o SEDE con el esquema actual. Tus ámbitos orgánicos/locales no se ampliarán a una sede completa; solicita un ámbito de sede en Administración de accesos.';
  const has = operation => SUNARPCore.authorizationHasPermission(
    authorization.auth,
    'AGENTES_SUNARP_' + operation,
    authorization.moduleId
  ) === true;

  return {
    records: result.records,
    sedes,
    departments: references.departments,
    provinces: references.provinces,
    districts: references.districts,
    capabilities: {
      canCreate: has('CREAR'),
      canEdit: has('EDITAR'),
      canDelete: has('ELIMINAR'),
      canChangeStatus: has('CAMBIAR_ESTADO')
    },
    scopeNotice,
    scopeSummary: { total: hasExclusiveTotal, fixedSedeId },
    diagnostics: { invalidRows: result.invalidRows }
  };
}

function _agentsFindStoredRecord_(authorization, references, rawRows, id) {
  const expected = _agentsText_(id);
  const matches = (rawRows || []).filter(item => _agentsText_(item.id) === expected);
  if (matches.length > 1) throw new Error('El identificador ' + expected + ' está duplicado.');
  if (!matches.length) throw new Error('No se encontró el agente que deseas modificar.');
  const record = _agentsNormalizeStoredRecord_(matches[0], references);
  if (!_agentsRecordAllowed_(authorization, { sede_id: record.sede_id })) {
    _agentsDenyScope_(authorization, record, 'Intento de operar sobre un agente fuera de la sede autorizada.');
  }
  return { raw: matches[0], record };
}

function _agentsAssertSedeAllowed_(authorization, references, sedeId) {
  const id = _agentsText_(sedeId);
  const sede = references.sedes.find(item => item.id === id);
  if (!sede) throw new Error('Selecciona una sede activa válida.');
  if (!_agentsRecordAllowed_(authorization, { sede_id: id })) {
    _agentsDenyScope_(authorization, { sede_id: id, nombre: sede.name },
      'La operación intenta guardar un agente en una sede fuera del ámbito autorizado.');
  }
  return sede;
}

function _agentsBuildRecord_(payload, references, authorization, existing) {
  const sede = _agentsAssertSedeAllowed_(authorization, references, payload.sede_id);
  const nombre = _agentsText_(payload.nombre);
  if (!nombre) throw new Error('Ingresa el nombre del agente.');
  if (nombre.length > 180) throw new Error('El nombre del agente no puede superar 180 caracteres.');

  const districtId = _geoNormalizeCode_(payload.distrito_id, 6);
  const district = references.districts.find(item => item.id === districtId);
  if (!district) throw new Error('Selecciona un distrito válido del catálogo geográfico.');

  const direccion = _agentsText_(payload.direccion);
  const referencia = _agentsText_(payload.referencia);
  const url = _agentsText_(payload.url_destination);
  if (direccion.length > 300) throw new Error('La dirección no puede superar 300 caracteres.');
  if (referencia.length > 300) throw new Error('La referencia no puede superar 300 caracteres.');
  if (url.length > 2048) throw new Error('La URL no puede superar 2048 caracteres.');
  if (url && !/^https?:\/\/\S+$/i.test(url)) {
    throw new Error('La URL de destino debe comenzar con http:// o https://.');
  }

  return {
    id: existing ? existing.id : '',
    sede_id: sede.id,
    sede: sede.name,
    nombre,
    departamento: district.departamento,
    provincia: district.provincia,
    distrito_id: district.id,
    distrito: district.name,
    direccion,
    referencia,
    url_destination: url,
    active: existing ? existing.active : true
  };
}

function _agentsNextId_(records) {
  let max = 0;
  (records || []).forEach(record => {
    const match = /^AGENTE_(\d+)$/i.exec(_agentsText_(record.id));
    if (match) max = Math.max(max, Number(match[1]));
  });
  return 'AGENTE_' + String(max + 1).padStart(4, '0');
}

function _agentsAuditEvent_(action, record, before) {
  return {
    accion: action + '_AGENTE_SUNARP',
    modulo: AGENTS_SUNARP_CONFIG.moduleCode,
    tipo_entidad: 'AGENTE_SUNARP',
    registro_id: _agentsText_(record && record.id),
    registro_nombre: _agentsText_(record && record.nombre),
    detalle: action === 'CREAR'
      ? 'Alta de agente SUNARP.'
      : action === 'EDITAR'
        ? 'Edición de agente SUNARP.'
        : action === 'CAMBIAR_ESTADO'
          ? 'Cambio de estado del agente SUNARP.'
          : 'Eliminación física del agente SUNARP.',
    datos_antes: before || null
  };
}

function _agentsInsertRecord_(record) {
  try {
    return SUNARPCore.insertRecord(
      _agentsSource_(),
      record,
      { idField: 'id', uniqueFields: ['id'] }
    );
  } catch (error) {
    const detail = _agentsText_(error && error.message || error);
    if (/no tienes permiso para acceder al documento solicitado|you do not have permission to access the requested document/i.test(detail)) {
      throw new Error(
        'No se pudo guardar el agente ' + record.id +
        ' en la pestaña "data agentes sunarp" del libro Agentes SUNARP. ' +
        'La cuenta que desplegó el Web App Gestor necesita permiso Editor ' +
        'sobre ese documento. Comprueba si el ID ' + record.id +
        ' quedó insertado antes de reintentar. Detalle: ' + detail
      );
    }
    throw error;
  }
}

function _agentsApplyConfigurationAfterInsert_(id) {
  try {
    if (typeof AGENTE_SUNARP_RECEIVER === 'undefined' ||
        !AGENTE_SUNARP_RECEIVER ||
        typeof AGENTE_SUNARP_RECEIVER.aplicarConfiguracionAgenteSunarp !== 'function') {
      throw new Error('El proyecto receptor no expone aplicarConfiguracionAgenteSunarp(id).');
    }
    const result = AGENTE_SUNARP_RECEIVER.aplicarConfiguracionAgenteSunarp(id);
    if (result === false || (result && result.success === false)) {
      throw new Error('El proyecto receptor informó que no pudo aplicar la configuración.');
    }
    return { applied: true, error: '' };
  } catch (error) {
    const message = _agentsText_(error && error.message || error);
    console.error(
      '[AgentsSunarp] El agente se guardó, pero falló la configuración complementaria:',
      message
    );
    return { applied: false, error: message };
  }
}

function saveAgentsSunarpRecord(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('No se recibieron los datos del agente SUNARP.');
  }
  const action = _agentsText_(payload.action).toLowerCase();
  if (action !== 'create' && action !== 'edit') throw new Error('La operación del agente SUNARP no es válida.');
  const authorization = _agentsRequirePermission_(action === 'create' ? 'CREAR' : 'EDITAR');
  const references = _agentsLoadReferenceCatalogs_();
  const rawRows = _agentsLoadRawData_();
  const existing = action === 'edit'
    ? _agentsFindStoredRecord_(authorization, references, rawRows, payload.id)
    : null;
  const next = _agentsBuildRecord_(payload, references, authorization, existing && existing.record);

  if (action === 'create') {
    next.id = _agentsNextId_(rawRows);
    if (rawRows.some(item => _agentsText_(item.id) === next.id)) {
      throw new Error('No se pudo reservar un identificador único para el agente.');
    }
  }

  return _accessRunAudited_(
    authorization.auth,
    _agentsAuditEvent_(action === 'create' ? 'CREAR' : 'EDITAR', next, existing && existing.record),
    function () {
      if (action === 'create') {
        _agentsInsertRecord_(next);
        const configuration = _agentsApplyConfigurationAfterInsert_(next.id);
        return {
          value: {
            success: true,
            id: next.id,
            record: next,
            configurationApplied: configuration.applied,
            message: configuration.applied
              ? 'Agente SUNARP registrado y configuración aplicada correctamente.'
              : 'Agente SUNARP registrado correctamente, pero no se pudo aplicar la configuración complementaria. No vuelvas a registrarlo; el ID ya fue guardado.'
          },
          auditAfter: Object.assign({}, next, {
            configurationApplied: configuration.applied
          })
        };
      }

      const updates = Object.assign({}, next);
      delete updates.id;
      SUNARPCore.updateRecord(_agentsSource_(), 'id', next.id, updates);
      return {
        value: {
          success: true,
          id: next.id,
          record: next,
          message: 'Agente SUNARP actualizado correctamente.'
        },
        auditAfter: next
      };
    }
  );
}

function setAgentsSunarpStatus(id, active) {
  const authorization = _agentsRequirePermission_('CAMBIAR_ESTADO');
  const nextActive = _agentsParseActive_(active, 'El estado solicitado');
  const references = _agentsLoadReferenceCatalogs_();
  const existing = _agentsFindStoredRecord_(authorization, references, _agentsLoadRawData_(), id);
  if (existing.record.active === nextActive) {
    return { success: true, id: existing.record.id, active: nextActive, message: 'El agente ya tiene el estado solicitado.' };
  }
  const next = Object.assign({}, existing.record, { active: nextActive });
  return _accessRunAudited_(
    authorization.auth,
    _agentsAuditEvent_('CAMBIAR_ESTADO', next, existing.record),
    function () {
      SUNARPCore.setRecordStatus(_agentsSource_(), 'id', existing.record.id, 'active', nextActive);
      return {
        value: {
          success: true, id: existing.record.id, active: nextActive,
          message: nextActive ? 'Agente activado correctamente.' : 'Agente desactivado correctamente.'
        },
        auditAfter: next
      };
    }
  );
}

function deleteAgentsSunarpRecord(id) {
  const authorization = _agentsRequirePermission_('ELIMINAR');
  const references = _agentsLoadReferenceCatalogs_();
  const existing = _agentsFindStoredRecord_(authorization, references, _agentsLoadRawData_(), id);
  return _accessRunAudited_(
    authorization.auth,
    _agentsAuditEvent_('ELIMINAR', existing.record, existing.record),
    function () {
      const result = SUNARPCore.deleteRecord(_agentsSource_(), 'id', existing.record.id);
      return {
        value: {
          success: true,
          id: existing.record.id,
          message: result && result.message || 'Agente SUNARP eliminado correctamente.'
        },
        auditAfter: null
      };
    }
  );
}

/**
 * Provisiona idempotentemente el módulo y la matriz de permisos. No asigna
 * personas ni ámbitos: se administran individualmente desde Administración
 * de accesos, siguiendo el mismo modelo de los demás módulos.
 */
function initializeAgentsSunarpAccessCatalog() {
  const auth = _accessRequirePermission_('USUARIOS_ADMINISTRAR');
  const summary = { moduleId: '', permissionsCreated: 0, relationsCreated: 0, relationsReactivated: 0 };
  return _accessRunAudited_(auth, {
    accion: 'INICIALIZAR_MODULO_AGENTES_SUNARP',
    modulo: AGENTS_SUNARP_CONFIG.moduleCode,
    tipo_entidad: 'MODULO',
    registro_id: 'MOD_AGENTES_SUNARP',
    registro_nombre: 'Agentes SUNARP',
    detalle: 'Provisionamiento idempotente del módulo y sus permisos.'
  }, function () {
    const sheets = ACCESS_MANAGEMENT_CONFIG.sheets;
    const moduleRows = _accessFindSecurityRecords_(
      sheets.modules, 'codigo', [AGENTS_SUNARP_CONFIG.moduleCode], ACCESS_MANAGEMENT_FIELDS.modules
    );
    if (moduleRows.length > 1) throw new Error('El código AGENTES_SUNARP está duplicado en Modulos.');
    let module = moduleRows[0] || null;
    if (module && !_accessIsActive_(module.active)) {
      throw new Error('El módulo AGENTES_SUNARP existe, pero está inactivo. No se reactivó automáticamente.');
    }
    if (!module) {
      module = {
        modulo_id: _accessGenerateUniqueIdentifierFromSource_(
          sheets.modules, 'MOD_', AGENTS_SUNARP_CONFIG.moduleCode,
          'modulo_id', ACCESS_MANAGEMENT_FIELDS.modules, 50
        ),
        codigo: AGENTS_SUNARP_CONFIG.moduleCode,
        nombre: 'Agentes SUNARP',
        descripcion: 'Administración de agentes SUNARP y sus ubicaciones.',
        active: true
      };
      SUNARPCore.insertRecord(_accessSecuritySource_(sheets.modules), module, {
        idField: 'modulo_id', uniqueFields: ['codigo']
      });
    }
    summary.moduleId = _accessText_(module.modulo_id);

    const operationIds = ['VER', 'CREAR', 'EDITAR', 'CAMBIAR_ESTADO', 'ELIMINAR'];
    const operationRows = _accessFindSecurityRecords_(
      sheets.operations, 'operacion_id', operationIds, ACCESS_MANAGEMENT_FIELDS.operations
    );
    operationIds.forEach(operationId => {
      if (operationRows.filter(item => _accessUpper_(item.operacion_id) === operationId).length !== 1) {
        throw new Error('La operación ' + operationId + ' no existe de forma única en Operaciones.');
      }
    });

    const roleAssignments = {
      ROL_ADMIN: operationIds,
      ROL_EDITOR: ['VER', 'CREAR', 'EDITAR', 'CAMBIAR_ESTADO'],
      ROL_CONSULTA: ['VER']
    };
    const roleIds = Object.keys(roleAssignments);
    const roles = _accessFindSecurityRecords_(
      sheets.roles, 'rol_id', roleIds, ACCESS_MANAGEMENT_FIELDS.roles
    );
    roleIds.forEach(roleId => {
      if (roles.filter(item => _accessUpper_(item.rol_id) === roleId && _accessIsActive_(item.active)).length !== 1) {
        throw new Error('El rol ' + roleId + ' debe existir y estar activo para provisionar Agentes SUNARP.');
      }
    });

    const permissionByOperation = {};
    operationIds.forEach(operationId => {
      const code = _accessBuildPermissionCode_(AGENTS_SUNARP_CONFIG.moduleCode, operationId);
      const matches = _accessFindSecurityRecords_(
        sheets.permissions, 'codigo', [code], ACCESS_MANAGEMENT_FIELDS.permissions
      );
      if (matches.length > 1) throw new Error('El permiso ' + code + ' está duplicado.');
      let permission = matches[0] || null;
      if (permission) {
        if (_accessText_(permission.modulo_id) !== summary.moduleId ||
            _accessUpper_(permission.operacion_id) !== operationId ||
            !_accessIsActive_(permission.active)) {
          throw new Error('El permiso ' + code + ' existe con configuración incompatible o inactiva.');
        }
      } else {
        permission = {
          permiso_id: _accessGenerateUniqueIdentifierFromSource_(
            sheets.permissions, 'PERM_', code, 'permiso_id', ACCESS_MANAGEMENT_FIELDS.permissions, 50
          ),
          codigo: code,
          modulo_id: summary.moduleId,
          operacion_id: operationId,
          descripcion: 'Permite ' + operationId.toLowerCase().replace(/_/g, ' ') + ' en Agentes SUNARP.',
          active: true
        };
        SUNARPCore.insertRecord(_accessSecuritySource_(sheets.permissions), permission, {
          idField: 'permiso_id', uniqueFields: ['codigo']
        });
        summary.permissionsCreated += 1;
      }
      permissionByOperation[operationId] = permission;
    });

    roleIds.forEach(roleId => {
      roleAssignments[roleId].forEach(operationId => {
        const permission = permissionByOperation[operationId];
        const relationSource = _accessSecuritySource_(sheets.rolePermissions);
        const result = SUNARPCore.findRecordsByFields(
          relationSource,
          { rol_id: roleId },
          {
            searchField: 'rol_id',
            requiredHeaders: ACCESS_MANAGEMENT_FIELDS.rolePermissions,
            projectionFields: ACCESS_MANAGEMENT_FIELDS.rolePermissions
          }
        );
        const matches = (result.records || []).filter(item =>
          _accessText_(item.rol_id) === roleId &&
          _accessText_(item.permiso_id) === _accessText_(permission.permiso_id)
        );
        if (matches.length > 1) throw new Error('La relación del rol ' + roleId + ' con ' + permission.codigo + ' está duplicada.');
        if (!matches.length) {
          SUNARPCore.insertRecord(
            relationSource,
            { rol_id: roleId, permiso_id: permission.permiso_id, active: true },
            { uniqueFields: ['rol_id', 'permiso_id'] }
          );
          summary.relationsCreated += 1;
        } else if (!_accessIsActive_(matches[0].active)) {
          SUNARPCore.updateRecordByFields(
            relationSource,
            { rol_id: roleId, permiso_id: permission.permiso_id },
            { active: true }
          );
          summary.relationsReactivated += 1;
        }
      });
    });
    return {
      value: Object.assign({
        success: true,
        message: 'El módulo Agentes SUNARP quedó provisionado. Asigna usuarios y ámbitos desde Administración de accesos.'
      }, summary),
      auditAfter: summary
    };
  });
}

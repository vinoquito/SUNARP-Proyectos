/**
 * Movimientos administrativos de personal.
 *
 * La solicitud referencia una asignación concreta; nunca impone una regla
 * global de una asignación activa por persona.
 * La persistencia se realiza mediante SUNARP Core y la auditoría central.
 */

const DIRECTORY_MOVEMENTS_CONFIG = Object.freeze({
  sourceKey: 'DIRECTORY',
  sheet: 'solicitudes_movimientos_personal',
  permission: 'INFORMACION_PERSONAL_MOVIMIENTOS_ADMINISTRAR',
  moduleId: 'MOD_INFO_PERSONAL',
  id: Object.freeze({ field: 'solicitud_id', prefix: 'MOV_', digits: 3 })
});

const DIRECTORY_MOVEMENT_TYPES = Object.freeze([
  'DESTAQUE',
  'ROTACION',
  'CONCURSO'
]);

const DIRECTORY_MOVEMENT_STATES = Object.freeze([
  'PENDIENTE',
  'OBSERVADA',
  'RECHAZADA',
  'EJECUTADA',
  'CANCELADA'
]);

const DIRECTORY_MOVEMENT_HEADERS = Object.freeze([
  'solicitud_id',
  'persona_id',
  'tipo_movimiento_id',
  'asignacion_origen_id',
  'estructura_local_destino_id',
  'local_destino_id',
  'cargo_destino_id',
  'condicion_cargo_destino',
  'anexo_destino',
  'fecha_inicio',
  'fecha_fin_prevista',
  'motivo',
  'documento_sustento',
  'estado',
  'observaciones',
  'asignacion_destino_id'
]);

const DIRECTORY_MOVEMENT_SCHEMA = Object.freeze({
  solicitud_id: { label: 'Identificador de solicitud', required: true, type: 'string', maxLength: 30 },
  persona_id: { label: 'Persona', required: true, type: 'string', maxLength: 30 },
  tipo_movimiento_id: { label: 'Tipo de movimiento', required: true, type: 'string' },
  asignacion_origen_id: { label: 'Asignación de origen', type: 'string', maxLength: 30 },
  estructura_local_destino_id: { label: 'Relación estructura-local de destino', type: 'string', maxLength: 100 },
  local_destino_id: { label: 'Local de destino', type: 'string', maxLength: 100 },
  cargo_destino_id: { label: 'Cargo de destino', required: true, type: 'string', maxLength: 100 },
  condicion_cargo_destino: { label: 'Condición del cargo de destino', type: 'string', maxLength: 100 },
  anexo_destino: { label: 'Anexo de destino', type: 'integer', min: 1, max: 99999 },
  fecha_inicio: { label: 'Fecha de inicio', required: true, type: 'string', maxLength: 10 },
  fecha_fin_prevista: { label: 'Fecha de fin prevista', type: 'string', maxLength: 10 },
  motivo: { label: 'Motivo', required: true, type: 'string', minLength: 3, maxLength: 1000 },
  documento_sustento: { label: 'Documento de sustento', type: 'string', maxLength: 500 },
  estado: { label: 'Estado', required: true, type: 'string' },
  observaciones: { label: 'Observaciones', type: 'string', maxLength: 1000 },
  asignacion_destino_id: { label: 'Asignación de destino', type: 'string', maxLength: 30 }
});

function _directoryMovementSource_() {
  return getIntranetDataSource(
    DIRECTORY_MOVEMENTS_CONFIG.sourceKey,
    DIRECTORY_MOVEMENTS_CONFIG.sheet,
    1
  );
}

function _directoryMovementAssertSheet_() {
  // Las operaciones de lectura del Core validan los encabezados requeridos
  // antes de devolver datos o permitir una escritura.
  return _directoryMovementSource_();
}

function _directoryMovementAuthorization_(permissionCode) {
  return _directoryAuthorizationContext_(
    _directoryText_(permissionCode) || DIRECTORY_MOVEMENTS_CONFIG.permission
  );
}

function _directoryMovementContext_() {
  return _directoryLoadContext_({
    includePersonalData: false,
    includePeople: true,
    includeAssignments: true,
    includeDocumentTypes: true,
    validateSnapshot: false
  });
}

function _directoryMovementRows_() {
  const source = _directoryMovementAssertSheet_();
  const result = SUNARPCore.listRecordsFromSourcesCached([{
    key: 'requests',
    source: source,
    requiredHeaders: DIRECTORY_MOVEMENT_HEADERS,
    // Las fechas deben llegar como se muestran en Sheets. El normalizador
    // convierte ese valor localizado al formato interno AAAA-MM-DD.
    valueMode: 'display'
  }], 15);
  return result.requests || [];
}

function _directoryMovementFindRequest_(solicitudId) {
  const id = _directoryText_(solicitudId);
  if (!id) throw new Error('Debes indicar la solicitud de movimiento.');
  const result = SUNARPCore.findRecordsByFields(
    _directoryMovementAssertSheet_(),
    { solicitud_id: id },
    {
      searchField: 'solicitud_id',
      requiredHeaders: DIRECTORY_MOVEMENT_HEADERS
    }
  );
  const matches = (result.records || []).filter(item =>
    _directoryKey_(item.solicitud_id) === id
  );
  if (matches.length > 1) throw new Error('El identificador de solicitud está duplicado.');
  if (!matches.length) throw new Error('No se encontró la solicitud "' + id + '".');
  return matches[0];
}

function _directoryMovementFindAssignment_(asignacionId) {
  const id = _directoryText_(asignacionId);
  if (!id) throw new Error('Debes seleccionar la asignación de origen.');
  const result = SUNARPCore.findRecordsByFields(
    _directorySource_(DIRECTORY_SERVICE_CONFIG.sheets.asignaciones),
    { asignacion_id: id },
    {
      searchField: 'asignacion_id',
      requiredHeaders: DIRECTORY_REQUIRED_HEADERS.asignaciones
    }
  );
  const matches = (result.records || []).filter(item =>
    _directoryKey_(item.asignacion_id) === id
  );
  if (matches.length > 1) throw new Error('El identificador de asignación está duplicado.');
  if (!matches.length) throw new Error('No se encontró la asignación "' + id + '".');
  return matches[0];
}

function _directoryMovementFindCondition_(conditionId) {
  const id = _directoryText_(conditionId);
  if (!id) return null;
  const result = SUNARPCore.findRecordsByFields(
    _directorySource_(DIRECTORY_SERVICE_CONFIG.sheets.condicionCargo),
    { id: id },
    {
      searchField: 'id',
      requiredHeaders: DIRECTORY_REQUIRED_HEADERS.condicionCargo
    }
  );
  const matches = (result.records || []).filter(item =>
    _directoryKey_(item.id) === id && _directoryIsActive_(item)
  );
  if (matches.length !== 1) {
    throw new Error('La condición de cargo seleccionada no existe o está inactiva.');
  }
  return matches[0];
}

function _directoryMovementNormalizeDate_(value, label, optional) {
  const empty = value === null || value === undefined ||
    (typeof value === 'string' && value.trim() === '');
  if (empty) {
    if (optional) return '';
    throw new Error(label + ' es obligatoria.');
  }

  const toIsoDate = (yearValue, monthValue, dayValue) => {
    const year = Number(yearValue);
    const month = Number(monthValue);
    const day = Number(dayValue);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      !Number.isInteger(year) || year < 1 || year > 9999 ||
      !Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(day) || day < 1 ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new Error(label + ' no es una fecha válida.');
    }
    return [
      String(year).padStart(4, '0'),
      String(month).padStart(2, '0'),
      String(day).padStart(2, '0')
    ].join('-');
  };

  const fromDateObject = date => {
    if (!date || !Number.isFinite(date.getTime())) {
      throw new Error(label + ' no es una fecha válida.');
    }
    const formatted = Utilities.formatDate(
      date,
      Session.getScriptTimeZone(),
      'yyyy-MM-dd'
    );
    const match = formatted.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) throw new Error(label + ' no se pudo normalizar.');
    return toIsoDate(match[1], match[2], match[3]);
  };

  // getValues() puede devolver Date y una lectura en caché puede devolver
  // su representación ISO. También se cubren fechas seriales de Sheets.
  if (Object.prototype.toString.call(value) === '[object Date]') {
    return fromDateObject(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 2958465) {
      throw new Error(label + ' no es una fecha válida.');
    }
    const serialDate = new Date(
      Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000
    );
    return toIsoDate(
      serialDate.getUTCFullYear(),
      serialDate.getUTCMonth() + 1,
      serialDate.getUTCDate()
    );
  }

  const raw = _directoryText_(value);
  const yearFirst = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[T\s])/);
  const numericDate = raw.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})(?:$|[T\s])/);
  if (yearFirst) {
    return toIsoDate(yearFirst[1], yearFirst[2], yearFirst[3]);
  }
  if (numericDate) {
    const first = Number(numericDate[1]);
    const second = Number(numericDate[2]);
    const year = Number(numericDate[3]);
    // Se reconoce MM/DD cuando el segundo componente no puede ser un mes.
    // En fechas ambiguas se conserva DD/MM, la convención institucional.
    const month = second > 12 && first <= 12 ? first : second;
    const day = second > 12 && first <= 12 ? second : first;
    return toIsoDate(year, month, day);
  }

  const normalizedName = raw.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const namedDate = normalizedName.match(
    /^(\d{1,2})\s+(?:de\s+)?([a-z.]+)(?:\s+de)?\s+(\d{4})(?:$|\s)/
  );
  if (namedDate) {
    const monthNames = {
      ene: 1, enero: 1, jan: 1, january: 1,
      feb: 2, febrero: 2, february: 2,
      mar: 3, marzo: 3, march: 3,
      abr: 4, abril: 4, apr: 4, april: 4,
      may: 5, mayo: 5,
      jun: 6, junio: 6, june: 6,
      jul: 7, julio: 7, july: 7,
      ago: 8, agosto: 8, aug: 8, august: 8,
      sep: 9, sept: 9, septiembre: 9, setiembre: 9, september: 9,
      oct: 10, octubre: 10, october: 10,
      nov: 11, noviembre: 11, november: 11,
      dic: 12, diciembre: 12, dec: 12, december: 12
    };
    const month = monthNames[namedDate[2].replace(/\.$/, '')];
    if (month) return toIsoDate(namedDate[3], month, namedDate[1]);
  }

  // Último recurso para representaciones textuales de Date con zona horaria.
  const timestamp = Date.parse(raw);
  if (Number.isFinite(timestamp)) {
    return fromDateObject(new Date(timestamp));
  }

  throw new Error(label + ' debe tener el formato AAAA-MM-DD o una fecha reconocible de la hoja.');
}

function _directoryMovementDateForList_(value, label, optional) {
  try {
    const normalized = _directoryMovementNormalizeDate_(value, label, optional);
    return { value: normalized, display: normalized, valid: true };
  } catch (error) {
    // Un dato de fecha anómalo no debe ocultar el resto de la bandeja.
    // La ejecución y las escrituras mantienen la validación estricta.
    return { value: '', display: 'Fecha no válida', valid: false };
  }
}
function _directoryMovementToday_() {
  return _directoryNormalizeDateInput_(new Date(), 'La fecha actual');
}

function _directoryMovementScopeRecord_(personaId, assignmentId, location) {
  return {
    asignacion_id: assignmentId || '',
    persona_id: personaId || '',
    estructura_id: _directoryKey_(location && location.estructura_id),
    sede_id: _directoryKey_(location && location.sede_id),
    local_id: _directoryKey_(location && location.local && location.local.id)
  };
}

function _directoryMovementAssertScope_(authorization, record, label) {
  _directoryAssertScope_(authorization, record, label);
}

function _directoryMovementIsInScope_(authorization, record) {
  return _accessRecordIsAllowed_(
    authorization.auth,
    DIRECTORY_MOVEMENTS_CONFIG.moduleId,
    record,
    authorization.structures,
    authorization.locals
  ) === true;
}

function _directoryMovementNormalizePayload_(payload, context, authorization) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Debes proporcionar los datos del movimiento.');
  }
  _directoryAssertAllowedFields_(payload, [
    'solicitud_desde',
    'persona_id',
    'tipo_movimiento_id',
    'asignacion_origen_id',
    'estructura_local_destino_id',
    'local_destino_id',
    'cargo_destino_id',
    'condicion_cargo_destino',
    'anexo_destino',
    'fecha_inicio',
    'fecha_fin_prevista',
    'motivo',
    'documento_sustento',
    'observaciones'
  ], 'solicitudes de movimientos de personal');

  const mode = _directoryText_(payload.solicitud_desde).toUpperCase();
  if (!['ORIGEN', 'DESTINO', 'ADMINISTRACION'].includes(mode)) {
    throw new Error('Indica si la solicitud se presenta desde el origen o desde el destino.');
  }

  const typeId = _directoryText_(payload.tipo_movimiento_id).toUpperCase();
  if (!DIRECTORY_MOVEMENT_TYPES.includes(typeId)) {
    throw new Error('Selecciona un tipo de movimiento válido: Destaque, Rotación o Concurso.');
  }

  const originId = _directoryText_(payload.asignacion_origen_id);
  if (mode === 'ORIGEN' && !originId) {
    throw new Error('Selecciona la asignación activa desde la que solicitas el movimiento.');
  }
  if (mode === 'DESTINO' && originId) {
    throw new Error('Una solicitud presentada desde el destino no debe declarar la asignación de origen.');
  }
  if (mode === 'ADMINISTRACION' && !originId) {
    throw new Error('Administración debe identificar la asignación de origen antes de completar la solicitud.');
  }

  let source = null;
  let sourceLocation = null;
  let personaId = _directoryKey_(payload.persona_id);
  if (originId) {
    source = _directoryMovementFindAssignment_(originId);
    if (!_directoryIsActive_(source)) {
      throw new Error('La asignación de origen ya no está activa. Actualiza la información antes de continuar.');
    }
    const sourcePersonaId = _directoryKey_(source.persona_id);
    if (personaId && personaId !== sourcePersonaId) {
      throw new Error('La asignación de origen no pertenece a la persona seleccionada.');
    }
    personaId = sourcePersonaId;
    sourceLocation = _directoryResolveAssignmentLocation_(source, context, true);
    if (mode === 'ORIGEN' || mode === 'ADMINISTRACION') {
      _directoryMovementAssertScope_(
        authorization,
        _directoryMovementScopeRecord_(personaId, source.asignacion_id, sourceLocation),
        'La asignación de origen está fuera de tus ámbitos de acceso.'
      );
    }
  } else if (mode !== 'DESTINO') {
    throw new Error('No se pudo determinar la asignación de origen.');
  }

  if (!personaId) throw new Error('Identifica a la persona que se solicita trasladar.');
  const person = _directoryFindPersonById_(personaId);
  if (!person) throw new Error('No se encontró la persona vinculada a la solicitud.');

  const relationId = _directoryText_(payload.estructura_local_destino_id);
  const requestedLocalId = _directoryText_(payload.local_destino_id);
  const targetLocation = _directoryResolveAssignmentLocation_({
    estructura_local_id: relationId,
    local_id: requestedLocalId
  }, context, true);
  const localId = _directoryKey_(targetLocation.local && targetLocation.local.id);
  if (!relationId && !localId) {
    throw new Error('Selecciona una unidad orgánica o un local de destino.');
  }

  const cargoId = _directoryText_(payload.cargo_destino_id);
  if (!cargoId) throw new Error('Selecciona el cargo de destino.');
  const conditionId = _directoryText_(payload.condicion_cargo_destino);
  if (conditionId) _directoryMovementFindCondition_(conditionId);

  const targetAssignment = {
    asignacion_id: 'MOVIMIENTO_VALIDATION',
    persona_id: personaId,
    cargo_id: cargoId,
    condicion_cargo: conditionId,
    anexo: _directoryNormalizeInteger_(payload.anexo_destino, 'Anexo de destino', true),
    estructura_local_id: relationId,
    local_id: localId,
    observaciones: '',
    active: true,
    order: 1
  };
  _directoryValidateAssignmentReferences_(targetAssignment, context);

  // Cada solicitante acredita el ámbito desde el que presenta la petición.
  // Administración validará ambos extremos al completar/revisar la solicitud.
  if (mode === 'DESTINO' || mode === 'ADMINISTRACION') {
    _directoryMovementAssertScope_(
      authorization,
      _directoryMovementScopeRecord_(personaId, '', targetLocation),
      'El destino está fuera de tus ámbitos de acceso.'
    );
  }

  const startDate = _directoryMovementNormalizeDate_(payload.fecha_inicio, 'La fecha de inicio', false);
  const endDate = _directoryMovementNormalizeDate_(payload.fecha_fin_prevista, 'La fecha de fin prevista', true);
  if (endDate && endDate < startDate) {
    throw new Error('La fecha de fin prevista no puede ser anterior a la fecha de inicio.');
  }

  const reason = _directoryText_(payload.motivo);
  if (reason.length < 3 || reason.length > 1000) {
    throw new Error('El motivo debe contener entre 3 y 1000 caracteres.');
  }

  const record = {
    persona_id: personaId,
    tipo_movimiento_id: typeId,
    asignacion_origen_id: originId ? _directoryKey_(source.asignacion_id) : '',
    estructura_local_destino_id: relationId,
    local_destino_id: localId,
    cargo_destino_id: cargoId,
    condicion_cargo_destino: conditionId,
    anexo_destino: targetAssignment.anexo,
    fecha_inicio: startDate,
    fecha_fin_prevista: endDate,
    motivo: reason,
    documento_sustento: _directoryText_(payload.documento_sustento),
    observaciones: _directoryText_(payload.observaciones)
  };

  if (record.documento_sustento.length > 500) {
    throw new Error('El documento de sustento no debe exceder 500 caracteres.');
  }
  if (record.observaciones.length > 1000) {
    throw new Error('Las observaciones no deben exceder 1000 caracteres.');
  }

  return {
    record: record,
    person: person,
    source: source,
    sourceLocation: sourceLocation,
    targetLocation: targetLocation,
    requestMode: mode
  };
}

function _directoryMovementAssertNoPending_(sourceAssignmentId, requests, excludeSolicitudId) {
  const id = _directoryKey_(sourceAssignmentId);
  const excluded = _directoryKey_(excludeSolicitudId);
  const matches = (requests || []).filter(item =>
    _directoryKey_(item.asignacion_origen_id) === id &&
    _directoryKey_(item.solicitud_id) !== excluded &&
    ['PENDIENTE', 'OBSERVADA'].includes(_directoryText_(item.estado).toUpperCase())
  );
  if (matches.length) {
    throw new Error('La asignación seleccionada ya tiene una solicitud pendiente de atención: ' +
      _directoryKey_(matches[0].solicitud_id) + '.');
  }
}

function _directoryMovementAssertNoPendingDestination_(personaId, target, requests, excludeSolicitudId) {
  const personId = _directoryKey_(personaId);
  const relationId = _directoryKey_(target && target.estructura_local_destino_id);
  const localId = _directoryKey_(target && target.local_destino_id);
  const excluded = _directoryKey_(excludeSolicitudId);
  const duplicate = (requests || []).find(item =>
    _directoryKey_(item.persona_id) === personId &&
    _directoryKey_(item.estructura_local_destino_id) === relationId &&
    _directoryKey_(item.local_destino_id) === localId &&
    _directoryKey_(item.solicitud_id) !== excluded &&
    ['PENDIENTE', 'OBSERVADA'].includes(_directoryText_(item.estado).toUpperCase())
  );
  if (duplicate) {
    throw new Error('Ya existe una solicitud pendiente para esta persona y este destino: ' +
      _directoryKey_(duplicate.solicitud_id) + '.');
  }
}


function _directoryMovementInsert_(values, requests, authorization, event) {
  const source = _directoryMovementAssertSheet_();
  const record = Object.assign({
    solicitud_id: _directoryGenerateId_(requests, DIRECTORY_MOVEMENTS_CONFIG.id),
    estado: 'PENDIENTE',
    asignacion_destino_id: ''
  }, values);

  SUNARPCore.assertValidRecord(record, DIRECTORY_MOVEMENT_SCHEMA);
  const auditEvent = Object.assign({}, event, { registro_id: record.solicitud_id });
  return _accessRunAudited_(authorization.auth, auditEvent, function () {
    const result = SUNARPCore.insertRecord(source, record, {
      idField: 'solicitud_id',
      schema: DIRECTORY_MOVEMENT_SCHEMA,
      uniqueFields: ['solicitud_id']
    });
    return {
      value: Object.assign({}, result, { solicitud: record }),
      auditAfter: record
    };
  });
}

function getDirectoryPersonnelMovementsCapabilities() {
  const auth = requirePermission_('INFORMACION_PERSONAL_VER', DIRECTORY_MOVEMENTS_CONFIG.moduleId);
  return {
    canViewMovements: true,
    canRequestMovements: SUNARPCore.authorizationHasPermission(
      auth,
      'INFORMACION_PERSONAL_CREAR',
      DIRECTORY_MOVEMENTS_CONFIG.moduleId
    ) === true,
    canManageMovements: SUNARPCore.authorizationHasPermission(
      auth,
      DIRECTORY_MOVEMENTS_CONFIG.permission,
      DIRECTORY_MOVEMENTS_CONFIG.moduleId
    ) === true
  };
}

/**
 * Bootstrap común para el formulario único de movimientos.
 * Reutiliza los catálogos, la jerarquía SUNARP Core y los ámbitos de
 * Información de personal. Cada operación de escritura vuelve a autorizarse.
 */
function getDirectoryPersonnelMovementFormBootstrap() {
  const startedAt = Date.now();
  const authorizationStartedAt = Date.now();
  const auth = requirePermission_('INFORMACION_PERSONAL_VER', DIRECTORY_MOVEMENTS_CONFIG.moduleId);
  const authorizationElapsed = Date.now() - authorizationStartedAt;
  const canRequest = SUNARPCore.authorizationHasPermission(
    auth,
    'INFORMACION_PERSONAL_CREAR',
    DIRECTORY_MOVEMENTS_CONFIG.moduleId
  ) === true;
  const canManage = SUNARPCore.authorizationHasPermission(
    auth,
    DIRECTORY_MOVEMENTS_CONFIG.permission,
    DIRECTORY_MOVEMENTS_CONFIG.moduleId
  ) === true;
  if (!canRequest && !canManage) {
    throw new Error('No tienes permiso para presentar ni administrar solicitudes de movimientos.');
  }
  return _directoryBuildFormCatalogPayload_(auth, startedAt, authorizationElapsed);
}

function getDirectoryPersonnelMovementsData() {
  const authorization = _directoryAuthorizationContext_('INFORMACION_PERSONAL_VER');
  const canRequest = SUNARPCore.authorizationHasPermission(
    authorization.auth,
    'INFORMACION_PERSONAL_CREAR',
    DIRECTORY_MOVEMENTS_CONFIG.moduleId
  ) === true;
  const canManage = SUNARPCore.authorizationHasPermission(
    authorization.auth,
    DIRECTORY_MOVEMENTS_CONFIG.permission,
    DIRECTORY_MOVEMENTS_CONFIG.moduleId
  ) === true;

  const context = _directoryMovementContext_();
  const requests = _directoryMovementRows_();
  const peopleMap = _directoryCreateMap_(context.personas || [], 'persona_id');
  const cargoMap = _directoryCreateMap_(context.cargos || []);
  const assignmentMap = _directoryCreateMap_(context.asignaciones || [], 'asignacion_id');
  const conditionResult = SUNARPCore.listRecordsFromSourcesCached([{
    key: 'conditions',
    source: _directorySource_(DIRECTORY_SERVICE_CONFIG.sheets.condicionCargo),
    requiredHeaders: DIRECTORY_REQUIRED_HEADERS.condicionCargo
  }], DIRECTORY_CATALOG_CACHE_TTL);
  const needsMovementCatalogs = canRequest || canManage;
  const conditions = needsMovementCatalogs
    ? (conditionResult.conditions || []).filter(_directoryIsActive_)
    : [];
  const documentTypes = needsMovementCatalogs
    ? (context.documentTypes || []).filter(_directoryIsActive_)
    : [];

  // Solo se ofrecen como origen las asignaciones activas dentro del ámbito efectivo.
  const activeAssignments = [];
  if (needsMovementCatalogs) (context.asignaciones || []).forEach(assignment => {
    if (!_directoryIsActive_(assignment)) return;
    const person = peopleMap.get(_directoryKey_(assignment.persona_id));
    if (!person) return;
    try {
      const location = _directoryResolveAssignmentLocation_(assignment, context, true);
      const scopeRecord = _directoryMovementScopeRecord_(
        assignment.persona_id,
        assignment.asignacion_id,
        location
      );
      if (!_directoryMovementIsInScope_(authorization, scopeRecord)) return;
      const cargo = cargoMap.get(_directoryKey_(assignment.cargo_id));
      activeAssignments.push({
        asignacion_id: _directoryKey_(assignment.asignacion_id),
        persona_id: _directoryKey_(assignment.persona_id),
        nombres: _directoryText_(person.nombres),
        apellidos: _directoryText_(person.apellidos),
        cargo_id: _directoryKey_(assignment.cargo_id),
        cargo_name: _directoryText_(cargo && cargo.name),
        condicion_cargo: _directoryText_(assignment.condicion_cargo),
        anexo: _directoryText_(assignment.anexo),
        estructura_local_id: _directoryKey_(assignment.estructura_local_id),
        local_id: _directoryKey_(location.local && location.local.id),
        sede_id: _directoryKey_(location.sede_id),
        display: [
          _directoryText_(cargo && cargo.name) || 'Cargo sin especificar',
          _directoryKey_(assignment.asignacion_id)
        ].filter(Boolean).join(' · ')
      });
    } catch (error) {
      console.warn('[DirectoryMovements] Se omitió una asignación sin adscripción válida:', assignment.asignacion_id, error.message);
    }
  });

  // Los destinos ya no se exponen como una lista plana. El formulario usa
  // la cascada Core de sedes, locales y dependencias.
  activeAssignments.sort((a, b) => a.display.localeCompare(b.display, 'es', { sensitivity: 'base' }));

  const pendingReturnSources = new Set(requests.filter(item =>
    /^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(item.motivo)) &&
    ['PENDIENTE', 'OBSERVADA'].includes(_directoryText_(item.estado).toUpperCase())
  ).map(item => _directoryKey_(item.asignacion_origen_id)));

  const visibleRequests = [];
  requests.forEach(request => {
    const sourceId = _directoryKey_(request.asignacion_origen_id);
    const sourceAssignment = sourceId ? assignmentMap.get(sourceId) : null;
    const person = peopleMap.get(_directoryKey_(request.persona_id));
    if (!person) return;

    let sourceLocation = null;
    let sourceAllowed = false;
    if (sourceAssignment) {
      try {
        sourceLocation = _directoryResolveAssignmentLocation_(sourceAssignment, context, false);
        sourceAllowed = _directoryMovementIsInScope_(
          authorization,
          _directoryMovementScopeRecord_(request.persona_id, sourceId, sourceLocation)
        );
      } catch (error) {
        sourceAllowed = false;
      }
    }

    let destinationLocation = null;
    let destinationAllowed = false;
    try {
      destinationLocation = _directoryResolveAssignmentLocation_({
        estructura_local_id: request.estructura_local_destino_id,
        local_id: request.local_destino_id
      }, context, false);
      destinationAllowed = _directoryMovementIsInScope_(
        authorization,
        _directoryMovementScopeRecord_(request.persona_id, '', destinationLocation)
      );
    } catch (error) {
      destinationAllowed = false;
      destinationLocation = null;
    }

    if (!sourceAllowed && !destinationAllowed) return;
    // La revisión corresponde al ámbito de destino. Las operaciones que
    // modifican asignaciones exigen además ámbito efectivo en el origen.
    const canReviewRequest = canManage && destinationAllowed;
    const requestState = _directoryText_(request.estado).toUpperCase();
    const canManageBothEnds = canReviewRequest &&
      Boolean(sourceId && sourceAssignment && sourceAllowed);
    const canEditRequest = canManageBothEnds &&
      _directoryIsActive_(sourceAssignment) &&
      ['PENDIENTE', 'OBSERVADA'].includes(requestState);
    const canExecuteRequest = canManageBothEnds &&
      _directoryIsActive_(sourceAssignment) &&
      requestState === 'PENDIENTE';
    const sourceRelation = sourceLocation && sourceLocation.relation;
    const destinationRelation = destinationLocation && destinationLocation.relation;
    const isReturn = /^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(request.motivo));
    // El esquema acordado no guarda un solicitante individual. La cancelación
    // para usuarios solicitantes se autoriza por permiso de creación y por
    // ámbito efectivo en al menos uno de los extremos de la solicitud.
    const canCancelRequest = !canManage && canRequest && !isReturn &&
      ['PENDIENTE', 'OBSERVADA'].includes(requestState) &&
      (sourceAllowed || destinationAllowed);
    const destinationCargo = destinationAllowed ? cargoMap.get(_directoryKey_(request.cargo_destino_id)) : null;
    const temporaryAssignment = assignmentMap.get(_directoryKey_(request.asignacion_destino_id));
    const isReturnable = canManageBothEnds && !isReturn &&
      ['DESTAQUE', 'ROTACION'].includes(_directoryText_(request.tipo_movimiento_id).toUpperCase()) &&
      _directoryText_(request.estado).toUpperCase() === 'EJECUTADA' &&
      sourceAssignment &&
      temporaryAssignment &&
      _directoryIsActive_(temporaryAssignment) &&
      !_directoryIsActive_(sourceAssignment) &&
      !pendingReturnSources.has(_directoryKey_(temporaryAssignment.asignacion_id));

    // No devolver identificadores ni referencias del extremo que queda fuera del ámbito.
    const safeRequest = Object.assign({}, request);
    if (!sourceAllowed) safeRequest.asignacion_origen_id = '';
    if (!destinationAllowed) {
      safeRequest.estructura_local_destino_id = '';
      safeRequest.local_destino_id = '';
      safeRequest.cargo_destino_id = '';
      safeRequest.condicion_cargo_destino = '';
      safeRequest.anexo_destino = '';
      safeRequest.asignacion_destino_id = '';
    }
    const startDate = _directoryMovementDateForList_(
      request.fecha_inicio, 'La fecha de inicio', false
    );
    const endDate = _directoryMovementDateForList_(
      request.fecha_fin_prevista, 'La fecha de fin prevista', true
    );
    visibleRequests.push(Object.assign(safeRequest, {
      fecha_inicio: startDate.value,
      fecha_inicio_display: startDate.display,
      fecha_inicio_invalida: !startDate.valid,
      fecha_fin_prevista: endDate.value,
      fecha_fin_prevista_display: endDate.display,
      fecha_fin_prevista_invalida: !endDate.valid,
      persona_nombre: [person.nombres, person.apellidos].filter(Boolean).join(' '),
      tipo_movimiento_display: _directoryText_(request.tipo_movimiento_id) + (isReturn ? ' · Retorno' : ''),
      origen_display: !sourceId
        ? 'Pendiente de identificar por Administración'
        : sourceAllowed
          ? [
              sourceRelation ? sourceRelation.estructura_path : 'Asignación directa a local',
              sourceLocation.local && sourceLocation.local.name
            ].filter(Boolean).join(' · ')
          : 'Fuera de tu ámbito',
      destino_display: destinationAllowed
        ? [
            destinationRelation ? destinationRelation.estructura_path : 'Asignación directa a local',
            destinationLocation.local && destinationLocation.local.name
          ].filter(Boolean).join(' · ')
        : 'Fuera de tu ámbito',
      cargo_destino_display: _directoryText_(destinationCargo && destinationCargo.name),
      canReview: Boolean(canReviewRequest),
      canAdminister: Boolean(canReviewRequest),
      canEdit: Boolean(canEditRequest),
      canExecute: Boolean(canExecuteRequest),
      canCancel: Boolean(canCancelRequest),
      canCompleteOrigin: Boolean(
        canReviewRequest && !sourceId &&
        activeAssignments.some(item => item.persona_id === _directoryKey_(request.persona_id))
      ),
      canReturn: Boolean(isReturnable)
    }));
  });

  visibleRequests.sort((a, b) =>
    _directoryText_(b.solicitud_id).localeCompare(_directoryText_(a.solicitud_id), 'es', { numeric: true })
  );

  return {
    requests: visibleRequests,
    assignments: activeAssignments,
    destinations: [],
    requestDestinations: [],
    cargos: (context.cargos || []).filter(_directoryIsActive_).map(item => ({
      id: _directoryKey_(item.id), name: _directoryText_(item.name)
    })),
    conditions: conditions.map(item => ({
      id: _directoryKey_(item.id), name: _directoryText_(item.name)
    })),
    documentTypes: documentTypes.map(item => ({
      id: _directoryKey_(item.id), name: _directoryText_(item.name)
    })),
    types: DIRECTORY_MOVEMENT_TYPES.slice(),
    canRequestMovements: canRequest,
    canManageMovements: canManage
  };
}

function createDirectoryPersonnelMovement(payload) {
  const mode = _directoryText_(payload && payload.solicitud_desde).toUpperCase();
  if (!['ORIGEN', 'DESTINO'].includes(mode)) {
    throw new Error('Selecciona una modalidad válida de solicitud: origen o destino.');
  }
  const authorization = _directoryMovementAuthorization_('INFORMACION_PERSONAL_CREAR');
  const context = _directoryMovementContext_();
  const requests = _directoryMovementRows_();
  const normalized = _directoryMovementNormalizePayload_(payload, context, authorization);

  if (normalized.record.asignacion_origen_id) {
    _directoryMovementAssertNoPending_(
      normalized.record.asignacion_origen_id,
      requests,
      ''
    );
  } else {
    _directoryMovementAssertNoPendingDestination_(
      normalized.record.persona_id,
      normalized.record,
      requests,
      ''
    );
  }

  return _directoryMovementInsert_(
    normalized.record,
    requests,
    authorization,
    {
      accion: 'CREAR_SOLICITUD_MOVIMIENTO_PERSONAL',
      modulo: 'INFORMACION_PERSONAL',
      tipo_entidad: 'MOVIMIENTO_PERSONAL',
      registro_id: normalized.record.persona_id,
      registro_nombre: [normalized.person.nombres, normalized.person.apellidos].filter(Boolean).join(' '),
      detalle: mode === 'ORIGEN'
        ? 'Solicitud de movimiento presentada desde la asignación de origen.'
        : 'Solicitud de incorporación presentada desde el ámbito de destino; Administración identificará la asignación de origen.',
      datos_antes: null
    }
  );
}

function updateDirectoryPersonnelMovement(payload) {
  const authorization = _directoryMovementAuthorization_();
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Debes indicar la solicitud que se actualizará.');
  }
  const solicitudId = _directoryText_(payload.solicitud_id);
  const existing = _directoryMovementFindRequest_(solicitudId);
  const state = _directoryText_(existing.estado).toUpperCase();
  if (!['PENDIENTE', 'OBSERVADA'].includes(state)) {
    throw new Error('Solo se pueden editar solicitudes pendientes u observadas.');
  }

  const existingOriginId = _directoryKey_(existing.asignacion_origen_id);
  const requestedOriginId = _directoryText_(payload.asignacion_origen_id);
  if (existingOriginId && requestedOriginId && requestedOriginId !== existingOriginId) {
    throw new Error('No se puede sustituir una asignación de origen que ya fue validada en la solicitud.');
  }
  const selectedOriginId = existingOriginId || requestedOriginId;
  const context = _directoryMovementContext_();
  const requests = _directoryMovementRows_();
  const mergedPayload = Object.assign({}, existing, payload, {
    persona_id: existing.persona_id,
    asignacion_origen_id: selectedOriginId,
    solicitud_desde: selectedOriginId ? 'ADMINISTRACION' : 'DESTINO'
  });
  delete mergedPayload.solicitud_id;
  delete mergedPayload.estado;
  delete mergedPayload.asignacion_destino_id;

  const normalized = _directoryMovementNormalizePayload_(mergedPayload, context, authorization);
  const existingReturnReference = _directoryText_(existing.motivo)
    .match(/^RETORNO DE MOVIMIENTO:\s*([A-Z0-9_-]+)/i);
  if (existingReturnReference) {
    const updatedReturnReference = _directoryText_(normalized.record.motivo)
      .match(/^RETORNO DE MOVIMIENTO:\s*([A-Z0-9_-]+)/i);
    if (
      !updatedReturnReference ||
      _directoryKey_(updatedReturnReference[1]) !== _directoryKey_(existingReturnReference[1]) ||
      _directoryKey_(normalized.record.tipo_movimiento_id) !== _directoryKey_(existing.tipo_movimiento_id)
    ) {
      throw new Error('No se puede desvincular ni cambiar el tipo del movimiento original de una solicitud de retorno.');
    }
  }

  if (normalized.record.asignacion_origen_id) {
    _directoryMovementAssertNoPending_(
      normalized.record.asignacion_origen_id,
      requests,
      solicitudId
    );
  } else {
    _directoryMovementAssertNoPendingDestination_(
      normalized.record.persona_id,
      normalized.record,
      requests,
      solicitudId
    );
  }

  const updated = Object.assign({}, normalized.record, {
    estado: 'PENDIENTE',
    asignacion_destino_id: ''
  });
  const result = _accessRunAudited_(authorization.auth, {
    accion: 'ACTUALIZAR_SOLICITUD_MOVIMIENTO_PERSONAL',
    modulo: 'INFORMACION_PERSONAL',
    tipo_entidad: 'MOVIMIENTO_PERSONAL',
    registro_id: solicitudId,
    registro_nombre: [normalized.person.nombres, normalized.person.apellidos].filter(Boolean).join(' '),
    detalle: selectedOriginId && !existingOriginId
      ? 'Administración identificó y validó la asignación de origen; la solicitud vuelve a estado pendiente.'
      : 'Administración actualizó una solicitud de movimiento pendiente u observada.',
    datos_antes: existing
  }, function () {
    const write = SUNARPCore.updateRecord(
      _directoryMovementAssertSheet_(),
      'solicitud_id',
      solicitudId,
      updated,
      { schema: DIRECTORY_MOVEMENT_SCHEMA }
    );
    return { value: write, auditAfter: Object.assign({ solicitud_id: solicitudId }, updated) };
  });
  return result;
}

function setDirectoryPersonnelMovementStatus(solicitudId, nextState, observations) {
  const authorization = _directoryAuthorizationContext_('INFORMACION_PERSONAL_VER');
  const canManage = SUNARPCore.authorizationHasPermission(
    authorization.auth,
    DIRECTORY_MOVEMENTS_CONFIG.permission,
    DIRECTORY_MOVEMENTS_CONFIG.moduleId
  ) === true;
  const canRequest = SUNARPCore.authorizationHasPermission(
    authorization.auth,
    'INFORMACION_PERSONAL_CREAR',
    DIRECTORY_MOVEMENTS_CONFIG.moduleId
  ) === true;
  const id = _directoryText_(solicitudId);
  const targetState = _directoryText_(nextState).toUpperCase();
  if (!['PENDIENTE', 'OBSERVADA', 'RECHAZADA', 'CANCELADA'].includes(targetState)) {
    throw new Error('El estado solicitado no está permitido.');
  }
  if (!canManage && !(targetState === 'CANCELADA' && canRequest)) {
    throw new Error('No tienes permiso para realizar esta acción sobre la solicitud.');
  }

  const existing = _directoryMovementFindRequest_(id);
  const currentState = _directoryText_(existing.estado).toUpperCase();
  const validTransition =
    (currentState === 'PENDIENTE' && ['OBSERVADA', 'RECHAZADA', 'CANCELADA'].includes(targetState)) ||
    (currentState === 'OBSERVADA' && ['PENDIENTE', 'RECHAZADA', 'CANCELADA'].includes(targetState));
  if (!validTransition) throw new Error('La solicitud ya no admite ese cambio de estado.');

  const context = _directoryMovementContext_();
  if (targetState === 'CANCELADA' && !canManage) {
    let sourceAllowed = false;
    const sourceId = _directoryKey_(existing.asignacion_origen_id);
    if (sourceId) {
      const sourceAssignment = (context.asignaciones || []).find(item =>
        _directoryKey_(item.asignacion_id) === sourceId
      );
      if (sourceAssignment) {
        try {
          const sourceLocation = _directoryResolveAssignmentLocation_(sourceAssignment, context, false);
          sourceAllowed = _directoryMovementIsInScope_(
            authorization,
            _directoryMovementScopeRecord_(existing.persona_id, sourceId, sourceLocation)
          );
        } catch (error) {
          sourceAllowed = false;
        }
      }
    }

    let destinationAllowed = false;
    try {
      const destinationLocation = _directoryResolveAssignmentLocation_({
        estructura_local_id: existing.estructura_local_destino_id,
        local_id: existing.local_destino_id
      }, context, false);
      destinationAllowed = _directoryMovementIsInScope_(
        authorization,
        _directoryMovementScopeRecord_(existing.persona_id, '', destinationLocation)
      );
    } catch (error) {
      destinationAllowed = false;
    }

    if (!sourceAllowed && !destinationAllowed) {
      throw new Error('Solo puedes cancelar solicitudes relacionadas con tus ámbitos de acceso.');
    }
  } else {
    // Administración revisa y cancela desde el ámbito de destino.
    const destinationLocation = _directoryResolveAssignmentLocation_({
      estructura_local_id: existing.estructura_local_destino_id,
      local_id: existing.local_destino_id
    }, context, false);
    _directoryMovementAssertScope_(
      authorization,
      _directoryMovementScopeRecord_(existing.persona_id, '', destinationLocation),
      'El destino está fuera de tus ámbitos de acceso.'
    );
  }

  const note = observations === undefined
    ? _directoryText_(existing.observaciones)
    : _directoryText_(observations);
  if (note.length > 1000) throw new Error('Las observaciones no deben exceder 1000 caracteres.');
  if (targetState === 'OBSERVADA' && !note) {
    throw new Error('Debes ingresar la observación para devolver la solicitud.');
  }

  return _accessRunAudited_(authorization.auth, {
    accion: targetState === 'CANCELADA'
      ? 'CANCELAR_SOLICITUD_MOVIMIENTO_PERSONAL'
      : 'CAMBIAR_ESTADO_SOLICITUD_MOVIMIENTO_PERSONAL',
    modulo: 'INFORMACION_PERSONAL',
    tipo_entidad: 'MOVIMIENTO_PERSONAL',
    registro_id: id,
    registro_nombre: id,
    detalle: targetState === 'CANCELADA'
      ? (canManage
        ? 'Administración canceló una solicitud de movimiento.'
        : 'Un usuario con permiso de solicitud canceló una solicitud dentro de sus ámbitos de acceso.')
      : 'Cambio administrativo de estado de una solicitud de movimiento.',
    datos_antes: existing
  }, function () {
    const changes = { estado: targetState, observaciones: note };
    const result = SUNARPCore.updateRecord(
      _directoryMovementAssertSheet_(),
      'solicitud_id',
      id,
      changes,
      { schema: DIRECTORY_MOVEMENT_SCHEMA }
    );
    return {
      value: result,
      auditAfter: Object.assign({}, existing, changes)
    };
  });
}

function createDirectoryPersonnelMovementReturn(solicitudId, payload) {
  const authorization = _directoryMovementAuthorization_();
  const originalRequest = _directoryMovementFindRequest_(solicitudId);
  const typeId = _directoryText_(originalRequest.tipo_movimiento_id).toUpperCase();
  if (
    _directoryText_(originalRequest.estado).toUpperCase() !== 'EJECUTADA' ||
    !['DESTAQUE', 'ROTACION'].includes(typeId) ||
    /^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(originalRequest.motivo))
  ) {
    throw new Error('Solo se puede registrar el retorno de un destaque o una rotación ejecutados.');
  }

  const context = _directoryMovementContext_();
  const originalAssignment = _directoryMovementFindAssignment_(originalRequest.asignacion_origen_id);
  const temporaryAssignment = _directoryMovementFindAssignment_(originalRequest.asignacion_destino_id);
  if (_directoryIsActive_(originalAssignment)) {
    throw new Error('La asignación original ya está activa; no requiere retorno.');
  }
  if (!_directoryIsActive_(temporaryAssignment)) {
    throw new Error('La asignación temporal ya no está activa. Revisa los movimientos posteriores antes de registrar el retorno.');
  }
  if (_directoryKey_(originalAssignment.persona_id) !== _directoryKey_(temporaryAssignment.persona_id) ||
      _directoryKey_(originalAssignment.persona_id) !== _directoryKey_(originalRequest.persona_id)) {
    throw new Error('Las asignaciones del movimiento no corresponden a la misma persona.');
  }

  const sourceLocation = _directoryResolveAssignmentLocation_(temporaryAssignment, context, true);
  const originalLocation = _directoryResolveAssignmentLocation_(originalAssignment, context, true);
  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(originalRequest.persona_id, temporaryAssignment.asignacion_id, sourceLocation),
    'La asignación temporal está fuera de tus ámbitos de acceso.'
  );
  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(originalRequest.persona_id, originalAssignment.asignacion_id, originalLocation),
    'La asignación original está fuera de tus ámbitos de acceso.'
  );

  const requestPayload = payload || {};
  _directoryAssertAllowedFields_(requestPayload, [
    'fecha_inicio', 'motivo', 'documento_sustento', 'observaciones'
  ], 'retorno de movimiento');
  const reason = _directoryText_(requestPayload.motivo);
  if (reason.length < 3 || reason.length > 900) {
    throw new Error('Indica el motivo del retorno (entre 3 y 900 caracteres).');
  }

  const requests = _directoryMovementRows_();
  const previousReturn = requests.find(item =>
    _directoryKey_(item.asignacion_origen_id) === _directoryKey_(temporaryAssignment.asignacion_id) &&
    /^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(item.motivo)) &&
    ['PENDIENTE', 'OBSERVADA'].includes(_directoryText_(item.estado).toUpperCase())
  );
  if (previousReturn) {
    throw new Error('Ya existe una solicitud de retorno pendiente: ' + previousReturn.solicitud_id + '.');
  }

  const startDate = _directoryMovementNormalizeDate_(requestPayload.fecha_inicio, 'La fecha de inicio', false);
  const document = _directoryText_(requestPayload.documento_sustento);
  const note = _directoryText_(requestPayload.observaciones);
  if (document.length > 500 || note.length > 1000) {
    throw new Error('Revisa la longitud del documento de sustento o de las observaciones.');
  }

  const person = _directoryFindPersonById_(originalRequest.persona_id);
  const values = {
    persona_id: _directoryKey_(originalRequest.persona_id),
    tipo_movimiento_id: typeId,
    asignacion_origen_id: _directoryKey_(temporaryAssignment.asignacion_id),
    estructura_local_destino_id: _directoryKey_(originalAssignment.estructura_local_id),
    local_destino_id: _directoryKey_(originalLocation.local && originalLocation.local.id),
    cargo_destino_id: _directoryKey_(originalAssignment.cargo_id),
    condicion_cargo_destino: _directoryText_(originalAssignment.condicion_cargo),
    anexo_destino: _directoryNormalizeInteger_(originalAssignment.anexo, 'Anexo de destino', true),
    fecha_inicio: startDate,
    fecha_fin_prevista: '',
    motivo: 'RETORNO DE MOVIMIENTO: ' + _directoryKey_(originalRequest.solicitud_id) + ' — ' + reason,
    documento_sustento: document,
    observaciones: note
  };

  return _directoryMovementInsert_(
    values,
    requests,
    authorization,
    {
      accion: 'CREAR_SOLICITUD_RETORNO_MOVIMIENTO_PERSONAL',
      modulo: 'INFORMACION_PERSONAL',
      tipo_entidad: 'MOVIMIENTO_PERSONAL',
      registro_id: values.persona_id,
      registro_nombre: [person && person.nombres, person && person.apellidos].filter(Boolean).join(' '),
      detalle: 'Registro de una solicitud de retorno vinculada a un destaque o rotación.',
      datos_antes: null
    }
  );

}

function executeDirectoryPersonnelMovement(solicitudId) {
  const authorization = _directoryMovementAuthorization_();
  const id = _directoryText_(solicitudId);
  const request = _directoryMovementFindRequest_(id);
  if (_directoryText_(request.estado).toUpperCase() !== 'PENDIENTE') {
    throw new Error('Solo se pueden ejecutar solicitudes en estado PENDIENTE. Atiende primero las observaciones.');
  }
  const requestStartDate = _directoryMovementNormalizeDate_(request.fecha_inicio, 'La fecha de inicio', false);
  if (requestStartDate > _directoryMovementToday_()) {
    throw new Error('La fecha de inicio todavía es futura. La ejecución se habilitará a partir de esa fecha.');
  }

  const context = _directoryMovementContext_();
  if (!_directoryText_(request.asignacion_origen_id)) {
    throw new Error('La solicitud se presentó desde el destino. Antes de ejecutarla, Administración debe identificar y validar la asignación de origen.');
  }
  const sourceAssignment = _directoryMovementFindAssignment_(request.asignacion_origen_id);
  if (!_directoryIsActive_(sourceAssignment)) {
    throw new Error('La asignación de origen ya no está activa. No se ejecutó el movimiento.');
  }
  if (_directoryKey_(sourceAssignment.persona_id) !== _directoryKey_(request.persona_id)) {
    throw new Error('La asignación de origen no pertenece a la persona indicada en la solicitud.');
  }
  const sourceLocation = _directoryResolveAssignmentLocation_(sourceAssignment, context, true);
  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(request.persona_id, sourceAssignment.asignacion_id, sourceLocation),
    'La asignación de origen está fuera de tus ámbitos de acceso.'
  );

  const targetLocation = _directoryResolveAssignmentLocation_({
    estructura_local_id: request.estructura_local_destino_id,
    local_id: request.local_destino_id
  }, context, true);
  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(request.persona_id, '', targetLocation),
    'El destino está fuera de tus ámbitos de acceso.'
  );

  const targetCargo = (context.cargos || []).find(item =>
    _directoryKey_(item.id) === _directoryKey_(request.cargo_destino_id) && _directoryIsActive_(item)
  );
  if (!targetCargo) throw new Error('El cargo de destino ya no existe o está inactivo.');
  if (_directoryText_(request.condicion_cargo_destino)) {
    _directoryMovementFindCondition_(request.condicion_cargo_destino);
  }

  const person = _directoryFindPersonById_(request.persona_id);
  if (!person) throw new Error('No se encontró la persona vinculada a la solicitud.');

  const isReturn = /^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(request.motivo));
  const event = {
    accion: isReturn ? 'EJECUTAR_RETORNO_MOVIMIENTO_PERSONAL' : 'EJECUTAR_MOVIMIENTO_PERSONAL',
    modulo: 'INFORMACION_PERSONAL',
    tipo_entidad: 'MOVIMIENTO_PERSONAL',
    registro_id: id,
    registro_nombre: [person.nombres, person.apellidos].filter(Boolean).join(' '),
    detalle: isReturn
      ? 'Ejecución del retorno: se desactiva la asignación temporal y se reactiva la asignación original.'
      : 'Ejecución del movimiento: se desactiva la asignación de origen y se crea la asignación de destino.',
    datos_antes: request
  };

  return _accessRunAudited_(authorization.auth, event, function () {
    let createdAssignmentId = '';
    let sourceDeactivated = false;
    let originalReactivated = false;
    let returnOriginalAssignment = null;
    try {
      if (isReturn) {
        const requests = _directoryMovementRows_();
        const linked = requests.filter(item =>
          _directoryText_(item.estado).toUpperCase() === 'EJECUTADA' &&
          _directoryText_(item.tipo_movimiento_id).toUpperCase() === _directoryText_(request.tipo_movimiento_id).toUpperCase() &&
          _directoryKey_(item.asignacion_destino_id) === _directoryKey_(sourceAssignment.asignacion_id) &&
          !/^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(item.motivo))
        );
        if (linked.length !== 1) {
          throw new Error('No se pudo identificar de forma única el movimiento temporal que originó este retorno.');
        }
        const previousMovement = linked[0];
        const returnReference = _directoryText_(request.motivo).match(/^RETORNO DE MOVIMIENTO:\s*([A-Z0-9_-]+)/i);
        if (!returnReference || _directoryKey_(returnReference[1]) !== _directoryKey_(previousMovement.solicitud_id)) {
          throw new Error('La solicitud de retorno no coincide con el movimiento original vinculado.');
        }
        returnOriginalAssignment = _directoryMovementFindAssignment_(previousMovement.asignacion_origen_id);
        if (_directoryIsActive_(returnOriginalAssignment)) {
          throw new Error('La asignación original ya está activa; no se debe duplicar ni reactivar otra vez.');
        }
        if (_directoryKey_(returnOriginalAssignment.persona_id) !== _directoryKey_(request.persona_id)) {
          throw new Error('La asignación original no corresponde a la persona de la solicitud.');
        }
        const originalLocation = _directoryResolveAssignmentLocation_(returnOriginalAssignment, context, true);
        _directoryMovementAssertScope_(
          authorization,
          _directoryMovementScopeRecord_(request.persona_id, returnOriginalAssignment.asignacion_id, originalLocation),
          'La asignación original está fuera de tus ámbitos de acceso.'
        );
        if (
          _directoryKey_(request.estructura_local_destino_id) !== _directoryKey_(returnOriginalAssignment.estructura_local_id) ||
          _directoryKey_(request.local_destino_id) !== _directoryKey_(originalLocation.local && originalLocation.local.id) ||
          _directoryKey_(request.cargo_destino_id) !== _directoryKey_(returnOriginalAssignment.cargo_id) ||
          _directoryKey_(request.condicion_cargo_destino) !== _directoryKey_(returnOriginalAssignment.condicion_cargo) ||
          _directoryText_(request.anexo_destino) !== _directoryText_(returnOriginalAssignment.anexo)
        ) {
          throw new Error('El destino del retorno ya no coincide con la asignación original. Revisa la solicitud.');
        }

        setDirectoryAssignmentActive(sourceAssignment.asignacion_id, false);
        sourceDeactivated = true;
        setDirectoryAssignmentActive(returnOriginalAssignment.asignacion_id, true);
        originalReactivated = true;
        const completedReturn = Object.assign({}, request, {
          estado: 'EJECUTADA',
          asignacion_destino_id: _directoryKey_(returnOriginalAssignment.asignacion_id)
        });
        SUNARPCore.updateRecord(
          _directoryMovementAssertSheet_(),
          'solicitud_id',
          id,
          {
            estado: 'EJECUTADA',
            asignacion_destino_id: _directoryKey_(returnOriginalAssignment.asignacion_id)
          },
          { schema: DIRECTORY_MOVEMENT_SCHEMA }
        );
        return { value: { success: true, solicitud: completedReturn, retorno: true }, auditAfter: completedReturn };
      }

      const assignmentResult = saveDirectoryAssignment({
        persona_id: request.persona_id,
        cargo_id: request.cargo_destino_id,
        condicion_cargo: request.condicion_cargo_destino,
        anexo: request.anexo_destino,
        estructura_local_id: request.estructura_local_destino_id,
        local_id: request.local_destino_id,
        observaciones: 'Movimiento ' + id,
        active: true
      });
      const targetAssignment = assignmentResult && assignmentResult.assignment
        ? assignmentResult.assignment
        : assignmentResult;
      createdAssignmentId = _directoryKey_(targetAssignment && targetAssignment.asignacion_id);
      if (!createdAssignmentId) throw new Error('No se pudo obtener el identificador de la asignación de destino.');

      setDirectoryAssignmentActive(sourceAssignment.asignacion_id, false);
      sourceDeactivated = true;

      const completed = Object.assign({}, request, {
        estado: 'EJECUTADA',
        asignacion_destino_id: createdAssignmentId
      });
      SUNARPCore.updateRecord(
        _directoryMovementAssertSheet_(),
        'solicitud_id',
        id,
        {
          estado: 'EJECUTADA',
          asignacion_destino_id: createdAssignmentId
        },
        { schema: DIRECTORY_MOVEMENT_SCHEMA }
      );
      return { value: { success: true, solicitud: completed, asignacion: targetAssignment }, auditAfter: completed };
    } catch (error) {
      const rollbackErrors = [];
      if (originalReactivated && returnOriginalAssignment) {
        try {
          setDirectoryAssignmentActive(returnOriginalAssignment.asignacion_id, false);
        } catch (rollbackError) { rollbackErrors.push(rollbackError.message); }
      }
      if (sourceDeactivated) {
        try {
          setDirectoryAssignmentActive(sourceAssignment.asignacion_id, true);
        } catch (rollbackError) { rollbackErrors.push(rollbackError.message); }
      }
      if (createdAssignmentId) {
        try {
          setDirectoryAssignmentActive(createdAssignmentId, false);
        } catch (rollbackError) { rollbackErrors.push(rollbackError.message); }
      }
      if (rollbackErrors.length) {
        throw new Error(error.message + ' La reversión requiere revisión administrativa: ' + rollbackErrors.join(' | '));
      }
      throw error;
    }
  });

}

function initializeDirectoryPersonnelMovementsPermission() {
  const auth = _accessRequirePermission_('PERMISOS_ADMINISTRAR');
  const code = DIRECTORY_MOVEMENTS_CONFIG.permission;
  const summary = {
    moduleId: DIRECTORY_MOVEMENTS_CONFIG.moduleId,
    permissionId: '',
    permissionCreated: false,
    roleRelationCreated: false
  };

  return _accessRunAudited_(auth, {
    accion: 'INICIALIZAR_PERMISO_MOVIMIENTOS_PERSONAL',
    modulo: 'INFORMACION_PERSONAL',
    tipo_entidad: 'PERMISO',
    registro_id: code,
    registro_nombre: code,
    detalle: 'Provisionamiento explícito del permiso de administración de movimientos de personal.'
  }, function () {
    const sheets = ACCESS_MANAGEMENT_CONFIG.sheets;
    const modules = _accessFindSecurityRecords_(
      sheets.modules,
      'modulo_id',
      [DIRECTORY_MOVEMENTS_CONFIG.moduleId],
      ACCESS_MANAGEMENT_FIELDS.modules
    ).filter(item => _accessIsActive_(item.active));
    if (modules.length !== 1) {
      throw new Error('MOD_INFO_PERSONAL debe existir de forma única y estar activo.');
    }

    const operations = _accessFindSecurityRecords_(
      sheets.operations,
      'operacion_id',
      ['ADMINISTRAR'],
      ACCESS_MANAGEMENT_FIELDS.operations
    );
    if (operations.length !== 1) {
      throw new Error('La operación ADMINISTRAR debe existir de forma única en Global parameters.operaciones.');
    }

    const roles = _accessFindSecurityRecords_(
      sheets.roles,
      'rol_id',
      ['ROL_ADMIN'],
      ACCESS_MANAGEMENT_FIELDS.roles
    ).filter(item => _accessIsActive_(item.active));
    if (roles.length !== 1) throw new Error('ROL_ADMIN debe existir de forma única y estar activo.');

    const matches = _accessFindSecurityRecords_(
      sheets.permissions,
      'codigo',
      [code],
      ACCESS_MANAGEMENT_FIELDS.permissions
    );
    if (matches.length > 1) throw new Error('El permiso ' + code + ' está duplicado.');

    let permission = matches[0] || null;
    if (permission) {
      if (
        _directoryKey_(permission.modulo_id) !== DIRECTORY_MOVEMENTS_CONFIG.moduleId ||
        _directoryText_(permission.operacion_id).toUpperCase() !== 'ADMINISTRAR' ||
        !_directoryIsActive_(permission)
      ) {
        throw new Error('El permiso existente tiene una configuración incompatible o está inactivo.');
      }
    } else {
      permission = {
        permiso_id: _accessGenerateUniqueIdentifierFromSource_(
          sheets.permissions,
          'PERM_',
          code,
          'permiso_id',
          ACCESS_MANAGEMENT_FIELDS.permissions,
          50
        ),
        codigo: code,
        modulo_id: DIRECTORY_MOVEMENTS_CONFIG.moduleId,
        operacion_id: 'ADMINISTRAR',
        descripcion: 'Administrar solicitudes y ejecución de movimientos de personal.',
        active: true
      };
      SUNARPCore.insertRecord(_accessSecuritySource_(sheets.permissions), permission, {
        idField: 'permiso_id',
        uniqueFields: ['codigo']
      });
      summary.permissionCreated = true;
    }
    summary.permissionId = _directoryKey_(permission.permiso_id);

    const relationSource = _accessSecuritySource_(sheets.rolePermissions);
    const relationResult = SUNARPCore.findRecordsByFields(
      relationSource,
      { rol_id: 'ROL_ADMIN' },
      {
        searchField: 'rol_id',
        requiredHeaders: ACCESS_MANAGEMENT_FIELDS.rolePermissions,
        projectionFields: ACCESS_MANAGEMENT_FIELDS.rolePermissions
      }
    );
    const relations = (relationResult.records || []).filter(item =>
      _directoryKey_(item.rol_id) === 'ROL_ADMIN' &&
      _directoryKey_(item.permiso_id) === summary.permissionId
    );
    if (relations.length > 1) throw new Error('RolPermiso contiene relaciones duplicadas para el nuevo permiso.');
    if (relations.length && !_directoryIsActive_(relations[0])) {
      throw new Error('La relación ROL_ADMIN con el permiso existe inactiva; no se reactivó automáticamente.');
    }
    if (!relations.length) {
      SUNARPCore.insertRecord(
        relationSource,
        { rol_id: 'ROL_ADMIN', permiso_id: summary.permissionId, active: true },
        { uniqueFields: ['rol_id', 'permiso_id'] }
      );
      summary.roleRelationCreated = true;
    }

    return {
      value: Object.assign({
        success: true,
        message: 'Permiso provisionado para ROL_ADMIN. Asigna los ámbitos de Información de personal según la responsabilidad administrativa.'
      }, summary),
      auditAfter: summary
    };
  });
}

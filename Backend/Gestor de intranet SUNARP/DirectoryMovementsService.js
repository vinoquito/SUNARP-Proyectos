/**
 * Movimientos administrativos de personal.
 *
 * La solicitud referencia una asignación concreta; nunca impone una regla
 * global de una asignación activa por persona.
 * La persistencia se realiza mediante SUNARP Core y la auditoría central.
 */

const DIRECTORY_MOVEMENTS_CONFIG = Object.freeze({
  sourceKey: 'APP_DATA',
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
  asignacion_origen_id: { label: 'Asignación de origen', required: true, type: 'string', maxLength: 30 },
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

function _directoryMovementAuthorization_() {
  return _directoryAuthorizationContext_(DIRECTORY_MOVEMENTS_CONFIG.permission);
}

/** Serializa cambios de solicitudes y ejecución para evitar movimientos duplicados. */
function _directoryMovementWithLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Otro administrador está procesando un movimiento. Vuelve a intentarlo.');
  }
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function _directoryMovementContext_() {
  return _directoryLoadContext_({
    includePersonalData: false,
    includePeople: true,
    includeAssignments: true,
    includeDocumentTypes: false,
    validateSnapshot: false
  });
}

function _directoryMovementRows_() {
  const source = _directoryMovementAssertSheet_();
  const result = SUNARPCore.listRecordsFromSourcesCached([{
    key: 'requests',
    source: source,
    requiredHeaders: DIRECTORY_MOVEMENT_HEADERS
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
  if (value === null || value === undefined || _directoryText_(value) === '') {
    if (optional) return '';
    throw new Error(label + ' es obligatoria.');
  }

  if (value instanceof Date) {
    if (isNaN(value.getTime())) throw new Error(label + ' no es una fecha válida.');
    return _directoryNormalizeDateInput_(value, label);
  }

  const normalized = _directoryText_(value).slice(0, 10);
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error(label + ' debe tener el formato AAAA-MM-DD.');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(label + ' no es una fecha válida.');
  }
  return normalized;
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

  const typeId = _directoryText_(payload.tipo_movimiento_id).toUpperCase();
  if (!DIRECTORY_MOVEMENT_TYPES.includes(typeId)) {
    throw new Error('Selecciona un tipo de movimiento válido: Destaque, Rotación o Concurso.');
  }

  const source = _directoryMovementFindAssignment_(payload.asignacion_origen_id);
  if (!_directoryIsActive_(source)) {
    throw new Error('La asignación de origen ya no está activa. Actualiza la información antes de continuar.');
  }

  const personaId = _directoryKey_(source.persona_id);
  const requestedPersonaId = _directoryText_(payload.persona_id);
  if (requestedPersonaId && requestedPersonaId !== personaId) {
    throw new Error('La asignación de origen no pertenece a la persona seleccionada.');
  }

  const person = _directoryFindPersonById_(personaId);
  if (!person) throw new Error('La asignación de origen no tiene una persona válida.');
  const sourceLocation = _directoryResolveAssignmentLocation_(source, context, true);
  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(personaId, source.asignacion_id, sourceLocation),
    'La asignación de origen está fuera de tus ámbitos de acceso.'
  );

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

  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(personaId, '', targetLocation),
    'El destino está fuera de tus ámbitos de acceso.'
  );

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
    asignacion_origen_id: _directoryKey_(source.asignacion_id),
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

  return { record: record, person: person, source: source, sourceLocation: sourceLocation, targetLocation: targetLocation };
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
    canManageMovements: SUNARPCore.authorizationHasPermission(
      auth,
      DIRECTORY_MOVEMENTS_CONFIG.permission,
      DIRECTORY_MOVEMENTS_CONFIG.moduleId
    ) === true
  };
}

function getDirectoryPersonnelMovementsData() {
  const authorization = _directoryMovementAuthorization_();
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
  const conditions = (conditionResult.conditions || []).filter(_directoryIsActive_);

  const activeAssignments = [];
  (context.asignaciones || []).forEach(assignment => {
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
      const relation = location.relation;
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
          [person.nombres, person.apellidos].filter(Boolean).join(' '),
          _directoryText_(cargo && cargo.name),
          relation ? relation.estructura_path : 'Asignación directa a local',
          [location.local && location.local.name, relation && relation.referencia].filter(Boolean).join(' - ')
        ].filter(Boolean).join(' · ')
      });
    } catch (error) {
      console.warn('[DirectoryMovements] Se omitió una asignación sin adscripción válida:', assignment.asignacion_id, error.message);
    }
  });

  const destinations = [];
  _directoryBuildRelations_(context, true).forEach(relation => {
    const record = _directoryMovementScopeRecord_('', '', {
      estructura_id: relation.estructura_id,
      sede_id: relation.sede_id,
      local: { id: relation.local_id }
    });
    if (!_directoryMovementIsInScope_(authorization, record)) return;
    destinations.push({
      value: 'REL:' + _directoryKey_(relation.id),
      estructura_local_destino_id: _directoryKey_(relation.id),
      local_destino_id: _directoryKey_(relation.local_id),
      label: [
        relation.estructura_path || relation.estructura_name,
        [relation.local_name, relation.referencia].filter(Boolean).join(' - '),
        relation.sede_name
      ].filter(Boolean).join(' · ')
    });
  });

  (context.locales || []).filter(_directoryIsActive_).forEach(local => {
    try {
      const location = _directoryResolveAssignmentLocation_({ estructura_local_id: '', local_id: local.id }, context, true);
      const record = _directoryMovementScopeRecord_('', '', location);
      if (!_directoryMovementIsInScope_(authorization, record)) return;
      destinations.push({
        value: 'LOCAL:' + _directoryKey_(local.id),
        estructura_local_destino_id: '',
        local_destino_id: _directoryKey_(local.id),
        label: 'Asignación directa a local · ' + _directoryText_(local.name) +
          (location.sede_id ? ' · ' + _directoryKey_(location.sede_id) : '')
      });
    } catch (error) {
      // Un local sin sede o inactivo no es un destino elegible.
    }
  });

  destinations.sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' }));
  activeAssignments.sort((a, b) => a.display.localeCompare(b.display, 'es', { sensitivity: 'base' }));

  const pendingReturnSources = new Set(requests.filter(item =>
    /^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(item.motivo)) &&
    ['PENDIENTE', 'OBSERVADA'].includes(_directoryText_(item.estado).toUpperCase())
  ).map(item => _directoryKey_(item.asignacion_origen_id)));

  const visibleRequests = [];
  requests.forEach(request => {
    const sourceAssignment = assignmentMap.get(_directoryKey_(request.asignacion_origen_id));
    const person = peopleMap.get(_directoryKey_(request.persona_id));
    if (!sourceAssignment || !person) return;
    try {
      const sourceLocation = _directoryResolveAssignmentLocation_(sourceAssignment, context, false);
      if (!_directoryMovementIsInScope_(authorization, _directoryMovementScopeRecord_(
        request.persona_id, request.asignacion_origen_id, sourceLocation
      ))) return;
      const destinationLocation = _directoryResolveAssignmentLocation_({
        estructura_local_id: request.estructura_local_destino_id,
        local_id: request.local_destino_id
      }, context, false);
      if (!_directoryMovementIsInScope_(authorization, _directoryMovementScopeRecord_(
        request.persona_id, '', destinationLocation
      ))) return;
      const sourceRelation = sourceLocation.relation;
      const destinationRelation = destinationLocation.relation;
      const destinationCargo = cargoMap.get(_directoryKey_(request.cargo_destino_id));
      const isReturn = /^RETORNO DE MOVIMIENTO:/i.test(_directoryText_(request.motivo));
      const isReturnable = !isReturn &&
        ['DESTAQUE', 'ROTACION'].includes(_directoryText_(request.tipo_movimiento_id).toUpperCase()) &&
        _directoryText_(request.estado).toUpperCase() === 'EJECUTADA' &&
        _directoryKey_(sourceAssignment.asignacion_id) &&
        assignmentMap.get(_directoryKey_(request.asignacion_destino_id)) &&
        _directoryIsActive_(assignmentMap.get(_directoryKey_(request.asignacion_destino_id))) &&
        !_directoryIsActive_(sourceAssignment) &&
        !pendingReturnSources.has(_directoryKey_(request.asignacion_destino_id));
      visibleRequests.push(Object.assign({}, request, {
        fecha_inicio: _directoryMovementNormalizeDate_(request.fecha_inicio, 'La fecha de inicio', false),
        fecha_fin_prevista: _directoryMovementNormalizeDate_(request.fecha_fin_prevista, 'La fecha de fin prevista', true),
        persona_nombre: [person.nombres, person.apellidos].filter(Boolean).join(' '),
        tipo_movimiento_display: _directoryText_(request.tipo_movimiento_id) + (isReturn ? ' · Retorno' : ''),
        origen_display: [
          sourceRelation ? sourceRelation.estructura_path : 'Asignación directa a local',
          sourceLocation.local && sourceLocation.local.name
        ].filter(Boolean).join(' · '),
        destino_display: [
          destinationRelation ? destinationRelation.estructura_path : 'Asignación directa a local',
          destinationLocation.local && destinationLocation.local.name
        ].filter(Boolean).join(' · '),
        cargo_destino_display: _directoryText_(destinationCargo && destinationCargo.name),
        canReturn: isReturnable
      }));
    } catch (error) {
      console.warn('[DirectoryMovements] Se omitió una solicitud fuera de contexto válido:', request.solicitud_id, error.message);
    }
  });

  visibleRequests.sort((a, b) =>
    _directoryText_(b.solicitud_id).localeCompare(_directoryText_(a.solicitud_id), 'es', { numeric: true })
  );

  return {
    requests: visibleRequests,
    assignments: activeAssignments,
    destinations: destinations,
    cargos: (context.cargos || []).filter(_directoryIsActive_).map(item => ({
      id: _directoryKey_(item.id), name: _directoryText_(item.name)
    })),
    conditions: conditions.map(item => ({
      id: _directoryKey_(item.id), name: _directoryText_(item.name)
    })),
    types: DIRECTORY_MOVEMENT_TYPES.slice()
  };
}

function createDirectoryPersonnelMovement(payload) {
  return _directoryMovementWithLock_(function () {
  const authorization = _directoryMovementAuthorization_();
  const context = _directoryMovementContext_();
  const requests = _directoryMovementRows_();
  const normalized = _directoryMovementNormalizePayload_(payload, context, authorization);
  _directoryMovementAssertNoPending_(
    normalized.record.asignacion_origen_id,
    requests,
    ''
  );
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
      detalle: 'Registro de una solicitud de movimiento de personal.',
      datos_antes: null
    }
  );

  });
}

function updateDirectoryPersonnelMovement(payload) {
  return _directoryMovementWithLock_(function () {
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
  const context = _directoryMovementContext_();
  const requests = _directoryMovementRows_();
  const mergedPayload = Object.assign({}, existing, payload, {
    persona_id: existing.persona_id,
    asignacion_origen_id: existing.asignacion_origen_id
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
  _directoryMovementAssertNoPending_(
    normalized.record.asignacion_origen_id,
    requests,
    solicitudId
  );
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
    detalle: 'Actualización de una solicitud observada o pendiente.',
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

  });
}

function setDirectoryPersonnelMovementStatus(solicitudId, nextState, observations) {
  return _directoryMovementWithLock_(function () {
  const authorization = _directoryMovementAuthorization_();
  const id = _directoryText_(solicitudId);
  const targetState = _directoryText_(nextState).toUpperCase();
  if (!['PENDIENTE', 'OBSERVADA', 'RECHAZADA', 'CANCELADA'].includes(targetState)) {
    throw new Error('El estado solicitado no está permitido.');
  }
  const existing = _directoryMovementFindRequest_(id);
  const currentState = _directoryText_(existing.estado).toUpperCase();
  const validTransition =
    (currentState === 'PENDIENTE' && ['OBSERVADA', 'RECHAZADA', 'CANCELADA'].includes(targetState)) ||
    (currentState === 'OBSERVADA' && ['PENDIENTE', 'RECHAZADA', 'CANCELADA'].includes(targetState));
  if (!validTransition) throw new Error('La solicitud ya no admite ese cambio de estado.');

  const context = _directoryMovementContext_();
  const sourceAssignment = _directoryMovementFindAssignment_(existing.asignacion_origen_id);
  const sourceLocation = _directoryResolveAssignmentLocation_(sourceAssignment, context, false);
  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(existing.persona_id, existing.asignacion_origen_id, sourceLocation),
    'La asignación de origen está fuera de tus ámbitos de acceso.'
  );
  const destinationLocation = _directoryResolveAssignmentLocation_({
    estructura_local_id: existing.estructura_local_destino_id,
    local_id: existing.local_destino_id
  }, context, false);
  _directoryMovementAssertScope_(
    authorization,
    _directoryMovementScopeRecord_(existing.persona_id, '', destinationLocation),
    'El destino está fuera de tus ámbitos de acceso.'
  );

  const note = observations === undefined
    ? _directoryText_(existing.observaciones)
    : _directoryText_(observations);
  if (note.length > 1000) throw new Error('Las observaciones no deben exceder 1000 caracteres.');

  return _accessRunAudited_(authorization.auth, {
    accion: 'CAMBIAR_ESTADO_SOLICITUD_MOVIMIENTO_PERSONAL',
    modulo: 'INFORMACION_PERSONAL',
    tipo_entidad: 'MOVIMIENTO_PERSONAL',
    registro_id: id,
    registro_nombre: id,
    detalle: 'Cambio de estado de una solicitud de movimiento.',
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

  });
}

function createDirectoryPersonnelMovementReturn(solicitudId, payload) {
  return _directoryMovementWithLock_(function () {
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

  });
}

function executeDirectoryPersonnelMovement(solicitudId) {
  return _directoryMovementWithLock_(function () {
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

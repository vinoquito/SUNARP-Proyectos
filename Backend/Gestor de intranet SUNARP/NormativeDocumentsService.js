/**
 * Gestor — Documentos normativos SUNARP.
 *
 * La fuente operativa y sus catálogos replicados se resuelven en AppConfig.
 * Core proporciona lecturas, CRUD, jerarquía e inspección de ámbitos.
 * La autorización de cada operación se vuelve a comprobar en servidor.
 */

const NORMATIVE_DOCUMENTS_CONFIG = Object.freeze({
  sourceKey: 'NORMATIVE_DOCUMENTS',
  dataSheet: 'data documentos normativos',
  moduleCode: 'DOCUMENTOS_NORMATIVOS',
  page: 'documentos-normativos-sunarp',
  entityType: 'DOCUMENTO_NORMATIVO',
  cacheTtlSeconds: 180,
  referenceSheets: Object.freeze({
    types: 'tipo_documento_normativo',
    sites: 'sede',
    structures: 'estructura_org',
    structureTypes: 'tipos_estructura'
  }),
  requiredHeaders: Object.freeze([
    'page', 'id', 'text', 'group', 'subgroup', 'sede', 'sede_id',
    'estructura_nivel_1', 'estructura_nivel_2',
    'estructura_nivel_3', 'estructura_nivel_4', 'estructura_org_id',
    'Tipo de documento normativo', 'tipo_documento_normativo_id',
    'código', 'versión', 'aprobado por', 'fecha de aprobación',
    'observaciones', 'description', 'icon', 'block', 'mode', 'type',
    'image_name', 'image_id', 'url_destination', 'target', 'order',
    'active'
  ]),
  structureLevelFields: Object.freeze([
    'estructura_nivel_1',
    'estructura_nivel_2',
    'estructura_nivel_3',
    'estructura_nivel_4'
  ])
});

function _normativeText_(value) {
  return String(value === null || value === undefined ? '' : value).trim();
}

function _normativeUpper_(value) {
  return _normativeText_(value).toUpperCase();
}

function _normativeSource_(sheetName) {
  return getIntranetDataSource(
    NORMATIVE_DOCUMENTS_CONFIG.sourceKey,
    sheetName || NORMATIVE_DOCUMENTS_CONFIG.dataSheet,
    1
  );
}

function _normativeParseActive_(value, label) {
  if (value === true || _normativeUpper_(value) === 'TRUE') return true;
  if (value === false || _normativeUpper_(value) === 'FALSE') return false;
  throw new Error((label || 'El estado') + ' debe contener TRUE o FALSE.');
}

function _normativeParseMigrationActive_(value, label) {
  if (value === true || _normativeUpper_(value) === 'TRUE') return true;
  if (value === false || _normativeUpper_(value) === 'FALSE') return false;
  const legacy = _normativeUpper_(value);
  if (legacy === 'ACTIVO' || legacy === 'ACTIVA') return true;
  if (legacy === 'INACTIVO' || legacy === 'INACTIVA') return false;
  throw new Error(
    (label || 'El estado heredado') +
    ' tiene un valor no reconocido: "' + _normativeText_(value) +
    '". Solo se migran Activo/Inactivo o TRUE/FALSE.'
  );
}

function _normativeRequirePermission_(permissionCode) {
  const auth = _accessRequirePermission_(
    permissionCode,
    NORMATIVE_DOCUMENTS_CONFIG.moduleCode
  );
  const moduleId = _accessResolveModuleId_(
    auth,
    NORMATIVE_DOCUMENTS_CONFIG.moduleCode
  );
  return { auth, moduleId, permissionCode };
}

function _normativeRequireGlobalAdministrator_() {
  const auth = _accessRequirePermission_('USUARIOS_ADMINISTRAR');
  if (!_accessIsGlobalAdministrator_(auth)) {
    throw new Error('Esta migración requiere ROL_ADMIN y ámbito TOTAL exclusivo en ACCESOS.');
  }
  return auth;
}

function _normativeLoadContext_(includeDocuments) {
  const requests = [];
  if (includeDocuments !== false) {
    requests.push({
      key: 'documents',
      source: _normativeSource_(),
      requiredHeaders: NORMATIVE_DOCUMENTS_CONFIG.requiredHeaders
    });
  }
  requests.push(
    {
      key: 'types',
      source: _normativeSource_(NORMATIVE_DOCUMENTS_CONFIG.referenceSheets.types),
      requiredHeaders: ['id', 'name']
    },
    {
      key: 'sites',
      source: _normativeSource_(NORMATIVE_DOCUMENTS_CONFIG.referenceSheets.sites),
      requiredHeaders: ['id', 'name']
    },
    {
      key: 'structures',
      source: _normativeSource_(NORMATIVE_DOCUMENTS_CONFIG.referenceSheets.structures),
      requiredHeaders: ['id', 'name', 'parent_id', 'sede_id', 'tipo_estructura_id']
    },
    {
      key: 'structureTypes',
      source: _normativeSource_(NORMATIVE_DOCUMENTS_CONFIG.referenceSheets.structureTypes),
      requiredHeaders: ['id', 'name']
    }
  );

  const result = SUNARPCore.listRecordsFromSourcesCached(
    requests,
    NORMATIVE_DOCUMENTS_CONFIG.cacheTtlSeconds
  );
  if (!Array.isArray(result.types) ||
      !Array.isArray(result.sites) ||
      !Array.isArray(result.structures) ||
      !Array.isArray(result.structureTypes)) {
    throw new Error('No se pudieron cargar los catálogos auxiliares del libro Documentos normativos.');
  }
  if (includeDocuments !== false && !Array.isArray(result.documents)) {
    throw new Error('SUNARP Core no devolvió la pestaña operativa de Documentos normativos.');
  }
  return result;
}


function _normativeDecorateHierarchyTypeNames_(hierarchy, structureRecords, structureTypesById) {
  const recordsById = new Map((structureRecords || []).map(record => [
    _normativeText_(record && record.id), record
  ]).filter(entry => entry[0]));
  (hierarchy && hierarchy.nodes || []).forEach(node => {
    const source = recordsById.get(_normativeText_(node.id));
    const typeId = _normativeText_(source && source.tipo_estructura_id);
    const type = structureTypesById && structureTypesById.get(typeId);
    node.tipo_estructura_id = typeId;
    node.tipo_estructura_name = type ? type.name : '';
  });
  return hierarchy;
}

function _normativeCreateCatalogIndexes_(context) {
  const typeById = new Map();
  const typeNames = new Map();
  (context.types || []).forEach(item => {
    if (Object.prototype.hasOwnProperty.call(item, 'active') &&
        !_normativeParseCatalogActive_(item.active)) return;
    const id = Number(item.id);
    const name = _normativeText_(item.name);
    if (!Number.isSafeInteger(id) || id <= 0 || !name) {
      throw new Error('tipo_documento_normativo requiere id numérico positivo y name no vacío. Ejecuta primero assignNormativeDocumentTypeIds().');
    }
    const key = String(id);
    if (typeById.has(key)) throw new Error('tipo_documento_normativo contiene un id duplicado: ' + key + '.');
    if (typeNames.has(name)) throw new Error('tipo_documento_normativo contiene un name duplicado: ' + name + '.');
    const normalized = { id, name };
    typeById.set(key, normalized);
    typeNames.set(name, normalized);
  });

  const siteById = new Map();
  const siteNames = new Map();
  (context.sites || []).forEach(item => {
    const id = _normativeText_(item.id);
    const name = _normativeText_(item.name);
    if (!id || !name) throw new Error('La réplica sede contiene un registro sin id o name.');
    if (siteById.has(id)) throw new Error('La réplica sede contiene un id duplicado: ' + id + '.');
    if (siteNames.has(name)) {
      siteNames.set(name, null);
    } else {
      siteNames.set(name, { id, name });
    }
    siteById.set(id, { id, name });
  });

  const structureTypesById = new Map();
  (context.structureTypes || []).forEach(item => {
    if (Object.prototype.hasOwnProperty.call(item, 'active') &&
        !_normativeParseCatalogActive_(item.active)) return;
    const id = _normativeText_(item.id);
    const name = _normativeText_(item.name);
    if (!id || !name) throw new Error('tipos_estructura requiere id y name no vacíos.');
    if (structureTypesById.has(id)) throw new Error('tipos_estructura contiene un id duplicado: ' + id + '.');
    structureTypesById.set(id, { id, name });
  });

  const hierarchy = _normativeDecorateHierarchyTypeNames_(
    SUNARPCore.buildOrganizationHierarchy(
      context.structures || [],
      { sites: context.sites || [] }
    ),
    context.structures || [],
    structureTypesById
  );
  const structureById = new Map(hierarchy.nodes.map(node => [node.id, node]));

  return {
    typeById, typeNames, siteById, siteNames,
    structureTypesById, hierarchy, structureById
  };
}

function _normativeParseCatalogActive_(value) {
  return value === true || _normativeUpper_(value) === 'TRUE';
}

function _normativeScopeType_(scope) {
  const typeId = _normativeUpper_(scope && (
    scope.tipo_ambito_id || scope.tipo_ambito
  ));
  const entity = _normativeUpper_(scope && (
    scope.entidad_referencia ||
    scope._tipo_ambito_entidad ||
    scope.tipo_ambito_entidad
  ));
  const essentialEntities = {
    TOTAL: 'NINGUNA',
    SEDE: 'SEDE',
    ESTRUCTURA_ORG: 'ESTRUCTURA_ORG',
    LOCAL: 'LOCAL'
  };
  if (Object.prototype.hasOwnProperty.call(essentialEntities, typeId)) {
    return entity
      ? (entity === essentialEntities[typeId]
        ? (entity === 'NINGUNA' ? 'TOTAL' : entity)
        : '')
      : typeId;
  }
  return ['SEDE', 'ESTRUCTURA_ORG', 'LOCAL'].includes(entity)
    ? entity
    : '';
}

function _normativeGetScopes_(authorization) {
  const access = (authorization.auth.moduleAccess || []).find(item =>
    _normativeText_(item.modulo_id) === authorization.moduleId
  );
  return (access && Array.isArray(access.scopes) ? access.scopes : []).map(scope => ({
    type: _normativeScopeType_(scope),
    referenceId: _normativeText_(scope.referencia_id),
    includeDescendants: scope.incluir_descendientes === true ||
      ['TRUE', 'SI', 'SÍ', 'YES', '1'].includes(
        _normativeUpper_(scope.incluir_descendientes)
      )
  }));
}

function _normativeRecordInScope_(authorization, record, structures) {
  return SUNARPCore.authorizationIsRecordInScope(
    authorization.auth,
    authorization.moduleId,
    record || {},
    structures || [],
    {
      recordOrganizationStructureId: 'estructura_org_id',
      recordSiteId: 'sede_id'
    },
    []
  ) === true;
}

function _normativeDenyScope_(authorization, record, detail) {
  _accessWriteAudit_(authorization.auth, {
    accion: 'AUTORIZACION_DENEGADA',
    modulo: NORMATIVE_DOCUMENTS_CONFIG.moduleCode,
    tipo_entidad: NORMATIVE_DOCUMENTS_CONFIG.entityType,
    registro_id: _normativeText_(record && record.id),
    registro_nombre: _normativeText_(record && record.text),
    resultado: 'DENEGADO',
    detalle: detail || 'El documento no pertenece a los ámbitos autorizados.'
  });
  throw new Error('No tienes ámbito de acceso para operar sobre este documento normativo.');
}

/**
 * Determina qué ámbitos orgánicos deben actuar como raíces de presentación
 * al entregar a Core únicamente nodos autorizados.
 *
 * Solo se recorta parent_id cuando el padre directo quedó fuera del conjunto
 * autorizado. Si el padre está autorizado, se conserva la relación original,
 * aunque el hijo también tenga un ámbito explícito. Así los ámbitos anidados
 * no aplanan ramas que ya forman parte de otra rama visible.
 */
function _normativeGetHierarchyPresentationRootIds_(scopes, allowedStructureRows) {
  const structuresById = new Map((allowedStructureRows || []).map(node => [
    _normativeText_(node && node.id), node
  ]).filter(entry => entry[0]));
  const rootIds = [];
  const seen = new Set();

  (Array.isArray(scopes) ? scopes : []).forEach(scope => {
    if (!scope || scope.type !== 'ESTRUCTURA_ORG') return;
    const id = _normativeText_(scope.referenceId);
    if (!id || seen.has(id)) return;

    const structure = structuresById.get(id);
    if (!structure) return;

    const parentId = _normativeText_(structure.parent_id);
    if (parentId && !structuresById.has(parentId)) {
      rootIds.push(id);
      seen.add(id);
    }
  });

  return rootIds;
}

function _normativeBuildAuthorizedCatalogs_(authorization, context, indexes) {
  const scopes = _normativeGetScopes_(authorization);
  const activeSites = Array.from(indexes.siteById.values());
  const allowedStructures = indexes.hierarchy.nodes.filter(node =>
    _normativeRecordInScope_(authorization, {
      sede_id: node.sede_id,
      estructura_org_id: node.id
    }, context.structures)
  );
  const allowedNodeIds = new Set(allowedStructures.map(node => node.id));
  const allowedSiteIds = new Set();

  activeSites.forEach(site => {
    if (_normativeRecordInScope_(authorization, { sede_id: site.id }, context.structures) ||
        allowedStructures.some(node => node.sede_id === site.id)) {
      allowedSiteIds.add(site.id);
    }
  });

  const sites = activeSites.filter(site => allowedSiteIds.has(site.id));
  const rawStructureById = new Map((context.structures || []).map(node => [
    _normativeText_(node.id), node
  ]));
  const allowedStructureRows = allowedStructures
    .map(node => rawStructureById.get(node.id))
    .filter(Boolean);
  const hasBroadScope = scopes.some(scope =>
    scope.type === 'TOTAL' || scope.type === 'SEDE'
  );
  const hierarchyRootIds = hasBroadScope
    ? []
    : _normativeGetHierarchyPresentationRootIds_(scopes, allowedStructureRows);
  const hierarchy = _normativeDecorateHierarchyTypeNames_(
    SUNARPCore.buildOrganizationHierarchy(
      allowedStructureRows,
      {
        sites,
        rootIds: hierarchyRootIds
      }
    ),
    allowedStructureRows,
    indexes.structureTypesById
  );

  const notice = scopes.some(scope => scope.type === 'LOCAL')
    ? 'Los ámbitos LOCAL no se pueden comprobar para esta fuente porque el esquema de documentos no contiene local_id. Esos registros no se amplían a una sede o estructura y las operaciones se deniegan.'
    : (!scopes.length
      ? 'No tienes ámbitos activos asignados para Documentos normativos.'
      : '');

  return {
    scopes,
    sites,
    hierarchy,
    allowedNodeIds,
    scopeNotice: notice,
    hasTotalScope: scopes.length === 1 &&
      scopes[0].type === 'TOTAL' &&
      !scopes[0].referenceId
  };
}

function _normativeFindOrganizationNode_(indexes, structureId) {
  const id = _normativeText_(structureId);
  return id ? indexes.structureById.get(id) || null : null;
}

function _normativeNormalizeDate_(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone() || 'America/Lima',
      'yyyy-MM-dd'
    );
  }
  const text = _normativeText_(value);
  const isoTimestamp = text.match(/^(\d{4})-(\d{2})-(\d{2})T/);
  if (isoTimestamp) return isoTimestamp[1] + '-' + isoTimestamp[2] + '-' + isoTimestamp[3];
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return iso[1] + '-' + ('0' + iso[2]).slice(-2) + '-' + ('0' + iso[3]).slice(-2);
  const local = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (local) return local[3] + '-' + ('0' + local[2]).slice(-2) + '-' + ('0' + local[1]).slice(-2);
  return text;
}

function _normativeValidateHierarchyText_(record, node) {
  const fields = NORMATIVE_DOCUMENTS_CONFIG.structureLevelFields;
  const actual = fields.map(field => _normativeText_(record[field]));
  const expected = node ? node.pathParts : [];
  let gapFound = false;
  actual.forEach(value => {
    if (!value) gapFound = true;
    else if (gapFound) throw new Error('Los niveles de estructura orgánica contienen un nivel vacío intermedio.');
  });
  const compact = actual.filter(Boolean);
  if (compact.length !== expected.length ||
      compact.some((name, index) => name !== expected[index])) {
    throw new Error('Los nombres de estructura orgánica no coinciden con estructura_org_id y su ruta canónica.');
  }
}

function _normativeNormalizeStoredRecord_(record, indexes, authorizedCatalogs) {
  const id = _normativeText_(record.id);
  const title = _normativeText_(record.text);
  const siteId = _normativeText_(record.sede_id);
  const typeId = String(Number(record.tipo_documento_normativo_id));
  const site = indexes.siteById.get(siteId);
  const type = indexes.typeById.get(typeId);
  const structureId = _normativeText_(record.estructura_org_id);
  const structure = structureId ? _normativeFindOrganizationNode_(indexes, structureId) : null;
  const active = _normativeParseActive_(record.active, 'active del documento ' + id);

  if (!id || !title) throw new Error('El documento requiere id y text.');
  if (!site) throw new Error('El documento ' + id + ' referencia una sede inexistente: ' + siteId + '.');
  if (!type) throw new Error('El documento ' + id + ' referencia un tipo normativo inexistente: ' + typeId + '.');
  if (!structureId && NORMATIVE_DOCUMENTS_CONFIG.structureLevelFields.some(field =>
    _normativeText_(record[field]))) {
    throw new Error('El documento ' + id + ' contiene nombres orgánicos, pero no tiene estructura_org_id.');
  }
  if (structureId && !structure) {
    throw new Error('El documento ' + id + ' referencia una estructura orgánica inexistente o inactiva.');
  }
  if (structure && structure.sede_id !== siteId) {
    throw new Error('El documento ' + id + ' referencia una estructura de otra sede.');
  }
  if (_normativeText_(record.sede) !== site.name) {
    throw new Error('El campo sede del documento ' + id + ' no está sincronizado con sede_id.');
  }
  if (_normativeText_(record['Tipo de documento normativo']) !== type.name) {
    throw new Error('El tipo de documento del registro ' + id + ' no está sincronizado con tipo_documento_normativo_id.');
  }
  _normativeValidateHierarchyText_(record, structure);

  const orgPath = structure ? structure.pathParts.slice() : [];
  const orgPathIds = structure ? structure.ancestorIds.concat([structure.id]) : [];
  return {
    raw: record,
    id,
    page: _normativeText_(record.page),
    title,
    group: _normativeText_(record.group),
    subgroup: _normativeText_(record.subgroup),
    siteId,
    sede: site.name,
    structureId,
    organizationPath: orgPath.join(' / '),
    organizationPathParts: orgPath,
    organizationPathIds: orgPathIds,
    documentTypeId: type.id,
    documentType: type.name,
    code: _normativeText_(record['código']),
    version: _normativeText_(record['versión']),
    approvedBy: _normativeText_(record['aprobado por']),
    approvalDate: _normativeNormalizeDate_(record['fecha de aprobación']),
    observations: _normativeText_(record.observaciones),
    description: _normativeText_(record.description),
    icon: _normativeText_(record.icon),
    block: _normativeText_(record.block),
    mode: _normativeText_(record.mode),
    presentationType: _normativeText_(record.type),
    imageName: _normativeText_(record.image_name),
    imageId: _normativeText_(record.image_id),
    urlDestination: _normativeText_(record.url_destination),
    target: _normativeText_(record.target) || '_blank',
    order: record.order === '' || record.order === null || record.order === undefined
      ? ''
      : record.order,
    active
  };
}

function _normativeFindStoredRecord_(authorization, context, indexes, authorizedCatalogs, id) {
  const expected = _normativeText_(id);
  const matches = (context.documents || []).filter(record =>
    _normativeText_(record.id) === expected
  );
  if (matches.length > 1) throw new Error('El identificador del documento normativo está duplicado: ' + expected + '.');
  if (!matches.length) throw new Error('No se encontró el documento normativo solicitado.');
  const normalized = _normativeNormalizeStoredRecord_(matches[0], indexes, authorizedCatalogs);
  if (!_normativeRecordInScope_(authorization, {
    sede_id: normalized.siteId,
    estructura_org_id: normalized.structureId
  }, context.structures)) {
    _normativeDenyScope_(authorization, matches[0], 'El documento está fuera del ámbito autorizado para esta operación.');
  }
  return normalized;
}

function _normativeAuditEvent_(action, record, before) {
  return {
    accion: action + '_DOCUMENTO_NORMATIVO',
    modulo: NORMATIVE_DOCUMENTS_CONFIG.moduleCode,
    tipo_entidad: NORMATIVE_DOCUMENTS_CONFIG.entityType,
    registro_id: _normativeText_(record && record.id),
    registro_nombre: _normativeText_(record && (record.text || record.title)),
    detalle: action === 'CREAR'
      ? 'Alta de documento normativo.'
      : action === 'EDITAR'
        ? 'Edición de documento normativo.'
        : 'Eliminación física de documento normativo.',
    datos_antes: before || null
  };
}

function _normativeBuildWriteRecord_(payload, context, indexes, authorization, existing) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('No se recibieron los datos del documento normativo.');
  }
  const title = _normativeText_(payload.title);
  const siteId = _normativeText_(payload.siteId);
  const typeId = Number(payload.documentTypeId);
  const site = indexes.siteById.get(siteId);
  const type = Number.isSafeInteger(typeId) ? indexes.typeById.get(String(typeId)) : null;
  const structureId = _normativeText_(payload.structureId);
  const structure = structureId ? _normativeFindOrganizationNode_(indexes, structureId) : null;

  if (!title) throw new Error('La denominación del documento es obligatoria.');
  if (!site) throw new Error('Selecciona una sede activa del catálogo.');
  if (!type) throw new Error('Selecciona un tipo de documento normativo válido.');
  if (structureId && !structure) throw new Error('Selecciona una unidad orgánica válida.');
  if (structure && structure.sede_id !== siteId) {
    throw new Error('La unidad orgánica seleccionada no pertenece a la sede indicada.');
  }

  const url = _normativeText_(payload.urlDestination);
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('El enlace del documento debe ser una URL HTTP o HTTPS válida.');
  }
  const pathParts = structure ? structure.pathParts : [];
  const result = {
    page: existing ? existing.raw.page : NORMATIVE_DOCUMENTS_CONFIG.page,
    id: existing ? existing.id : Utilities.getUuid(),
    text: title,
    group: existing ? _normativeText_(existing.raw.group) : '',
    subgroup: existing ? _normativeText_(existing.raw.subgroup) : '',
    sede: site.name,
    sede_id: site.id,
    estructura_nivel_1: pathParts[0] || '',
    estructura_nivel_2: pathParts[1] || '',
    estructura_nivel_3: pathParts[2] || '',
    estructura_nivel_4: pathParts[3] || '',
    'Tipo de documento normativo': type.name,
    tipo_documento_normativo_id: type.id,
    estructura_org_id: structure ? structure.id : '',
    'código': _normativeText_(payload.code),
    'versión': _normativeText_(payload.version),
    'aprobado por': _normativeText_(payload.approvedBy),
    'fecha de aprobación': _normativeText_(payload.approvalDate),
    observaciones: _normativeText_(payload.observations),
    description: existing ? _normativeText_(existing.raw.description) : '',
    icon: existing ? _normativeText_(existing.raw.icon) : '',
    block: existing ? _normativeText_(existing.raw.block) : '',
    mode: existing ? _normativeText_(existing.raw.mode) : '',
    type: existing ? _normativeText_(existing.raw.type) : '',
    image_name: existing ? _normativeText_(existing.raw.image_name) : '',
    image_id: existing ? _normativeText_(existing.raw.image_id) : '',
    url_destination: url,
    target: existing ? (_normativeText_(existing.raw.target) || '_blank') : '_blank',
    order: existing ? existing.raw.order : '',
    active: existing ? existing.active : true
  };

  if (!_normativeRecordInScope_(authorization, {
    sede_id: result.sede_id,
    estructura_org_id: result.estructura_org_id
  }, context.structures)) {
    _normativeDenyScope_(authorization, result, 'El alta o cambio de referencias excede el ámbito autorizado.');
  }
  return result;
}

function _normativeToClientRecord_(record, indexes, authorizedCatalogs) {
  const normalized = _normativeNormalizeStoredRecord_(record, indexes, authorizedCatalogs);
  const visibleNode = normalized.structureId
    ? authorizedCatalogs.hierarchy.nodes.find(node => node.id === normalized.structureId)
    : null;
  if (visibleNode) {
    normalized.organizationPathParts = visibleNode.pathParts.slice();
    normalized.organizationPath = visibleNode.path;
    normalized.organizationPathIds = visibleNode.ancestorIds.concat([visibleNode.id]);
  }
  return normalized;
}

/**
 * Datos iniciales de la página. Los registros se filtran nuevamente en
 * servidor según los ámbitos del módulo DOCUMENTOS_NORMATIVOS.
 */
function getNormativeDocumentsData() {
  const authorization = _normativeRequirePermission_('DOCUMENTOS_NORMATIVOS_VER');
  const context = _normativeLoadContext_(true);
  const indexes = _normativeCreateCatalogIndexes_(context);
  const authorizedCatalogs = _normativeBuildAuthorizedCatalogs_(authorization, context, indexes);
  const records = [];
  let invalidRows = 0;
  const seenIds = new Set();

  (context.documents || []).forEach(raw => {
    try {
      const normalized = _normativeNormalizeStoredRecord_(raw, indexes, authorizedCatalogs);
      if (seenIds.has(normalized.id)) throw new Error('Identificador duplicado.');
      seenIds.add(normalized.id);
      if (!_normativeRecordInScope_(authorization, {
        sede_id: normalized.siteId,
        estructura_org_id: normalized.structureId
      }, context.structures)) return;
      const visibleNode = normalized.structureId
        ? authorizedCatalogs.hierarchy.nodes.find(node => node.id === normalized.structureId)
        : null;
      if (normalized.structureId && !visibleNode) return;
      if (visibleNode) {
        normalized.organizationPath = visibleNode.path;
        normalized.organizationPathParts = visibleNode.pathParts.slice();
        normalized.organizationPathIds = visibleNode.ancestorIds.concat([visibleNode.id]);
      }
      records.push(normalized);
    } catch (error) {
      invalidRows++;
    }
  });

  const has = code => SUNARPCore.authorizationHasPermission(
    authorization.auth,
    'DOCUMENTOS_NORMATIVOS_' + code,
    authorization.moduleId
  ) === true;

  const response = {
    contractVersion: 'NORMATIVE_DOCUMENTS_DATA_V2',
    records,
    sites: authorizedCatalogs.sites,
    types: Array.from(indexes.typeById.values()),
    hierarchy: authorizedCatalogs.hierarchy,
    capabilities: {
      canCreate: has('CREAR'),
      canEdit: has('EDITAR'),
      canChangeStatus: has('CAMBIAR_ESTADO'),
      canDelete: has('ELIMINAR')
    },
    scopeNotice: authorizedCatalogs.scopeNotice,
    scopeSummary: {
      total: authorizedCatalogs.hasTotalScope,
      localUnsupported: authorizedCatalogs.scopes.some(scope => scope.type === 'LOCAL')
    },
    diagnostics: { invalidRows }
  };

  const invalidContractFields = [];
  if (!Array.isArray(response.records)) invalidContractFields.push('records[]');
  if (!Array.isArray(response.sites)) invalidContractFields.push('sites[]');
  if (!Array.isArray(response.types)) invalidContractFields.push('types[]');
  if (!response.hierarchy ||
      !Array.isArray(response.hierarchy.roots) ||
      !Array.isArray(response.hierarchy.nodes)) {
    invalidContractFields.push('hierarchy{roots[],nodes[]}');
  }
  if (!response.capabilities ||
      typeof response.capabilities.canCreate !== 'boolean' ||
      typeof response.capabilities.canEdit !== 'boolean' ||
      typeof response.capabilities.canChangeStatus !== 'boolean' ||
      typeof response.capabilities.canDelete !== 'boolean') {
    invalidContractFields.push('capabilities{canCreate,canEdit,canChangeStatus,canDelete}');
  }
  if (invalidContractFields.length) {
    throw new Error(
      'Contrato de getNormativeDocumentsData incompleto en el servidor: ' +
      invalidContractFields.join(', ') + '.'
    );
  }

  return response;
}

/**
 * Alta y edición. La aplicación cliente envía referencias; el servicio vuelve
 * a resolverlas desde las réplicas y comprueba el ámbito antes de escribir.
 */
function saveNormativeDocument(payload) {
  const action = _normativeText_(payload && payload.action).toLowerCase();
  if (!['create', 'edit'].includes(action)) {
    throw new Error('La operación del documento normativo no es válida.');
  }
  const authorization = _normativeRequirePermission_(
    action === 'create'
      ? 'DOCUMENTOS_NORMATIVOS_CREAR'
      : 'DOCUMENTOS_NORMATIVOS_EDITAR'
  );
  const context = _normativeLoadContext_(true);
  const indexes = _normativeCreateCatalogIndexes_(context);
  const authorizedCatalogs = _normativeBuildAuthorizedCatalogs_(authorization, context, indexes);
  const existing = action === 'edit'
    ? _normativeFindStoredRecord_(
        authorization, context, indexes, authorizedCatalogs, payload.id
      )
    : null;
  const next = _normativeBuildWriteRecord_(
    payload, context, indexes, authorization, existing
  );
  const before = existing ? existing.raw : null;

  return _accessRunAudited_(
    authorization.auth,
    _normativeAuditEvent_(action === 'create' ? 'CREAR' : 'EDITAR', next, before),
    function () {
      if (action === 'create') {
        SUNARPCore.insertRecord(
          _normativeSource_(),
          next,
          { idField: 'id', uniqueFields: ['id'] }
        );
      } else {
        const updates = Object.assign({}, next);
        delete updates.id;
        SUNARPCore.updateRecord(
          _normativeSource_(),
          'id',
          next.id,
          updates
        );
      }
      return {
        value: {
          success: true,
          id: next.id,
          record: _normativeToClientRecord_(next, indexes, authorizedCatalogs),
          message: action === 'create'
            ? 'Documento normativo registrado correctamente.'
            : 'Documento normativo actualizado correctamente.'
        },
        auditAfter: next
      };
    }
  );
}

function deleteNormativeDocument(id) {
  const authorization = _normativeRequirePermission_('DOCUMENTOS_NORMATIVOS_ELIMINAR');
  const context = _normativeLoadContext_(true);
  const indexes = _normativeCreateCatalogIndexes_(context);
  const authorizedCatalogs = _normativeBuildAuthorizedCatalogs_(authorization, context, indexes);
  const existing = _normativeFindStoredRecord_(
    authorization, context, indexes, authorizedCatalogs, id
  );

  return _accessRunAudited_(
    authorization.auth,
    _normativeAuditEvent_('ELIMINAR', existing.raw, existing.raw),
    function () {
      const result = SUNARPCore.deleteRecord(_normativeSource_(), 'id', existing.id);
      return {
        value: {
          success: true,
          id: existing.id,
          message: result && result.message || 'Documento normativo eliminado correctamente.'
        },
        auditAfter: null
      };
    }
  );
}

function setNormativeDocumentStatus(id, active) {
  if (typeof active !== 'boolean') {
    throw new Error('El nuevo estado debe ser true o false.');
  }
  const authorization = _normativeRequirePermission_('DOCUMENTOS_NORMATIVOS_CAMBIAR_ESTADO');
  const context = _normativeLoadContext_(true);
  const indexes = _normativeCreateCatalogIndexes_(context);
  const authorizedCatalogs = _normativeBuildAuthorizedCatalogs_(authorization, context, indexes);
  const existing = _normativeFindStoredRecord_(
    authorization, context, indexes, authorizedCatalogs, id
  );
  const nextRecord = Object.assign({}, existing.raw, { active });

  return _accessRunAudited_(
    authorization.auth,
    {
      accion: active ? 'ACTIVAR_DOCUMENTO_NORMATIVO' : 'DESACTIVAR_DOCUMENTO_NORMATIVO',
      modulo: NORMATIVE_DOCUMENTS_CONFIG.moduleCode,
      tipo_entidad: NORMATIVE_DOCUMENTS_CONFIG.entityType,
      registro_id: existing.id,
      registro_nombre: existing.title,
      detalle: active
        ? 'Activación de documento normativo.'
        : 'Desactivación de documento normativo.',
      datos_antes: existing.raw
    },
    function () {
      const result = SUNARPCore.setRecordStatus(
        _normativeSource_(),
        'id',
        existing.id,
        'active',
        active
      );
      return {
        value: Object.assign({}, result, {
          success: true,
          id: existing.id,
          active
        }),
        auditAfter: nextRecord
      };
    }
  );
}

/**
 * Asigna una sola vez IDs numéricos al catálogo maestro común.
 * No utiliza filas, posiciones ni nombres para generar el identificador.
 * Los IDs existentes se conservan y las nuevas asignaciones comienzan en
 * max(id)+1. Esta función no se ejecuta automáticamente.
 */
function assignNormativeDocumentTypeIds() {
  const auth = _normativeRequireGlobalAdministrator_();
  const source = getIntranetDataSource('MASTER_DATA', 'tipo_documento_normativo', 1);
  const info = SUNARPCore.getSourceInfo(source);
  const missingHeaders = ['id', 'name'].filter(field => !info.headers.includes(field));
  if (missingHeaders.length) {
    throw new Error('Global parameters.tipo_documento_normativo no contiene: ' + missingHeaders.join(', ') + '.');
  }
  const result = SUNARPCore.listRecordsFromSourcesCached([{
    key: 'types',
    source,
    requiredHeaders: ['id', 'name']
  }], 60);
  const rows = result.types || [];
  if (!rows.length) throw new Error('El catálogo maestro tipo_documento_normativo está vacío.');

  const names = new Set();
  const ids = new Set();
  let maxId = 0;
  rows.forEach(row => {
    const name = _normativeText_(row.name);
    if (!name || names.has(name)) {
      throw new Error('tipo_documento_normativo contiene nombres vacíos o duplicados.');
    }
    names.add(name);
    const rawId = _normativeText_(row.id);
    if (!rawId) return;
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id <= 0 || ids.has(String(id))) {
      throw new Error('El catálogo contiene un id no numérico, no positivo o duplicado.');
    }
    ids.add(String(id));
    maxId = Math.max(maxId, id);
  });

  let nextId = maxId + 1;
  const pending = rows.filter(row => !_normativeText_(row.id)).map(row => ({
    name: _normativeText_(row.name),
    id: nextId++
  }));
  if (!pending.length) {
    return { success: true, assigned: 0, message: 'Todos los tipos normativos ya tienen IDs numéricos válidos.' };
  }

  return _accessRunAudited_(
    auth,
    {
      accion: 'ASIGNAR_IDS_TIPO_DOCUMENTO_NORMATIVO',
      modulo: 'DOCUMENTOS_NORMATIVOS',
      tipo_entidad: 'CATALOGO',
      registro_id: 'tipo_documento_normativo',
      registro_nombre: 'Tipos de documento normativo',
      detalle: 'Asignación inicial de identificadores numéricos persistentes.'
    },
    function () {
      pending.forEach(item => {
        SUNARPCore.updateRecord(
          source,
          'name',
          item.name,
          { id: item.id },
          { uniqueFields: ['id'] }
        );
      });
      return {
        value: {
          success: true,
          assigned: pending.length,
          ids: pending,
          message: 'IDs numéricos asignados. Espera a que la réplica IMPORTRANGE tipo_documento_normativo los refleje antes de migrar los documentos.'
        },
        auditAfter: { assigned: pending.length, ids: pending }
      };
    }
  );
}

function _normativeResolveByIdOrName_(idValue, nameValue, byId, byName, label) {
  const id = _normativeText_(idValue);
  if (id) {
    const match = byId.get(id);
    if (!match) throw new Error(label + ' referencia un identificador inexistente: ' + id + '.');
    return match;
  }
  const name = _normativeText_(nameValue);
  const match = name ? byName.get(name) : null;
  if (!match) throw new Error(label + ' no se puede resolver de forma única a partir del nombre "' + name + '".');
  return match;
}

function _normativeResolveMigrationRecord_(record, headers, indexes) {
  const id = _normativeText_(record.id);
  if (!id) throw new Error('Existe un registro normativo sin id.');
  const stateField = headers.includes('state') ? 'state' : 'active';
  const active = _normativeParseMigrationActive_(
    record[stateField],
    'El estado del documento ' + id
  );
  const type = _normativeResolveByIdOrName_(
    record.tipo_documento_normativo_id,
    record['Tipo de documento normativo'],
    indexes.typeById,
    indexes.typeNames,
    'El tipo del documento ' + id
  );
  const site = _normativeResolveByIdOrName_(
    record.sede_id,
    record.sede,
    indexes.siteById,
    indexes.siteNames,
    'La sede del documento ' + id
  );

  const orgNames = NORMATIVE_DOCUMENTS_CONFIG.structureLevelFields
    .map(field => _normativeText_(record[field]));
  let structure = null;
  const structureId = _normativeText_(record.estructura_org_id);
  if (structureId) {
    structure = indexes.structureById.get(structureId) || null;
    if (!structure) {
      throw new Error('El documento ' + id + ' referencia una estructura orgánica inexistente o inactiva.');
    }
    if (structure.sede_id !== site.id) {
      throw new Error('La estructura orgánica del documento ' + id + ' pertenece a otra sede.');
    }
  } else if (orgNames.some(Boolean)) {
    let gap = false;
    orgNames.forEach(name => {
      if (!name) gap = true;
      else if (gap) throw new Error('Los niveles orgánicos del documento ' + id + ' tienen vacíos intermedios.');
    });
    structure = SUNARPCore.resolveOrganizationPath(
      indexes.structureRecords,
      site.id,
      orgNames.filter(Boolean),
      { sites: indexes.sites }
    );
  }

  const pathParts = structure ? structure.pathParts : [];
  return {
    id,
    active,
    typeId: type.id,
    typeName: type.name,
    siteId: site.id,
    siteName: site.name,
    structureId: structure ? structure.id : '',
    pathParts,
    structureLevel1: pathParts[0] || '',
    structureLevel2: pathParts[1] || '',
    structureLevel3: pathParts[2] || '',
    structureLevel4: pathParts[3] || ''
  };
}

/**
 * Migra el esquema operativo preservando las columnas CSV originales:
 * state se renombra in situ a active; los IDs se insertan junto a sus campos relacionados.
 * Todas las referencias y estados se resuelven antes de la primera escritura.
 */
function migrateNormativeDocumentsSchema() {
  const auth = _normativeRequireGlobalAdministrator_();
  const source = _normativeSource_();
  const info = SUNARPCore.getSourceInfo(source);
  const headers = (info.headers || []).slice();
  const requiredLegacy = [
    'page', 'id', 'text', 'group', 'subgroup', 'sede',
    'estructura_nivel_1', 'estructura_nivel_2',
    'estructura_nivel_3', 'estructura_nivel_4',
    'Tipo de documento normativo'
  ];
  const missingLegacy = requiredLegacy.filter(field => !headers.includes(field));
  if (missingLegacy.length) {
    throw new Error('La pestaña operativa no contiene los encabezados requeridos: ' + missingLegacy.join(', ') + '.');
  }
  if (headers.includes('state') && headers.includes('active')) {
    throw new Error('La pestaña contiene state y active simultáneamente. Revisa la migración manual antes de continuar.');
  }
  if (!headers.includes('state') && !headers.includes('active')) {
    throw new Error('La pestaña debe contener state o active para realizar la migración.');
  }

  const snapshot = SUNARPCore.listRecordsFromSourcesCached([
    { key: 'documents', source, requiredHeaders: requiredLegacy },
    {
      key: 'types',
      source: _normativeSource_(NORMATIVE_DOCUMENTS_CONFIG.referenceSheets.types),
      requiredHeaders: ['id', 'name']
    },
    {
      key: 'sites',
      source: _normativeSource_(NORMATIVE_DOCUMENTS_CONFIG.referenceSheets.sites),
      requiredHeaders: ['id', 'name']
    },
    {
      key: 'structures',
      source: _normativeSource_(NORMATIVE_DOCUMENTS_CONFIG.referenceSheets.structures),
      requiredHeaders: ['id', 'name', 'parent_id', 'sede_id']
    }
  ], 60);
  const catalogs = _normativeCreateCatalogIndexes_(snapshot);
  catalogs.structureRecords = snapshot.structures || [];
  catalogs.sites = snapshot.sites || [];

  const seen = new Set();
  const updates = new Map();
  const failures = [];
  (snapshot.documents || []).forEach((record, index) => {
    try {
      const normalized = _normativeResolveMigrationRecord_(record, headers, catalogs);
      if (seen.has(normalized.id)) throw new Error('El identificador está duplicado.');
      seen.add(normalized.id);
      updates.set(normalized.id, normalized);
    } catch (error) {
      failures.push('Fila lógica ' + (index + 1) + ': ' + error.message);
    }
  });
  if (failures.length) {
    throw new Error(
      'La migración se canceló sin modificar la hoja porque existen referencias o estados inválidos:\n' +
      failures.slice(0, 20).join('\n') +
      (failures.length > 20 ? '\n… y ' + (failures.length - 20) + ' errores adicionales.' : '')
    );
  }

  const nextHeaders = headers.slice();
  const statusIndex = nextHeaders.indexOf('state') >= 0
    ? nextHeaders.indexOf('state')
    : nextHeaders.indexOf('active');
  if (nextHeaders[statusIndex] === 'state') nextHeaders[statusIndex] = 'active';

  const referencePlacements = [
    { field: 'sede_id', after: 'sede' },
    { field: 'estructura_org_id', after: 'estructura_nivel_4' },
    { field: 'tipo_documento_normativo_id', after: 'Tipo de documento normativo' }
  ];
  const columnsToInsert = [];
  referencePlacements.forEach(placement => {
    const existingIndex = nextHeaders.indexOf(placement.field);
    const anchorIndex = nextHeaders.indexOf(placement.after);
    if (anchorIndex < 0) {
      throw new Error('No se puede ubicar ' + placement.field +
        ' porque falta la columna relacionada ' + placement.after + '.');
    }
    if (existingIndex >= 0) {
      if (existingIndex !== anchorIndex + 1) {
        throw new Error('La columna ' + placement.field +
          ' ya existe, pero no está junto a ' + placement.after +
          '. Se requiere revisar su ubicación antes de migrar para no mover datos silenciosamente.');
      }
      return;
    }
    nextHeaders.splice(anchorIndex + 1, 0, placement.field);
    // Position is based on the pre-migration layout. Insertions are applied
    // from right to left so original columns and their data remain aligned.
    columnsToInsert.push({
      field: placement.field,
      position: headers.indexOf(placement.after) + 2
    });
  });
  columnsToInsert.sort((left, right) => right.position - left.position);

  const before = {
    rows: updates.size,
    oldHeaders: headers,
    newHeaders: nextHeaders
  };

  return _accessRunAudited_(
    auth,
    {
      accion: 'MIGRAR_ESQUEMA_DOCUMENTOS_NORMATIVOS',
      modulo: 'DOCUMENTOS_NORMATIVOS',
      tipo_entidad: 'FUENTE',
      registro_id: NORMATIVE_DOCUMENTS_CONFIG.dataSheet,
      registro_nombre: 'Documentos normativos SUNARP',
      detalle: 'Migración controlada de state a active y resolución de referencias normalizadas.'
    },
    function () {
      const result = SUNARPCore.runSourceWriteBatch([source], markWriteStarted => {
        const spreadsheet = SpreadsheetApp.openById(source.spreadsheetId);
        const sheet = spreadsheet.getSheetByName(source.sheetName);
        if (!sheet) throw new Error('No existe la pestaña operativa ' + source.sheetName + '.');
        const currentLastColumn = sheet.getLastColumn();
        const currentHeaders = sheet.getRange(source.headerRow, 1, 1, currentLastColumn)
          .getDisplayValues()[0].map(value => String(value).trim());
        if (JSON.stringify(currentHeaders) !== JSON.stringify(headers)) {
          throw new Error('Los encabezados cambiaron después de la prevalidación. No se aplicó la migración.');
        }
        columnsToInsert.forEach(column => {
          markWriteStarted();
          sheet.insertColumnBefore(column.position);
        });
        const lastRow = sheet.getLastRow();
        const rowCount = Math.max(0, lastRow - source.headerRow);
        const headerIndex = Object.fromEntries(nextHeaders.map((field, index) => [field, index]));
        const idColumn = headerIndex.id + 1;
        const physicalIds = rowCount
          ? sheet.getRange(source.headerRow + 1, idColumn, rowCount, 1)
              .getDisplayValues().map(row => _normativeText_(row[0]))
          : [];
        const activeValues = [];
        const typeValues = [];
        const siteValues = [];
        const structureValues = [];
        const siteNameValues = [];
        const typeNameValues = [];
        const structureLevelValues = [[], [], [], []];
        const processed = new Set();

        physicalIds.forEach(id => {
          const item = id ? updates.get(id) : null;
          if (id && !item) {
            throw new Error('Se encontró un registro nuevo o modificado después de la prevalidación: ' + id + '.');
          }
          if (item) processed.add(id);
          activeValues.push([item ? item.active : '']);
          typeValues.push([item ? item.typeId : '']);
          siteValues.push([item ? item.siteId : '']);
          structureValues.push([item ? item.structureId : '']);
          siteNameValues.push([item ? item.siteName : '']);
          typeNameValues.push([item ? item.typeName : '']);
          structureLevelValues[0].push([item ? item.structureLevel1 : '']);
          structureLevelValues[1].push([item ? item.structureLevel2 : '']);
          structureLevelValues[2].push([item ? item.structureLevel3 : '']);
          structureLevelValues[3].push([item ? item.structureLevel4 : '']);
        });
        if (processed.size !== updates.size) {
          throw new Error('No se pudo reconciliar todas las filas físicas con el snapshot validado.');
        }

        const headersChanged = JSON.stringify(headers) !== JSON.stringify(nextHeaders);
        markWriteStarted();
        if (headersChanged || sheet.getMaxColumns() > currentLastColumn) {
          sheet.getRange(source.headerRow, 1, 1, nextHeaders.length).setValues([nextHeaders]);
        }
        if (rowCount) {
          sheet.getRange(source.headerRow + 1, headerIndex.active + 1, rowCount, 1).setValues(activeValues);
          sheet.getRange(source.headerRow + 1, headerIndex.tipo_documento_normativo_id + 1, rowCount, 1).setValues(typeValues);
          sheet.getRange(source.headerRow + 1, headerIndex.sede_id + 1, rowCount, 1).setValues(siteValues);
          sheet.getRange(source.headerRow + 1, headerIndex.estructura_org_id + 1, rowCount, 1).setValues(structureValues);
          // Se sincronizan también los nombres que utiliza el consumidor CSV.
          // Los encabezados originales permanecen en su posición y semántica.
          sheet.getRange(source.headerRow + 1, headerIndex.sede + 1, rowCount, 1).setValues(siteNameValues);
          sheet.getRange(source.headerRow + 1, headerIndex['Tipo de documento normativo'] + 1, rowCount, 1).setValues(typeNameValues);
          NORMATIVE_DOCUMENTS_CONFIG.structureLevelFields.forEach((field, index) => {
            sheet.getRange(
              source.headerRow + 1,
              headerIndex[field] + 1,
              rowCount,
              1
            ).setValues(structureLevelValues[index]);
          });
        }
        return {
          success: true,
          migratedRows: updates.size,
          headersAdded: nextHeaders.filter(field => !headers.includes(field)).length,
          statusRenamed: headers.includes('state')
        };
      });
      return {
        value: Object.assign({}, result, {
          message: 'Esquema migrado. Verifica el CSV y los catálogos auxiliares antes de habilitar la operación regular.'
        }),
        auditAfter: { before, result }
      };
    }
  );
}

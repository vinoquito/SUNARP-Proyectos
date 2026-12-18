/**
 * SUNARP Core — jerarquía de estructura organizacional.
 *
 * Construye una representación reutilizable basada exclusivamente en
 * estructura_org.parent_id. No conoce hojas, permisos ni reglas de módulos.
 * La autorización continúa siendo responsabilidad de CoreAuthorization.
 */

function _coreOrganizationText_(value) {
  return String(value === null || value === undefined ? '' : value).trim();
}

function _coreOrganizationIsActive_(record, activeField) {
  if (!Object.prototype.hasOwnProperty.call(record, activeField)) return true;
  const value = record[activeField];
  if (value === true) return true;
  if (value === false || value === null || value === undefined) return false;
  return _coreOrganizationText_(value).toUpperCase() === 'TRUE';
}

function _coreOrganizationFields_(options) {
  const supplied = options && options.fields || {};
  return Object.assign({
    id: 'id',
    name: 'name',
    parentId: 'parent_id',
    siteId: 'sede_id',
    order: 'order',
    active: 'active'
  }, supplied);
}

function _coreOrganizationCompareNodes_(left, right, orderField) {
  const leftOrderText = _coreOrganizationText_(left.record[orderField]);
  const rightOrderText = _coreOrganizationText_(right.record[orderField]);
  const leftOrder = leftOrderText === '' ? NaN : Number(leftOrderText);
  const rightOrder = rightOrderText === '' ? NaN : Number(rightOrderText);
  const leftHasOrder = Number.isFinite(leftOrder);
  const rightHasOrder = Number.isFinite(rightOrder);

  if (leftHasOrder && rightHasOrder && leftOrder !== rightOrder) {
    return leftOrder - rightOrder;
  }
  if (leftHasOrder !== rightHasOrder) return leftHasOrder ? -1 : 1;

  const nameDifference = left.name.localeCompare(
    right.name,
    'es',
    { sensitivity: 'base' }
  );
  return nameDifference || left.id.localeCompare(right.id);
}

/**
 * Valida y crea los índices internos del catálogo orgánico.
 *
 * options:
 * - fields: nombres de columnas id, name, parentId, siteId, order y active.
 * - sites: catálogo opcional de sedes activas para validar sede_id.
 * - includeInactive: incluye también nodos inactivos; úsese solo para resolver
 *   rutas históricas, nunca para poblar selectores o catálogos operativos.
 * - siteIdField / siteActiveField: columnas del catálogo de sedes.
 * - rootIds: nodos que se convierten en raíces de navegación sin cambiar
 *   parent_id en la fuente. Útil para presentar un subárbol autorizado.
 */
function _coreOrganizationBuildIndex_(records, options) {
  options = options || {};
  if (!Array.isArray(records)) {
    throw new TypeError('SUNARP Core: la jerarquía requiere records como arreglo.');
  }

  const fields = _coreOrganizationFields_(options);
  const rootIds = new Set(
    (Array.isArray(options.rootIds) ? options.rootIds : [])
      .map(_coreOrganizationText_)
      .filter(Boolean)
  );
  const allIds = new Set();
  const nodesById = new Map();
  const childrenByParent = new Map();

  records.forEach((record, index) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      throw new Error('SUNARP Core: el nodo organizacional en la posición ' + index + ' no es un registro válido.');
    }
    const id = _coreOrganizationText_(record[fields.id]);
    if (!id) {
      throw new Error('SUNARP Core: existe un nodo organizacional sin identificador (' + fields.id + ').');
    }
    if (allIds.has(id)) {
      throw new Error('SUNARP Core: identificador organizacional duplicado: ' + id + '.');
    }
    allIds.add(id);

    // includeInactive permite construir rutas de referencia históricas sin
    // habilitar esos nodos como opciones activas de selección.
    if (options.includeInactive !== true && !_coreOrganizationIsActive_(record, fields.active)) return;

    const name = _coreOrganizationText_(record[fields.name]);
    const siteId = _coreOrganizationText_(record[fields.siteId]);
    if (!name) {
      throw new Error('SUNARP Core: el nodo organizacional ' + id + ' no tiene nombre.');
    }
    if (!siteId) {
      throw new Error('SUNARP Core: el nodo organizacional ' + id + ' no tiene sede_id.');
    }

    const originalParentId = _coreOrganizationText_(record[fields.parentId]);
    const parentId = rootIds.has(id) ? '' : originalParentId;
    nodesById.set(id, {
      id,
      name,
      parent_id: parentId,
      original_parent_id: originalParentId,
      sede_id: siteId,
      order: record[fields.order] === undefined ? '' : record[fields.order],
      record
    });
  });

  if (Array.isArray(options.sites)) {
    const siteFields = {
      id: _coreOrganizationText_(options.siteIdField) || 'id',
      active: _coreOrganizationText_(options.siteActiveField) || 'active'
    };
    const activeSiteIds = new Set();
    const allSiteIds = new Set();
    options.sites.forEach(site => {
      if (!site || typeof site !== 'object') return;
      const id = _coreOrganizationText_(site[siteFields.id]);
      if (!id) throw new Error('SUNARP Core: existe una sede sin identificador.');
      if (allSiteIds.has(id)) throw new Error('SUNARP Core: identificador de sede duplicado: ' + id + '.');
      allSiteIds.add(id);
      if (_coreOrganizationIsActive_(site, siteFields.active)) activeSiteIds.add(id);
    });
    nodesById.forEach(node => {
      if (!activeSiteIds.has(node.sede_id)) {
        throw new Error('SUNARP Core: la estructura ' + node.id + ' referencia una sede inexistente o inactiva: ' + node.sede_id + '.');
      }
    });
  }

  nodesById.forEach(node => {
    if (!node.parent_id) return;
    const parent = nodesById.get(node.parent_id);
    if (!parent) {
      const existsInactive = allIds.has(node.parent_id);
      throw new Error(
        'SUNARP Core: la estructura ' + node.id + ' referencia un padre ' +
        (existsInactive ? 'inactivo' : 'inexistente') + ': ' + node.parent_id + '.'
      );
    }
    if (parent.sede_id !== node.sede_id) {
      throw new Error('SUNARP Core: la estructura ' + node.id + ' tiene un padre de otra sede.');
    }
    if (!childrenByParent.has(node.parent_id)) childrenByParent.set(node.parent_id, []);
    childrenByParent.get(node.parent_id).push(node);
  });

  nodesById.forEach(node => {
    const visited = new Set();
    let current = node;
    while (current) {
      if (visited.has(current.id)) {
        throw new Error('SUNARP Core: existe un ciclo en estructura_org.parent_id que involucra ' + current.id + '.');
      }
      visited.add(current.id);
      current = current.parent_id ? nodesById.get(current.parent_id) : null;
    }
  });

  childrenByParent.forEach(children => {
    children.sort((left, right) => _coreOrganizationCompareNodes_(left, right, fields.order));
  });

  const roots = Array.from(nodesById.values())
    .filter(node => !node.parent_id)
    .sort((left, right) => {
      const siteDifference = left.sede_id.localeCompare(right.sede_id);
      return siteDifference || _coreOrganizationCompareNodes_(left, right, fields.order);
    });
  const serializedById = new Map();

  function serializeNode(node, ancestors) {
    const ancestorIds = ancestors.map(item => item.id);
    const pathNodes = ancestors.concat([node]);
    const pathParts = pathNodes.map(item => item.name);
    const orderPath = pathNodes.map(item => {
      const rawOrder = _coreOrganizationText_(item.record[fields.order]);
      const order = rawOrder === '' ? NaN : Number(rawOrder);
      return {
        order: Number.isFinite(order) ? order : Number.MAX_SAFE_INTEGER,
        name: item.name
      };
    });
    const childNodes = childrenByParent.get(node.id) || [];
    const children = childNodes.map(child => serializeNode(child, ancestors.concat([node])));
    const descendantIds = [];
    children.forEach(child => {
      descendantIds.push(child.id);
      descendantIds.push(...child.descendantIds);
    });
    const serialized = {
      id: node.id,
      name: node.name,
      parent_id: node.parent_id,
      sede_id: node.sede_id,
      order: node.order,
      depth: ancestors.length,
      pathParts,
      path: pathParts.join(' / '),
      orderPath,
      ancestorIds,
      childrenIds: childNodes.map(child => child.id),
      descendantIds,
      children
    };
    serializedById.set(node.id, serialized);
    return serialized;
  }

  const serializedRoots = roots.map(root => serializeNode(root, []));
  const flatNodes = [];
  function visit(node) {
    flatNodes.push(node);
    (node.children || []).forEach(visit);
  }
  serializedRoots.forEach(visit);

  return {
    fields,
    nodesById,
    childrenByParent,
    roots,
    serializedRoots,
    flatNodes,
    serializedById
  };
}

/**
 * Construye el árbol y el índice serializables de estructura_org.
 *
 * Resultado:
 * {
 *   roots: [{ id, name, sede_id, path, children: [...] }],
 *   nodes: [{ id, parent_id, sede_id, pathParts, ancestorIds,
 *             childrenIds, descendantIds, ... }],
 *   total
 * }
 */
function buildOrganizationHierarchy(records, options) {
  const index = _coreOrganizationBuildIndex_(records, options);
  return {
    roots: index.serializedRoots,
    nodes: index.flatNodes,
    total: index.flatNodes.length
  };
}

/**
 * Devuelve los antecesores reales de un nodo, desde la raíz hasta su padre.
 * options.includeSelf=true incorpora el propio nodo al final.
 */
function getOrganizationAncestors(records, nodeId, options) {
  options = options || {};
  const index = _coreOrganizationBuildIndex_(records, options);
  const id = _coreOrganizationText_(nodeId);
  const node = index.nodesById.get(id);
  if (!node) throw new Error('SUNARP Core: no existe la estructura organizacional ' + id + '.');

  const ancestors = [];
  const visited = new Set([id]);
  let current = node.parent_id ? index.nodesById.get(node.parent_id) : null;
  while (current) {
    if (visited.has(current.id)) {
      throw new Error('SUNARP Core: existe un ciclo en estructura_org.parent_id que involucra ' + current.id + '.');
    }
    visited.add(current.id);
    ancestors.unshift(index.serializedById.get(current.id) || {
      id: current.id, name: current.name, parent_id: current.parent_id, sede_id: current.sede_id
    });
    current = current.parent_id ? index.nodesById.get(current.parent_id) : null;
  }
  if (options.includeSelf === true) {
    const built = buildOrganizationHierarchy(records, options);
    const self = built.nodes.find(item => item.id === id);
    if (self) ancestors.push(self);
  }
  return ancestors;
}

/**
 * Devuelve los descendientes en recorrido de profundidad, conservando el
 * orden de los hermanos definido por order y, como desempate, por nombre.
 * options.includeSelf=true incorpora el nodo de referencia al inicio.
 */
function getOrganizationDescendants(records, nodeId, options) {
  options = options || {};
  const index = _coreOrganizationBuildIndex_(records, options);
  const id = _coreOrganizationText_(nodeId);
  const node = index.nodesById.get(id);
  if (!node) throw new Error('SUNARP Core: no existe la estructura organizacional ' + id + '.');

  const result = [];
  if (options.includeSelf === true) {
    result.push({
      id: node.id,
      name: node.name,
      parent_id: node.parent_id,
      sede_id: node.sede_id,
      order: node.order
    });
  }
  function visit(current) {
    (index.childrenByParent.get(current.id) || []).forEach(child => {
      result.push({
        id: child.id,
        name: child.name,
        parent_id: child.parent_id,
        sede_id: child.sede_id,
        order: child.order
      });
      visit(child);
    });
  }
  visit(node);
  return result;
}

/**
 * Resuelve una ruta de nombres dentro de una sede y devuelve el nodo hoja.
 * Cada segmento debe ser el hijo directo del segmento anterior. La búsqueda
 * es exacta y rechaza nombres ambiguos en un mismo nivel.
 */
function resolveOrganizationPath(records, siteId, names, options) {
  options = options || {};
  const expectedSiteId = _coreOrganizationText_(siteId);
  if (!expectedSiteId) throw new Error('SUNARP Core: resolveOrganizationPath requiere sede_id.');
  if (!Array.isArray(names) || !names.length) {
    throw new Error('SUNARP Core: resolveOrganizationPath requiere una ruta de nombres.');
  }
  const segments = names.map(_coreOrganizationText_);
  if (segments.some(segment => !segment)) {
    throw new Error('SUNARP Core: la ruta organizacional contiene niveles vacíos.');
  }

  const index = _coreOrganizationBuildIndex_(records, options);
  let candidates = index.roots.filter(node => node.sede_id === expectedSiteId);
  let selected = null;
  const pathParts = [];
  const ancestorIds = [];

  segments.forEach((segment, level) => {
    const matches = candidates.filter(node =>
      node.sede_id === expectedSiteId && node.name === segment
    );
    if (!matches.length) {
      throw new Error(
        'SUNARP Core: no se encontró el nivel organizacional ' +
        (level + 1) + ' (' + segment + ') dentro de la sede ' + expectedSiteId + '.'
      );
    }
    if (matches.length > 1) {
      throw new Error(
        'SUNARP Core: el nivel organizacional ' + segment +
        ' es ambiguo dentro de la sede ' + expectedSiteId + '.'
      );
    }
    if (selected) ancestorIds.push(selected.id);
    selected = matches[0];
    pathParts.push(selected.name);
    candidates = index.childrenByParent.get(selected.id) || [];
  });

  return {
    id: selected.id,
    name: selected.name,
    parent_id: selected.parent_id,
    sede_id: selected.sede_id,
    pathParts,
    path: pathParts.join(' / '),
    ancestorIds,
    depth: segments.length - 1
  };
}

/* ============================================================================
   SINCRONIZACIÓN DE DATA SERVIDORES, DATA TELEFONOS Y DATA ANEXOS AMBIENTES

   Arquitectura:
     personas              -> identidad de cada persona
     asignaciones          -> una fila por asignación
     catálogos             -> nombres y relaciones organizacionales
     telefonos             -> catálogo de números telefónicos
     tipo_telefono         -> catálogo de tipos de teléfono
     telefonos_ubicaciones -> asociación de teléfonos a ubicaciones
     anexos_ambientes      -> anexos asociados a una ubicación telefónica
     config servidores    -> configuración global de publicación

   Salidas derivadas:
     data servidores       -> directorio de personal
     data telefonos        -> teléfonos directos
     data anexos ambientes -> anexos de ambientes y servicios

   Este script NO modifica las tablas fuente ni los catálogos.
   Reconstruye las tres hojas de salida a partir de las tablas fuente.

   La sincronización automática es por eventos (edición y cambios
   estructurales). No instala revisiones periódicas.
   ============================================================================ */

const DATA_SERVIDORES_CONFIG = Object.freeze({
  // Libro Directorios telefónicos (fuente DIRECTORY del Gestor).
  // Se abre por ID para que la biblioteca funcione también cuando la invoque el Gestor.
  SPREADSHEET_ID: '1voZ8scqmrhy06J18cS1_rCPrxQADRXUq49x8Owxbg6E',
  MIRROR_WAIT_TIMEOUT_MS: 60000,
  MIRROR_POLL_INTERVAL_MS: 2000,

  // Tablas fuente principales.
  HOJA_PERSONAS: 'personas',
  HOJA_ASIGNACIONES: 'asignaciones',
  HOJA_ANEXOS_AMBIENTES: 'anexos_ambientes',

  // Hojas de salida.
  HOJA_DESTINO: 'data servidores',
  HOJA_DESTINO_TELEFONOS: 'data telefonos',
  HOJA_DESTINO_ANEXOS: 'data anexos ambientes',

  // Configuración de publicación.
  HOJA_CONFIGURACION: 'config servidores',

  // Catálogos y tablas relacionadas utilizadas por la reconstrucción.
  HOJAS_CATALOGOS: {
    SEDES: 'sede',
    LOCALES: 'locales',
    ESTRUCTURAS: 'estructura_org',
    ESTRUCTURAS_LOCALES: 'estructura_local',
    CARGOS: 'cargos',
    TIPOS_TELEFONO: 'tipo_telefono',
    TELEFONOS: 'telefonos',
    TELEFONOS_UBICACIONES: 'telefonos_ubicaciones'
  },

  CAMPOS_CONFIGURACION: [
    'page',
    'group',
    'subgroup',
    'icon',
    'block',
    'mode',
    'type',
    'target'
  ],

  CABECERAS_BASE: [
    'id',
    'page',
    'Nombres',
    'Apellidos',
    'cargo_id',
    'Cargo',
    'condicion_cargo',
    'Sede',
    'estructura_local_id',
    'local_id',
    'Local',
    'Referencia',
    'Órgano / Unidad',
    'Telefono',
    'Anexo',
    'estructura_nivel_1',
    'estructura_nivel_2',
    'estructura_nivel_3',
    'estructura_nivel_4',
    'group',
    'subgroup',
    'icon',
    'block',
    'mode',
    'type',
    'target',
    'order',
    'active'
  ],

  HOJAS_OBSERVADAS: [
    'personas',
    'asignaciones',
    'cargos',
    'sede',
    'locales',
    'estructura_org',
    'estructura_local',
    'config servidores',
    'telefonos',
    'tipo_telefono',
    'telefonos_ubicaciones',
    'anexos_ambientes'
  ],

  PROFUNDIDAD_MAXIMA: 30
});


/* ============================================================================
   UTILIDADES GENERALES
   ============================================================================ */

function normalizarEncabezadoDataServidores_(valor) {
  return String(valor === null || valor === undefined ? '' : valor)
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function textoDataServidores_(valor) {
  return String(valor === null || valor === undefined ? '' : valor).trim();
}

function estaVacioDataServidores_(valor) {
  return valor === null || valor === undefined || String(valor).trim() === '';
}

function obtenerCampoDataServidores_(registro, nombre) {
  if (!registro) return '';

  const buscado = normalizarEncabezadoDataServidores_(nombre);
  const clave = Object.keys(registro).find(item =>
    normalizarEncabezadoDataServidores_(item) === buscado
  );

  return clave === undefined ? '' : registro[clave];
}

/**
 * Lee una hoja como objetos asociados a sus encabezados.
 * Rechaza encabezados duplicados y encabezados obligatorios ausentes.
 */
function leerRegistrosDataServidores_(hoja, camposObligatorios) {
  if (!hoja) {
    throw new Error('No se encontró una hoja requerida.');
  }

  const ultimaFila = hoja.getLastRow();
  const ultimaColumna = hoja.getLastColumn();

  if (!ultimaFila || !ultimaColumna) {
    throw new Error(
      `La hoja "${hoja.getName()}" está vacía o no tiene encabezados.`
    );
  }

  const valores = hoja.getRange(1, 1, ultimaFila, ultimaColumna).getValues();
  const cabeceras = valores[0].map(valor => textoDataServidores_(valor));
  const normalizadas = cabeceras
    .filter(Boolean)
    .map(normalizarEncabezadoDataServidores_);

  const vistas = new Set();

  normalizadas.forEach(cabecera => {
    if (vistas.has(cabecera)) {
      throw new Error(
        `La hoja "${hoja.getName()}" tiene un encabezado duplicado: "${cabecera}".`
      );
    }
    vistas.add(cabecera);
  });

  const faltantes = (camposObligatorios || []).filter(campo =>
    !vistas.has(normalizarEncabezadoDataServidores_(campo))
  );

  if (faltantes.length) {
    throw new Error(
      `En la hoja "${hoja.getName()}" faltan estos encabezados: ${faltantes.join(', ')}.`
    );
  }

  return valores.slice(1)
    .filter(fila => fila.some(valor => !estaVacioDataServidores_(valor)))
    .map(fila => {
      const registro = {};

      cabeceras.forEach((cabecera, indice) => {
        if (cabecera) registro[cabecera] = fila[indice];
      });

      return registro;
    });
}

/** Construye un índice y rechaza identificadores vacíos o duplicados. */
function crearIndiceDataServidores_(registros, nombreHoja) {
  const indice = new Map();

  registros.forEach((registro, posicion) => {
    const id = textoDataServidores_(
      obtenerCampoDataServidores_(registro, 'id')
    );

    if (!id) {
      throw new Error(
        `La hoja "${nombreHoja}" contiene un registro sin id ` +
        `en su fila de datos ${posicion + 2}.`
      );
    }

    if (indice.has(id)) {
      throw new Error(
        `El identificador "${id}" está duplicado en "${nombreHoja}".`
      );
    }

    indice.set(id, registro);
  });

  return indice;
}

/** Interpreta active de forma estricta y devuelve un booleano. */
function convertirActiveDataServidores_(valor, asignacionId) {
  if (valor === true || valor === 1) return true;
  if (valor === false || valor === 0) return false;

  const texto = normalizarEncabezadoDataServidores_(valor);

  if (['true', '1', 'si', 'yes', 'activo'].includes(texto)) return true;
  if (['false', '0', 'no', 'inactivo'].includes(texto)) return false;

  throw new Error(
    `La asignación "${asignacionId}" tiene active vacío o no válido ("${valor}"). ` +
    'Se esperaba TRUE o FALSE.'
  );
}

function exigirReferenciaDataServidores_(indice, id, descripcion, asignacionId) {
  const clave = textoDataServidores_(id);
  if (!clave) return null;

  const registro = indice.get(clave);

  if (!registro) {
    throw new Error(
      `La asignación "${asignacionId}" contiene ${descripcion} "${clave}", ` +
      'pero no existe en su tabla relacionada.'
    );
  }

  return registro;
}


/* ============================================================================
   JERARQUÍA ORGANIZACIONAL
   ============================================================================ */

/**
 * Devuelve la ruta desde la raíz hasta la estructura solicitada.
 * No permite ciclos, padres inexistentes ni jerarquías de más de 30 niveles.
 */
function obtenerRutaEstructuraDataServidores_(
  estructuraId,
  indiceEstructuras,
  asignacionId
) {
  const idInicial = textoDataServidores_(estructuraId);
  if (!idInicial) return [];

  const rutaInvertida = [];
  const visitados = new Set();
  let idActual = idInicial;

  while (idActual) {
    if (visitados.has(idActual)) {
      throw new Error(
        `La jerarquía de la asignación "${asignacionId}" contiene ` +
        `un ciclo en la estructura "${idActual}".`
      );
    }

    if (rutaInvertida.length >= DATA_SERVIDORES_CONFIG.PROFUNDIDAD_MAXIMA) {
      throw new Error(
        `La jerarquía de la asignación "${asignacionId}" supera ` +
        `${DATA_SERVIDORES_CONFIG.PROFUNDIDAD_MAXIMA} niveles.`
      );
    }

    const actual = indiceEstructuras.get(idActual);

    if (!actual) {
      throw new Error(
        `La jerarquía de la asignación "${asignacionId}" referencia ` +
        `la estructura inexistente "${idActual}".`
      );
    }

    visitados.add(idActual);
    rutaInvertida.push(actual);

    idActual = textoDataServidores_(
      obtenerCampoDataServidores_(actual, 'parent_id')
    );
  }

  return rutaInvertida.reverse();
}


/* ============================================================================
   RESOLUCIÓN DE TELÉFONO PARA ASIGNACIONES
   ============================================================================ */

/**
 * Resuelve el teléfono correspondiente a una asignación.
 *
 * CENTRAL_TELEFONICA:
 *   Se aplica por sede_id, sin restringir a local_id ni estructura_local_id.
 *
 * DIRECTO:
 *   Se aplica según la ubicación específica registrada:
 *   estructura_local_id > local_id > sede_id.
 *
 * OTROS TIPOS:
 *   Se mantiene la resolución por ubicación más específica.
 *
 * No hereda teléfonos por parent_id de estructura_org.
 * Respeta el orden de las asociaciones y evita números duplicados.
 */
function obtenerTelefonoAsignacionDataServidores_(
  relaciones,
  indiceTelefonos,
  indiceEstructurasLocales,
  indiceLocales,
  indiceSedes,
  estructuraLocalId,
  localId,
  sedeId,
  asignacionId
) {
  const coincidencias = [];

  relaciones.forEach(relacion => {
    const relacionId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'id')
    );

    if (!convertirActiveDataServidores_(
      obtenerCampoDataServidores_(relacion, 'active'),
      relacionId
    )) return;

    const telefonoId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'telefono_id')
    );

    const telefono = indiceTelefonos.get(telefonoId);

    if (!telefono) {
      throw new Error(
        `La asociación telefónica "${relacionId}" referencia ` +
        `el teléfono inexistente "${telefonoId}".`
      );
    }

    if (!convertirActiveDataServidores_(
      obtenerCampoDataServidores_(telefono, 'active'),
      telefonoId
    )) return;

    const numero = textoDataServidores_(
      obtenerCampoDataServidores_(telefono, 'numero')
    );

    if (!numero) {
      throw new Error(`El teléfono "${telefonoId}" no tiene número.`);
    }

    const tipoTelefonoId = normalizarEncabezadoDataServidores_(
      obtenerCampoDataServidores_(telefono, 'tipo_telefono_id')
    ).replace(/\s+/g, '_');

    let relacionEstructuraLocalId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'estructura_local_id')
    );

    let relacionLocalId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'local_id')
    );

    let relacionSedeId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'sede_id')
    );

    if (
      !relacionEstructuraLocalId &&
      !relacionLocalId &&
      !relacionSedeId
    ) {
      throw new Error(
        `La asociación telefónica "${relacionId}" no tiene ubicación.`
      );
    }

    /*
     * Validar la relación estructura_local, si está registrada.
     * Esta validación conserva la integridad de la asociación,
     * incluso cuando el teléfono se resolverá por sede.
     */
    if (relacionEstructuraLocalId) {
      const estructuraLocal = indiceEstructurasLocales.get(
        relacionEstructuraLocalId
      );

      if (!estructuraLocal) {
        throw new Error(
          `La asociación telefónica "${relacionId}" referencia ` +
          `estructura_local inexistente "${relacionEstructuraLocalId}".`
        );
      }

      const localDeEstructura = textoDataServidores_(
        obtenerCampoDataServidores_(estructuraLocal, 'local_id')
      );

      const estructuraDeRelacion = textoDataServidores_(
        obtenerCampoDataServidores_(estructuraLocal, 'estructura_id')
      );

      if (!estructuraDeRelacion) {
        throw new Error(
          `La relación estructura_local "${relacionEstructuraLocalId}" ` +
          'no tiene estructura_id.'
        );
      }

      if (
        relacionLocalId &&
        relacionLocalId !== localDeEstructura
      ) {
        throw new Error(
          `La asociación telefónica "${relacionId}" tiene un local ` +
          'que no corresponde a su estructura_local_id.'
        );
      }

      relacionLocalId = localDeEstructura;
    }

    /*
     * Validar local y sede asociados.
     */
    if (relacionLocalId) {
      const localRelacionado = indiceLocales.get(relacionLocalId);

      if (!localRelacionado) {
        throw new Error(
          `La asociación telefónica "${relacionId}" referencia ` +
          `el local inexistente "${relacionLocalId}".`
        );
      }

      const sedeDelLocal = textoDataServidores_(
        obtenerCampoDataServidores_(localRelacionado, 'sede_id')
      );

      if (
        relacionSedeId &&
        sedeDelLocal &&
        relacionSedeId !== sedeDelLocal
      ) {
        throw new Error(
          `La asociación telefónica "${relacionId}" tiene una sede ` +
          'que no corresponde a su local.'
        );
      }

      relacionSedeId = relacionSedeId || sedeDelLocal;
    }

    if (relacionSedeId && !indiceSedes.has(relacionSedeId)) {
      throw new Error(
        `La asociación telefónica "${relacionId}" referencia ` +
        `la sede inexistente "${relacionSedeId}".`
      );
    }

    /*
     * CENTRAL TELEFÓNICA
     *
     * La central se aplica a toda la sede registrada.
     * Las asociaciones a estructuras-local no limitan su alcance.
     */
    if (tipoTelefonoId === 'central_telefonica') {
      if (!relacionSedeId) {
        throw new Error(
          `La asociación telefónica "${relacionId}" de tipo central ` +
          'no tiene sede_id definida.'
        );
      }

      if (relacionSedeId !== sedeId) return;

      coincidencias.push({
        numero,
        nivel: 1,
        orden: Number(
          obtenerCampoDataServidores_(relacion, 'order')
        )
      });

      return;
    }

    /*
     * DIRECTOS Y OTROS TIPOS
     *
     * Mantienen la resolución por ubicación más específica.
     */
    let nivelCoincidencia = 0;

    if (relacionEstructuraLocalId) {
      if (relacionEstructuraLocalId !== estructuraLocalId) return;
      if (relacionLocalId && relacionLocalId !== localId) return;
      if (relacionSedeId && relacionSedeId !== sedeId) return;

      nivelCoincidencia = 3;

    } else if (relacionLocalId) {
      if (relacionLocalId !== localId) return;
      if (relacionSedeId && relacionSedeId !== sedeId) return;

      nivelCoincidencia = 2;

    } else {
      if (relacionSedeId !== sedeId) return;

      nivelCoincidencia = 1;
    }

    const orden = Number(
      obtenerCampoDataServidores_(relacion, 'order')
    );

    coincidencias.push({
      numero,
      nivel: nivelCoincidencia,
      orden: Number.isFinite(orden)
        ? orden
        : Number.MAX_SAFE_INTEGER
    });
  });

  if (!coincidencias.length) return '';

  /*
   * Las centrales se mantienen junto con los directos coincidentes.
   * Para directos y otros tipos, se conserva la selección del nivel
   * de ubicación más específico.
   */
  const centrales = coincidencias.filter(item => item.nivel === 1);
  const noCentrales = coincidencias.filter(item => item.nivel > 1);

  const nivelMaximoNoCentral = noCentrales.length
    ? Math.max(...noCentrales.map(item => item.nivel))
    : 0;

  const telefonosSeleccionados = [
    ...centrales,
    ...noCentrales.filter(item => item.nivel === nivelMaximoNoCentral)
  ];

  return telefonosSeleccionados
    .sort((a, b) => {
      const ordenA = Number.isFinite(a.orden)
        ? a.orden
        : Number.MAX_SAFE_INTEGER;

      const ordenB = Number.isFinite(b.orden)
        ? b.orden
        : Number.MAX_SAFE_INTEGER;

      return ordenA - ordenB;
    })
    .map(item => item.numero)
    .filter((numero, indice, array) => array.indexOf(numero) === indice)
    .join(' / ');
}


/* ============================================================================
   CONFIGURACIÓN DE PUBLICACIÓN
   ============================================================================ */

function obtenerConfiguracionDataServidores_(hojaConfiguracion) {
  const campos = DATA_SERVIDORES_CONFIG.CAMPOS_CONFIGURACION;
  const registros = leerRegistrosDataServidores_(hojaConfiguracion, campos);

  if (registros.length !== 1) {
    throw new Error(
      'La hoja "config servidores" debe contener exactamente ' +
      'un registro de configuración.'
    );
  }

  const configuracion = {};

  campos.forEach(campo => {
    configuracion[campo] = obtenerCampoDataServidores_(registros[0], campo);
  });

  if (estaVacioDataServidores_(configuracion.page)) {
    throw new Error('El campo "page" de "config servidores" no puede estar vacío.');
  }

  return configuracion;
}


/* ============================================================================
   CONSTRUCCIÓN DE DATA SERVIDORES
   ============================================================================ */

function construirRegistrosDataServidores_(ss) {
  const cfg = DATA_SERVIDORES_CONFIG;
  const nombres = cfg.HOJAS_CATALOGOS;

  const hojaPersonas = ss.getSheetByName(cfg.HOJA_PERSONAS);
  const hojaAsignaciones = ss.getSheetByName(cfg.HOJA_ASIGNACIONES);
  const hojaSedes = ss.getSheetByName(nombres.SEDES);
  const hojaLocales = ss.getSheetByName(nombres.LOCALES);
  const hojaEstructuras = ss.getSheetByName(nombres.ESTRUCTURAS);
  const hojaEstructurasLocales = ss.getSheetByName(nombres.ESTRUCTURAS_LOCALES);
  const hojaCargos = ss.getSheetByName(nombres.CARGOS);
  const hojaTelefonos = ss.getSheetByName(nombres.TELEFONOS);
  const hojaTelefonosUbicaciones = ss.getSheetByName(nombres.TELEFONOS_UBICACIONES);
  const hojaConfiguracion = ss.getSheetByName(cfg.HOJA_CONFIGURACION);

  const hojasFaltantes = [
    [cfg.HOJA_PERSONAS, hojaPersonas],
    [cfg.HOJA_ASIGNACIONES, hojaAsignaciones],
    [nombres.SEDES, hojaSedes],
    [nombres.LOCALES, hojaLocales],
    [nombres.ESTRUCTURAS, hojaEstructuras],
    [nombres.ESTRUCTURAS_LOCALES, hojaEstructurasLocales],
    [nombres.CARGOS, hojaCargos],
    [nombres.TELEFONOS, hojaTelefonos],
    [nombres.TELEFONOS_UBICACIONES, hojaTelefonosUbicaciones],
    [cfg.HOJA_CONFIGURACION, hojaConfiguracion]
  ].filter(item => !item[1]).map(item => item[0]);

  if (hojasFaltantes.length) {
    throw new Error(
      `Faltan estas pestañas requeridas: ${hojasFaltantes.join(', ')}.`
    );
  }

  // Leer tablas maestras y catálogos mediante sus encabezados reales.
  const personas = leerRegistrosDataServidores_(
    hojaPersonas,
    ['persona_id', 'nombres', 'apellidos']
  );

  const asignaciones = leerRegistrosDataServidores_(
    hojaAsignaciones,
    [
      'asignacion_id',
      'persona_id',
      'cargo_id',
      'condicion_cargo',
      'anexo',
      'estructura_local_id',
      'local_id',
      'observaciones',
      'active',
      'order'
    ]
  );

  const sedes = leerRegistrosDataServidores_(hojaSedes, ['id', 'name']);

  const locales = leerRegistrosDataServidores_(
    hojaLocales,
    ['id', 'name', 'sede_id']
  );

  const estructuras = leerRegistrosDataServidores_(
    hojaEstructuras,
    ['id', 'name', 'parent_id', 'sede_id']
  );

  const estructurasLocales = leerRegistrosDataServidores_(
    hojaEstructurasLocales,
    ['id', 'estructura_id', 'local_id']
  );

  const cargos = leerRegistrosDataServidores_(hojaCargos, ['id', 'name']);

  const telefonos = leerRegistrosDataServidores_(
    hojaTelefonos,
    ['telefono_id', 'numero', 'tipo_telefono_id', 'active']
  );

  const telefonosUbicaciones = leerRegistrosDataServidores_(
    hojaTelefonosUbicaciones,
    [
      'id',
      'telefono_id',
      'sede_id',
      'local_id',
      'estructura_local_id',
      'aplica_a_anexos',
      'order',
      'active'
    ]
  );

  const configuracion = obtenerConfiguracionDataServidores_(
    hojaConfiguracion
  );

  if (!asignaciones.length) {
    throw new Error(
      'La hoja "asignaciones" no contiene registros. ' +
      'Se conserva la publicación anterior.'
    );
  }

  const indicePersonas = crearIndiceDataServidores_(
    personas.map(persona => ({
      id: obtenerCampoDataServidores_(persona, 'persona_id'),
      nombres: obtenerCampoDataServidores_(persona, 'nombres'),
      apellidos: obtenerCampoDataServidores_(persona, 'apellidos')
    })),
    'personas'
  );

  const indiceSedes = crearIndiceDataServidores_(sedes, 'sede');
  const indiceLocales = crearIndiceDataServidores_(locales, 'locales');
  const indiceEstructuras = crearIndiceDataServidores_(
    estructuras,
    'estructura_org'
  );

  const indiceEstructurasLocales = crearIndiceDataServidores_(
    estructurasLocales,
    'estructura_local'
  );

  const indiceCargos = crearIndiceDataServidores_(cargos, 'cargos');

  // Índice de teléfonos por telefono_id.
  const indiceTelefonos = crearIndiceDataServidores_(
    telefonos.map(telefono => ({
      id: obtenerCampoDataServidores_(telefono, 'telefono_id'),
      numero: obtenerCampoDataServidores_(telefono, 'numero'),
      tipo_telefono_id: obtenerCampoDataServidores_(telefono, 'tipo_telefono_id'),
      active: obtenerCampoDataServidores_(telefono, 'active')
    })),
    'telefonos'
  );

  const idsAsignaciones = new Set();
  const registros = [];
  let profundidadMaxima = 0;

  asignaciones.forEach(asignacion => {
    const asignacionId = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'asignacion_id')
    );

    const personaId = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'persona_id')
    );

    if (!asignacionId) {
      throw new Error('Se encontró una asignación sin asignacion_id.');
    }

    if (idsAsignaciones.has(asignacionId)) {
      throw new Error(`El asignacion_id "${asignacionId}" está duplicado.`);
    }

    idsAsignaciones.add(asignacionId);

    if (!personaId) {
      throw new Error(`La asignación "${asignacionId}" no tiene persona_id.`);
    }

    const persona = indicePersonas.get(personaId);

    if (!persona) {
      throw new Error(
        `La asignación "${asignacionId}" referencia persona_id "${personaId}", ` +
        'que no existe en "personas".'
      );
    }

    const nombresPersona = textoDataServidores_(
      obtenerCampoDataServidores_(persona, 'nombres')
    );

    const apellidosPersona = textoDataServidores_(
      obtenerCampoDataServidores_(persona, 'apellidos')
    );

    if (!nombresPersona || !apellidosPersona) {
      throw new Error(
        `La persona "${personaId}" no tiene nombres y apellidos completos.`
      );
    }

    // Cargo.
    const cargoId = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'cargo_id')
    );

    const cargo = cargoId
      ? exigirReferenciaDataServidores_(
          indiceCargos,
          cargoId,
          'cargo_id',
          asignacionId
        )
      : null;

    // Relación estructura-local.
    const estructuraLocalId = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'estructura_local_id')
    );

    const estructuraLocal = estructuraLocalId
      ? exigirReferenciaDataServidores_(
          indiceEstructurasLocales,
          estructuraLocalId,
          'estructura_local_id',
          asignacionId
        )
      : null;

    let estructura = null;
    let estructuraId = '';

    if (estructuraLocal) {
      estructuraId = textoDataServidores_(
        obtenerCampoDataServidores_(estructuraLocal, 'estructura_id')
      );

      if (!estructuraId) {
        throw new Error(
          `La relación estructura_local "${estructuraLocalId}" de la asignación ` +
          `"${asignacionId}" no tiene estructura_id.`
        );
      }

      estructura = exigirReferenciaDataServidores_(
        indiceEstructuras,
        estructuraId,
        'estructura_id de estructura_local',
        asignacionId
      );
    }

    // Prioridad: local_id de estructura_local; si está vacío,
    // local_id de asignaciones.
    const localIdRelacion = estructuraLocal
      ? textoDataServidores_(
          obtenerCampoDataServidores_(estructuraLocal, 'local_id')
        )
      : '';

    const localIdAsignacion = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'local_id')
    );

    const localId = localIdRelacion || localIdAsignacion;

    const local = localId
      ? exigirReferenciaDataServidores_(
          indiceLocales,
          localId,
          'local_id',
          asignacionId
        )
      : null;

    // Sede: primero la sede del local; si no está definida,
    // la de la estructura.
    const sedeIdLocal = local
      ? textoDataServidores_(
          obtenerCampoDataServidores_(local, 'sede_id')
        )
      : '';

    const sedeIdEstructura = estructura
      ? textoDataServidores_(
          obtenerCampoDataServidores_(estructura, 'sede_id')
        )
      : '';

    const sedeId = sedeIdLocal || sedeIdEstructura;

    const sede = sedeId
      ? exigirReferenciaDataServidores_(
          indiceSedes,
          sedeId,
          'sede_id',
          asignacionId
        )
      : null;

    // Referencia física: estructura_local y, como alternativa, local.
    const referenciaRelacion = estructuraLocal
      ? textoDataServidores_(
          obtenerCampoDataServidores_(estructuraLocal, 'referencia')
        )
      : '';

    const referenciaLocal = local
      ? textoDataServidores_(
          obtenerCampoDataServidores_(local, 'referencia')
        )
      : '';

    const referencia = referenciaRelacion || referenciaLocal;

    // Ruta organizacional.
    const ruta = estructura
      ? obtenerRutaEstructuraDataServidores_(
          estructuraId,
          indiceEstructuras,
          asignacionId
        )
      : [];

    profundidadMaxima = Math.max(profundidadMaxima, ruta.length);

    // Resolver teléfono para la ubicación de la asignación.
    const telefono = obtenerTelefonoAsignacionDataServidores_(
      telefonosUbicaciones,
      indiceTelefonos,
      indiceEstructurasLocales,
      indiceLocales,
      indiceSedes,
      estructuraLocalId,
      localId,
      sedeId,
      asignacionId
    );

    const registro = {
      id: asignacionId,
      page: configuracion.page,
      Nombres: nombresPersona,
      Apellidos: apellidosPersona,
      cargo_id: cargoId,
      Cargo: cargo ? obtenerCampoDataServidores_(cargo, 'name') : '',
      condicion_cargo: obtenerCampoDataServidores_(
        asignacion,
        'condicion_cargo'
      ),
      Sede: sede ? obtenerCampoDataServidores_(sede, 'name') : '',
      estructura_local_id: estructuraLocalId,
      local_id: localId,
      Local: local ? obtenerCampoDataServidores_(local, 'name') : '',
      Referencia: referencia,
      'Órgano / Unidad': ruta
        .map(nodo =>
          textoDataServidores_(
            obtenerCampoDataServidores_(nodo, 'name')
          )
        )
        .filter(Boolean)
        .join(' / '),
      Telefono: telefono,
      Anexo: obtenerCampoDataServidores_(asignacion, 'anexo'),
      group: configuracion.group,
      subgroup: configuracion.subgroup,
      icon: configuracion.icon,
      block: configuracion.block,
      mode: configuracion.mode,
      type: configuracion.type,
      target: configuracion.target,
      order: obtenerCampoDataServidores_(asignacion, 'order'),
      active: convertirActiveDataServidores_(
        obtenerCampoDataServidores_(asignacion, 'active'),
        asignacionId
      )
    };

    ruta.forEach((nodo, indice) => {
      registro[`estructura_nivel_${indice + 1}`] =
        obtenerCampoDataServidores_(nodo, 'name');
    });

    registros.push(registro);
  });

  // Mantener siempre los cuatro niveles del contrato existente.
  // Si alguna ruta tiene mayor profundidad, agregar los niveles faltantes.
  const cabeceras = cfg.CABECERAS_BASE.slice();

  for (let nivel = 5; nivel <= profundidadMaxima; nivel++) {
    cabeceras.push(`estructura_nivel_${nivel}`);
  }

  if (registros.length !== asignaciones.length) {
    throw new Error(
      `Integridad incorrecta: se leyeron ${asignaciones.length} asignaciones ` +
      `y se construyeron ${registros.length} filas.`
    );
  }

  return {
    cabeceras,
    registros,
    cantidadPersonas: personas.length,
    cantidadAsignaciones: asignaciones.length
  };
}


/* ============================================================================
   CONSTRUCCIÓN DE DATA TELEFONOS Y DATA ANEXOS AMBIENTES
   ============================================================================ */

/**
 * Reconstruye las dos salidas telefónicas a partir de sus tablas fuente.
 *
 * data telefonos:
 *   Publica asociaciones telefónicas activas cuyo tipo NO es
 *   CENTRAL_TELEFONICA. La central no se publica como teléfono directo.
 *
 * data anexos ambientes:
 *   Publica únicamente anexos activos vinculados a una asociación activa
 *   con aplica_a_anexos = TRUE. El número se obtiene del teléfono asociado.
 *
 * La resolución de ubicación se realiza aquí, en Apps Script. El frontend
 * recibe filas completas y no debe reconstruir relaciones.
 */
function construirDatosTelefonosYAnexos_(ss) {
  const cfg = DATA_SERVIDORES_CONFIG;
  const nombres = cfg.HOJAS_CATALOGOS;

  const hojaTelefonos = ss.getSheetByName(nombres.TELEFONOS);
  const hojaTelefonosUbicaciones = ss.getSheetByName(nombres.TELEFONOS_UBICACIONES);
  const hojaTiposTelefono = ss.getSheetByName(nombres.TIPOS_TELEFONO);
  const hojaAnexos = ss.getSheetByName(cfg.HOJA_ANEXOS_AMBIENTES);

  const hojaSedes = ss.getSheetByName(nombres.SEDES);
  const hojaLocales = ss.getSheetByName(nombres.LOCALES);
  const hojaEstructuras = ss.getSheetByName(nombres.ESTRUCTURAS);
  const hojaEstructurasLocales = ss.getSheetByName(nombres.ESTRUCTURAS_LOCALES);
  const hojaConfiguracion = ss.getSheetByName(cfg.HOJA_CONFIGURACION);

  const hojasFaltantes = [
    [nombres.TELEFONOS, hojaTelefonos],
    [nombres.TELEFONOS_UBICACIONES, hojaTelefonosUbicaciones],
    [nombres.TIPOS_TELEFONO, hojaTiposTelefono],
    [cfg.HOJA_ANEXOS_AMBIENTES, hojaAnexos],
    [nombres.SEDES, hojaSedes],
    [nombres.LOCALES, hojaLocales],
    [nombres.ESTRUCTURAS, hojaEstructuras],
    [nombres.ESTRUCTURAS_LOCALES, hojaEstructurasLocales],
    [cfg.HOJA_CONFIGURACION, hojaConfiguracion]
  ].filter(item => !item[1]).map(item => item[0]);

  if (hojasFaltantes.length) {
    throw new Error(
      `Faltan estas pestañas requeridas para las salidas telefónicas: ${hojasFaltantes.join(', ')}.`
    );
  }

  const telefonos = leerRegistrosDataServidores_(
    hojaTelefonos,
    ['telefono_id', 'numero', 'tipo_telefono_id', 'active']
  );

  const tiposTelefono = leerRegistrosDataServidores_(
    hojaTiposTelefono,
    ['id', 'nombre', 'active']
  );

  const relaciones = leerRegistrosDataServidores_(
    hojaTelefonosUbicaciones,
    [
      'id',
      'telefono_id',
      'sede_id',
      'local_id',
      'estructura_local_id',
      'aplica_a_anexos',
      'order',
      'active'
    ]
  );

  const anexos = leerRegistrosDataServidores_(
    hojaAnexos,
    [
      'id',
      'telefono_ubicacion_id',
      'ambiente',
      'anexo',
      'order',
      'active'
    ]
  );

  const sedes = leerRegistrosDataServidores_(hojaSedes, ['id', 'name']);
  const locales = leerRegistrosDataServidores_(
    hojaLocales,
    ['id', 'name', 'sede_id']
  );
  const estructuras = leerRegistrosDataServidores_(
    hojaEstructuras,
    ['id', 'name', 'parent_id', 'sede_id']
  );
  const estructurasLocales = leerRegistrosDataServidores_(
    hojaEstructurasLocales,
    ['id', 'estructura_id', 'local_id']
  );
  const configuracion = obtenerConfiguracionDataServidores_(hojaConfiguracion);

  const indiceTelefonos = crearIndiceDataServidores_(
    telefonos.map(telefono => ({
      id: obtenerCampoDataServidores_(telefono, 'telefono_id'),
      numero: obtenerCampoDataServidores_(telefono, 'numero'),
      tipo_telefono_id: obtenerCampoDataServidores_(telefono, 'tipo_telefono_id'),
      active: obtenerCampoDataServidores_(telefono, 'active')
    })),
    'telefonos'
  );

  const indiceTiposTelefono = crearIndiceDataServidores_(
    tiposTelefono,
    'tipo_telefono'
  );
  const indiceRelaciones = crearIndiceDataServidores_(
    relaciones,
    'telefonos_ubicaciones'
  );
  const indiceAnexos = crearIndiceDataServidores_(
    anexos,
    'anexos_ambientes'
  );
  const indiceSedes = crearIndiceDataServidores_(sedes, 'sede');
  const indiceLocales = crearIndiceDataServidores_(locales, 'locales');
  const indiceEstructuras = crearIndiceDataServidores_(
    estructuras,
    'estructura_org'
  );
  const indiceEstructurasLocales = crearIndiceDataServidores_(
    estructurasLocales,
    'estructura_local'
  );

  const ubicacionesResueltas = new Map();

  /*
   * Resolver cada asociación telefónica activa una sola vez.
   * El identificador de la relación es el id de la fila publicada porque
   * un mismo teléfono puede estar asociado a más de una ubicación.
   */
  relaciones.forEach(relacion => {
    const relacionId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'id')
    );

    const relacionActiva = convertirActiveDataServidores_(
      obtenerCampoDataServidores_(relacion, 'active'),
      relacionId
    );

    if (!relacionActiva) return;

    const telefonoId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'telefono_id')
    );
    const telefono = indiceTelefonos.get(telefonoId);

    if (!telefono) {
      throw new Error(
        `La asociación telefónica "${relacionId}" referencia ` +
        `el teléfono inexistente "${telefonoId}".`
      );
    }

    const telefonoActivo = convertirActiveDataServidores_(
      obtenerCampoDataServidores_(telefono, 'active'),
      telefonoId
    );

    if (!telefonoActivo) return;

    const numero = textoDataServidores_(
      obtenerCampoDataServidores_(telefono, 'numero')
    );

    if (!numero) {
      throw new Error(`El teléfono "${telefonoId}" no tiene número.`);
    }

    const tipoTelefonoId = textoDataServidores_(
      obtenerCampoDataServidores_(telefono, 'tipo_telefono_id')
    );
    const tipoTelefono = indiceTiposTelefono.get(tipoTelefonoId);

    if (!tipoTelefono) {
      throw new Error(
        `El teléfono "${telefonoId}" referencia el tipo de teléfono ` +
        `inexistente "${tipoTelefonoId}".`
      );
    }

    const tipoActivo = convertirActiveDataServidores_(
      obtenerCampoDataServidores_(tipoTelefono, 'active'),
      tipoTelefonoId
    );

    if (!tipoActivo) {
      throw new Error(
        `El teléfono activo "${telefonoId}" utiliza el tipo inactivo "${tipoTelefonoId}".`
      );
    }

    const tipoNombre = textoDataServidores_(
      obtenerCampoDataServidores_(tipoTelefono, 'nombre')
    );

    if (!tipoNombre) {
      throw new Error(`El tipo de teléfono "${tipoTelefonoId}" no tiene nombre.`);
    }

    let estructuraLocalId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'estructura_local_id')
    );
    let localId = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'local_id')
    );
    const sedeIdRegistrada = textoDataServidores_(
      obtenerCampoDataServidores_(relacion, 'sede_id')
    );

    let estructuraLocal = null;
    let estructura = null;
    let estructuraId = '';

    if (estructuraLocalId) {
      estructuraLocal = indiceEstructurasLocales.get(estructuraLocalId);

      if (!estructuraLocal) {
        throw new Error(
          `La asociación telefónica "${relacionId}" referencia ` +
          `estructura_local inexistente "${estructuraLocalId}".`
        );
      }

      estructuraId = textoDataServidores_(
        obtenerCampoDataServidores_(estructuraLocal, 'estructura_id')
      );
      if (!estructuraId) {
        throw new Error(
          `La relación estructura_local "${estructuraLocalId}" no tiene estructura_id.`
        );
      }

      estructura = indiceEstructuras.get(estructuraId);
      if (!estructura) {
        throw new Error(
          `La relación estructura_local "${estructuraLocalId}" referencia ` +
          `la estructura_org inexistente "${estructuraId}".`
        );
      }

      const localIdEstructura = textoDataServidores_(
        obtenerCampoDataServidores_(estructuraLocal, 'local_id')
      );

      if (localId && localIdEstructura && localId !== localIdEstructura) {
        throw new Error(
          `La asociación telefónica "${relacionId}" tiene un local_id ` +
          'que no corresponde a su estructura_local_id.'
        );
      }

      // La ubicación física definida en estructura_local tiene prioridad.
      localId = localIdEstructura || localId;
    }

    const local = localId ? indiceLocales.get(localId) : null;

    if (localId && !local) {
      throw new Error(
        `La asociación telefónica "${relacionId}" referencia ` +
        `el local inexistente "${localId}".`
      );
    }

    const sedeIdLocal = local
      ? textoDataServidores_(obtenerCampoDataServidores_(local, 'sede_id'))
      : '';

    if (
      sedeIdRegistrada &&
      sedeIdLocal &&
      sedeIdRegistrada !== sedeIdLocal
    ) {
      throw new Error(
        `La asociación telefónica "${relacionId}" tiene una sede_id ` +
        'que no corresponde a la sede de su local.'
      );
    }

    /*
     * La sede del local tiene prioridad, como en data servidores.
     * Si no hay local, se usa la sede declarada en la asociación; si tampoco
     * existe, se utiliza la sede de la estructura orgánica.
     * No se fuerza concordancia entre sede de estructura y sede física:
     * el modelo tiene casos de estructuras ubicadas en otra sede registral.
     */
    const sedeIdEstructura = estructura
      ? textoDataServidores_(obtenerCampoDataServidores_(estructura, 'sede_id'))
      : '';
    const sedeId = sedeIdLocal || sedeIdRegistrada || sedeIdEstructura;
    const sede = sedeId ? indiceSedes.get(sedeId) : null;

    if (sedeId && !sede) {
      throw new Error(
        `La asociación telefónica "${relacionId}" referencia ` +
        `la sede inexistente "${sedeId}".`
      );
    }

    if (!estructuraLocalId && !localId && !sedeId) {
      throw new Error(
        `La asociación telefónica "${relacionId}" no tiene ubicación.`
      );
    }

    const referenciaEstructuraLocal = estructuraLocal
      ? textoDataServidores_(
          obtenerCampoDataServidores_(estructuraLocal, 'referencia')
        )
      : '';
    const referenciaLocal = local
      ? textoDataServidores_(obtenerCampoDataServidores_(local, 'referencia'))
      : '';

    const ruta = estructura
      ? obtenerRutaEstructuraDataServidores_(
          estructuraId,
          indiceEstructuras,
          relacionId
        )
      : [];

    const nombresRuta = ruta
      .map(nodo => textoDataServidores_(
        obtenerCampoDataServidores_(nodo, 'name')
      ))
      .filter(Boolean);

    const aplicaAAnexos = convertirActiveDataServidores_(
      obtenerCampoDataServidores_(relacion, 'aplica_a_anexos'),
      relacionId
    );

    ubicacionesResueltas.set(relacionId, {
      id: relacionId,
      telefono_id: telefonoId,
      numero,
      tipo_telefono_id: tipoTelefonoId,
      tipo: tipoNombre,
      sede_id: sedeId,
      Sede: sede ? obtenerCampoDataServidores_(sede, 'name') : '',
      estructura_local_id: estructuraLocalId,
      local_id: localId,
      Local: local ? obtenerCampoDataServidores_(local, 'name') : '',
      Referencia: referenciaEstructuraLocal || referenciaLocal,
      'Órgano / Unidad': nombresRuta.join(' / '),
      estructura_nivel_1: nombresRuta[0] || '',
      estructura_nivel_2: nombresRuta[1] || '',
      estructura_nivel_3: nombresRuta[2] || '',
      estructura_nivel_4: nombresRuta[3] || '',
      aplica_a_anexos: aplicaAAnexos,
      order: obtenerCampoDataServidores_(relacion, 'order'),
      active: true
    });
  });

  /* ------------------------------------------------------------------------
     DATA TELEFONOS
     ------------------------------------------------------------------------ */

  const registrosTelefonos = [];

  ubicacionesResueltas.forEach(ubicacion => {
    const tipoIdNormalizado = normalizarEncabezadoDataServidores_(
      ubicacion.tipo_telefono_id
    ).replace(/\s+/g, '_');

    // La central es el número de acceso a anexos; no es teléfono directo.
    if (tipoIdNormalizado === 'central_telefonica') return;

    registrosTelefonos.push({
      id: ubicacion.id,
      page: configuracion.page,
      numero: ubicacion.numero,
      tipo: ubicacion.tipo,
      Sede: ubicacion.Sede,
      estructura_local_id: ubicacion.estructura_local_id,
      local_id: ubicacion.local_id,
      Local: ubicacion.Local,
      Referencia: ubicacion.Referencia,
      'Órgano / Unidad': ubicacion['Órgano / Unidad'],
      estructura_nivel_1: ubicacion.estructura_nivel_1,
      estructura_nivel_2: ubicacion.estructura_nivel_2,
      estructura_nivel_3: ubicacion.estructura_nivel_3,
      estructura_nivel_4: ubicacion.estructura_nivel_4,
      order: ubicacion.order,
      active: ubicacion.active
    });
  });

  const cabecerasTelefonos = [
    'id',
    'page',
    'numero',
    'tipo',
    'Sede',
    'estructura_local_id',
    'local_id',
    'Local',
    'Referencia',
    'Órgano / Unidad',
    'estructura_nivel_1',
    'estructura_nivel_2',
    'estructura_nivel_3',
    'estructura_nivel_4',
    'order',
    'active'
  ];

  /* ------------------------------------------------------------------------
     DATA ANEXOS AMBIENTES
     ------------------------------------------------------------------------ */

  const registrosAnexos = [];

  anexos.forEach(anexo => {
    const anexoId = textoDataServidores_(
      obtenerCampoDataServidores_(anexo, 'id')
    );

    const anexoActivo = convertirActiveDataServidores_(
      obtenerCampoDataServidores_(anexo, 'active'),
      anexoId
    );

    if (!anexoActivo) return;

    const relacionId = textoDataServidores_(
      obtenerCampoDataServidores_(anexo, 'telefono_ubicacion_id')
    );
    const ubicacion = ubicacionesResueltas.get(relacionId);

    if (!ubicacion) {
      // Diferenciar una referencia inexistente de una relación inactiva.
      if (!indiceRelaciones.has(relacionId)) {
        throw new Error(
          `El anexo "${anexoId}" referencia la asociación telefónica ` +
          `inexistente "${relacionId}".`
        );
      }

      throw new Error(
        `El anexo activo "${anexoId}" referencia la asociación "${relacionId}", ` +
        'pero esta asociación o su teléfono están inactivos.'
      );
    }

    if (!ubicacion.aplica_a_anexos) {
      throw new Error(
        `El anexo "${anexoId}" está asociado a "${relacionId}", ` +
        'pero esa ubicación no tiene aplica_a_anexos = TRUE.'
      );
    }

    const ambiente = textoDataServidores_(
      obtenerCampoDataServidores_(anexo, 'ambiente')
    );
    const numeroAnexo = textoDataServidores_(
      obtenerCampoDataServidores_(anexo, 'anexo')
    );

    if (!ambiente || !numeroAnexo) {
      throw new Error(
        `El anexo "${anexoId}" debe tener ambiente y número de anexo.`
      );
    }

    registrosAnexos.push({
      id: anexoId,
      page: configuracion.page,
      numero: ubicacion.numero,
      ambiente,
      Anexo: numeroAnexo,
      Sede: ubicacion.Sede,
      estructura_local_id: ubicacion.estructura_local_id,
      local_id: ubicacion.local_id,
      Local: ubicacion.Local,
      Referencia: ubicacion.Referencia,
      'Órgano / Unidad': ubicacion['Órgano / Unidad'],
      estructura_nivel_1: ubicacion.estructura_nivel_1,
      estructura_nivel_2: ubicacion.estructura_nivel_2,
      estructura_nivel_3: ubicacion.estructura_nivel_3,
      estructura_nivel_4: ubicacion.estructura_nivel_4,
      order: obtenerCampoDataServidores_(anexo, 'order'),
      active: true
    });
  });

  const cabecerasAnexos = [
    'id',
    'page',
    'numero',
    'ambiente',
    'Anexo',
    'Sede',
    'estructura_local_id',
    'local_id',
    'Local',
    'Referencia',
    'Órgano / Unidad',
    'estructura_nivel_1',
    'estructura_nivel_2',
    'estructura_nivel_3',
    'estructura_nivel_4',
    'order',
    'active'
  ];

  return {
    telefonos: {
      cabeceras: cabecerasTelefonos,
      registros: registrosTelefonos
    },
    anexos: {
      cabeceras: cabecerasAnexos,
      registros: registrosAnexos
    }
  };
}


/* ============================================================================
   PUBLICACIÓN SEGURA DE SALIDAS DERIVADAS
   ============================================================================ */

/**
 * Publica una salida derivada en una hoja que debe existir previamente.
 * No crea pestañas ni modifica las tablas fuente.
 */
function publicarDataDerivadaDataServidores_(ss, nombreHoja, resultado) {
  const hoja = ss.getSheetByName(nombreHoja);

  if (!hoja) {
    throw new Error(`No existe la pestaña de salida "${nombreHoja}".`);
  }

  const cabeceras = resultado.cabeceras;
  const registros = resultado.registros;
  const matriz = [cabeceras];

  registros.forEach(registro => {
    matriz.push(cabeceras.map(cabecera => {
      const valor = obtenerCampoDataServidores_(registro, cabecera);
      return valor === null || valor === undefined ? '' : valor;
    }));
  });

  const ultimaFilaAnterior = hoja.getLastRow();
  const ultimaColumnaAnterior = hoja.getLastColumn();
  const filasNecesarias = matriz.length;
  const columnasNecesarias = cabeceras.length;

  if (filasNecesarias > hoja.getMaxRows()) {
    hoja.insertRowsAfter(
      hoja.getMaxRows(),
      filasNecesarias - hoja.getMaxRows()
    );
  }

  if (columnasNecesarias > hoja.getMaxColumns()) {
    hoja.insertColumnsAfter(
      hoja.getMaxColumns(),
      columnasNecesarias - hoja.getMaxColumns()
    );
  }

  hoja.getRange(1, 1, filasNecesarias, columnasNecesarias).setValues(matriz);

  if (ultimaFilaAnterior > filasNecesarias) {
    hoja.getRange(
      filasNecesarias + 1,
      1,
      ultimaFilaAnterior - filasNecesarias,
      Math.max(ultimaColumnaAnterior, columnasNecesarias)
    ).clearContent();
  }

  if (ultimaColumnaAnterior > columnasNecesarias) {
    hoja.getRange(
      1,
      columnasNecesarias + 1,
      Math.max(ultimaFilaAnterior, filasNecesarias),
      ultimaColumnaAnterior - columnasNecesarias
    ).clearContent();
  }
}


/* ============================================================================
   SINCRONIZACIÓN CONJUNTA DE LAS TRES SALIDAS
   ============================================================================ */

function sincronizarDataServidores() {
  const bloqueo = LockService.getScriptLock();

  if (!bloqueo.tryLock(30000)) {
    throw new Error(
      'No se inició la sincronización: ya existe otra ejecución en curso.'
    );
  }

  try {
    const ss = SpreadsheetApp.openById(
      DATA_SERVIDORES_CONFIG.SPREADSHEET_ID
    );

    if (!ss) {
      throw new Error('No se pudo abrir el libro Directorios telefónicos.');
    }

    const nombresDestinos = [
      DATA_SERVIDORES_CONFIG.HOJA_DESTINO,
      DATA_SERVIDORES_CONFIG.HOJA_DESTINO_TELEFONOS,
      DATA_SERVIDORES_CONFIG.HOJA_DESTINO_ANEXOS
    ];

    const hojasDestino = nombresDestinos.map(nombre => ({
      nombre,
      hoja: ss.getSheetByName(nombre)
    }));

    const destinosFaltantes = hojasDestino
      .filter(item => !item.hoja)
      .map(item => item.nombre);

    if (destinosFaltantes.length) {
      throw new Error(
        `Faltan estas hojas de salida: ${destinosFaltantes.join(', ')}. ` +
        'Créelas antes de ejecutar la sincronización.'
      );
    }

    /*
     * Toda la lectura, reconstrucción y validación de las tres salidas
     * ocurre antes de escribir. Si falla una validación, ninguna salida
     * se modifica.
     */
    const resultadoServidores = construirRegistrosDataServidores_(ss);
    const resultadoTelefonosYAnexos = construirDatosTelefonosYAnexos_(ss);

    // Preparar la matriz de data servidores con el mismo contrato actual.
    const matrizServidores = [resultadoServidores.cabeceras];

    resultadoServidores.registros.forEach(registro => {
      matrizServidores.push(resultadoServidores.cabeceras.map(cabecera => {
        const valor = obtenerCampoDataServidores_(registro, cabecera);
        return valor === null || valor === undefined ? '' : valor;
      }));
    });

    const hojaServidores = hojasDestino[0].hoja;
    const ultimaFilaAnterior = hojaServidores.getLastRow();
    const ultimaColumnaAnterior = hojaServidores.getLastColumn();
    const filasNecesarias = matrizServidores.length;
    const columnasNecesarias = resultadoServidores.cabeceras.length;

    if (filasNecesarias > hojaServidores.getMaxRows()) {
      hojaServidores.insertRowsAfter(
        hojaServidores.getMaxRows(),
        filasNecesarias - hojaServidores.getMaxRows()
      );
    }

    if (columnasNecesarias > hojaServidores.getMaxColumns()) {
      hojaServidores.insertColumnsAfter(
        hojaServidores.getMaxColumns(),
        columnasNecesarias - hojaServidores.getMaxColumns()
      );
    }

    // Publicar data servidores con el procedimiento que ya tenía el script.
    hojaServidores
      .getRange(1, 1, filasNecesarias, columnasNecesarias)
      .setValues(matrizServidores);

    if (ultimaFilaAnterior > filasNecesarias) {
      hojaServidores
        .getRange(
          filasNecesarias + 1,
          1,
          ultimaFilaAnterior - filasNecesarias,
          Math.max(ultimaColumnaAnterior, columnasNecesarias)
        )
        .clearContent();
    }

    if (ultimaColumnaAnterior > columnasNecesarias) {
      hojaServidores
        .getRange(
          1,
          columnasNecesarias + 1,
          Math.max(ultimaFilaAnterior, filasNecesarias),
          ultimaColumnaAnterior - columnasNecesarias
        )
        .clearContent();
    }

    // Publicar las dos nuevas salidas.
    publicarDataDerivadaDataServidores_(
      ss,
      DATA_SERVIDORES_CONFIG.HOJA_DESTINO_TELEFONOS,
      resultadoTelefonosYAnexos.telefonos
    );

    publicarDataDerivadaDataServidores_(
      ss,
      DATA_SERVIDORES_CONFIG.HOJA_DESTINO_ANEXOS,
      resultadoTelefonosYAnexos.anexos
    );

    SpreadsheetApp.flush();

    const resumen = {
      personasLeidas: resultadoServidores.cantidadPersonas,
      asignacionesPublicadas: resultadoServidores.cantidadAsignaciones,
      telefonosPublicados: resultadoTelefonosYAnexos.telefonos.registros.length,
      anexosAmbientesPublicados: resultadoTelefonosYAnexos.anexos.registros.length,
      columnasDataServidores: resultadoServidores.cabeceras.length,
      columnasDataTelefonos: resultadoTelefonosYAnexos.telefonos.cabeceras.length,
      columnasDataAnexosAmbientes: resultadoTelefonosYAnexos.anexos.cabeceras.length,
      nivelesJerarquicos: Math.max(
        4,
        ...resultadoServidores.cabeceras.map(cabecera => {
          const coincidencia = cabecera.match(/^estructura_nivel_(\d+)$/i);
          return coincidencia ? Number(coincidencia[1]) : 0;
        })
      )
    };

    Logger.log(
      'Sincronización de las tres salidas completada: ' +
      JSON.stringify(resumen)
    );

    return resumen;

  } finally {
    bloqueo.releaseLock();
  }
}


/* ============================================================================
   DISPARADORES
   ============================================================================ */

/** Sincroniza cuando se edita una tabla fuente, catálogo o configuración. */
function actualizarDataServidoresAlEditar(e) {
  if (!e || !e.range) return;

  const nombreHoja = e.range.getSheet().getName();

  if (!DATA_SERVIDORES_CONFIG.HOJAS_OBSERVADAS.includes(nombreHoja)) {
    return;
  }

  sincronizarDataServidores();
}

/** Sincroniza ante inserción o eliminación estructural de filas/columnas. */
function actualizarDataServidoresAlCambiar(e) {
  if (!e) return;

  const cambiosRelevantes = [
    'INSERT_ROW',
    'REMOVE_ROW',
    'INSERT_COLUMN',
    'REMOVE_COLUMN'
  ];

  if (!cambiosRelevantes.includes(e.changeType)) return;

  sincronizarDataServidores();
}

/**
 * Instala únicamente disparadores por cambios reales en el libro.
 * También elimina el antiguo disparador periódico de cinco minutos,
 * si hubiera quedado instalado de una versión anterior.
 *
 * Para cambios hechos por otra función de Apps Script en este mismo
 * proyecto, esa función debe llamar a sincronizarDataServidores() al terminar.
 * El recálculo de IMPORTRANGE no dispara onEdit/onChange de forma confiable;
 * sin un disparador en el archivo de origen o una revisión periódica, esos
 * cambios requieren una sincronización explícita.
 */
function instalarDisparadoresDataServidores() {
  // Validar y reconstruir primero. Si falla, no se cambian los disparadores.
  const resultado = sincronizarDataServidores();

  const funciones = [
    'actualizarDataServidoresAlEditar',
    'actualizarDataServidoresAlCambiar',
    'actualizarDataServidoresProgramado'
  ];

  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (funciones.includes(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ScriptApp.newTrigger('actualizarDataServidoresAlEditar')
    .forSpreadsheet(ss)
    .onEdit()
    .create();

  ScriptApp.newTrigger('actualizarDataServidoresAlCambiar')
    .forSpreadsheet(ss)
    .onChange()
    .create();

  Logger.log(
    'Disparadores por eventos instalados (sin ejecución periódica). ' +
    'Sincronización inicial: ' + JSON.stringify(resultado)
  );

  return resultado;
}


/* ============================================================================
   PUNTO DE ENTRADA PARA LA BIBLIOTECA DEL GESTOR DE INTRANET
   ============================================================================ */

/**
 * Canoniza la parte de estructura_org que consume la reconstrucción de
 * Información de personal. Se ordena por ID para comparar el espejo aunque
 * las filas estén en distinto orden físico.
 */
function _firmaEstructuraOrgDataServidores_(registros) {
  const ids = new Set();
  const filas = (registros || []).map(registro => {
    const estado = textoDataServidores_(
      obtenerCampoDataServidores_(registro, 'active')
    ).toUpperCase();
    const activo = ['TRUE', '1', 'SI', 'SÍ', 'YES'].includes(estado)
      ? 'TRUE'
      : 'FALSE';

    const fila = [
      textoDataServidores_(obtenerCampoDataServidores_(registro, 'id')),
      textoDataServidores_(obtenerCampoDataServidores_(registro, 'sede_id')),
      textoDataServidores_(obtenerCampoDataServidores_(registro, 'parent_id')),
      textoDataServidores_(obtenerCampoDataServidores_(registro, 'tipo_estructura_id')),
      textoDataServidores_(obtenerCampoDataServidores_(registro, 'name')),
      textoDataServidores_(obtenerCampoDataServidores_(registro, 'order')),
      activo
    ];

    if (!fila[0]) {
      throw new Error('La hoja espejo estructura_org contiene un registro sin ID.');
    }
    if (ids.has(fila[0])) {
      throw new Error('La hoja espejo estructura_org contiene el ID duplicado "' + fila[0] + '".');
    }
    ids.add(fila[0]);
    return fila;
  });

  filas.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify(filas),
    Utilities.Charset.UTF_8
  );

  return {
    recordCount: filas.length,
    sha256: Utilities.base64Encode(digest)
  };
}


/**
 * Espera a que el espejo DIRECTORY.estructura_org refleje la instantánea
 * que el Gestor acaba de leer de MASTER_DATA.estructura_org.
 *
 * No utiliza eventos ni dispara por cambios de IMPORTRANGE: la comprobación
 * ocurre únicamente como parte de la solicitud explícita del Gestor.
 */
function _esperarEspejoEstructuraOrgDataServidores_(ss, esperado) {
  const hoja = ss.getSheetByName(DATA_SERVIDORES_CONFIG.HOJAS_CATALOGOS.ESTRUCTURAS);

  if (!hoja) {
    throw new Error('No existe la pestaña espejo "estructura_org" en Directorios telefónicos.');
  }

  const inicio = Date.now();
  let observado = null;
  let ultimoError = '';

  while (true) {
    try {
      const registros = leerRegistrosDataServidores_(
        hoja,
        ['id', 'sede_id', 'parent_id', 'tipo_estructura_id', 'name', 'order', 'active']
      );
      observado = _firmaEstructuraOrgDataServidores_(registros);

      if (
        observado.recordCount === esperado.recordCount &&
        observado.sha256 === esperado.sha256
      ) {
        return observado;
      }
    } catch (error) {
      ultimoError = String(error && error.message ? error.message : error);
    }

    if (Date.now() - inicio >= DATA_SERVIDORES_CONFIG.MIRROR_WAIT_TIMEOUT_MS) {
      break;
    }

    Utilities.sleep(DATA_SERVIDORES_CONFIG.MIRROR_POLL_INTERVAL_MS);
  }

  const detalleObservado = observado
    ? 'Filas observadas: ' + observado.recordCount + '.'
    : 'No se pudo obtener una lectura válida del espejo.';
  const detalleError = ultimoError ? ' Detalle: ' + ultimoError : '';

  throw new Error(
    'El espejo "estructura_org" de Directorios telefónicos no se actualizó ' +
    'con la última versión de Global parameters dentro de ' +
    DATA_SERVIDORES_CONFIG.MIRROR_WAIT_TIMEOUT_MS / 1000 +
    ' segundos. Filas esperadas: ' + esperado.recordCount + '. ' +
    detalleObservado + detalleError
  );
}


/**
 * Función pública de biblioteca llamada por el Gestor después de confirmar
 * una escritura en MASTER_DATA.estructura_org.
 *
 * Valida el contrato, espera a que el espejo DIRECTORY esté actualizado y,
 * recién entonces, reconstruye las tres salidas derivadas.
 *
 * @param {Object} request Solicitud originada por el CRUD de mantenimiento.
 * @return {{success:boolean, requestId:string, message:string, resumen:Object}}
 */
function sincronizarEstructuraDesdeGlobalParameters(request) {
  if (!request || typeof request !== 'object' || Array.isArray(request)) {
    throw new Error('La solicitud de sincronización de estructura orgánica no es válida.');
  }

  const requestId = textoDataServidores_(request.requestId);
  const operation = textoDataServidores_(request.operation).toUpperCase();
  const operacionesPermitidas = [
    'CREATE',
    'UPDATE',
    'CHANGE_STATUS',
    'DELETE',
    'REORGANIZE'
  ];

  if (!requestId) {
    throw new Error('La solicitud de sincronización no contiene requestId.');
  }
  if (request.origin !== 'GLOBAL_PARAMETERS' ||
      request.source !== 'GESTOR_INTRANET_MANTENIMIENTOS' ||
      request.entity !== 'estructura_org') {
    throw new Error('El origen de la solicitud no está autorizado para sincronizar estructura_org.');
  }
  if (!operacionesPermitidas.includes(operation)) {
    throw new Error('La operación de sincronización "' + operation + '" no está permitida.');
  }

  const esperado = request.expectedStructureSnapshot;
  if (
    !esperado ||
    !Number.isInteger(esperado.recordCount) ||
    esperado.recordCount < 0 ||
    !/^[A-Za-z0-9+/=]{20,}$/.test(String(esperado.sha256 || ''))
  ) {
    throw new Error('La solicitud no contiene una firma válida de la estructura orgánica esperada.');
  }

  const ss = SpreadsheetApp.openById(DATA_SERVIDORES_CONFIG.SPREADSHEET_ID);
  const espejoVerificado = _esperarEspejoEstructuraOrgDataServidores_(ss, esperado);

  const resumen = sincronizarDataServidores();

  const response = {
    success: true,
    requestId: requestId,
    operation: operation,
    espejoVerificado: espejoVerificado,
    resumen: resumen,
    message: 'El espejo estructura_org fue verificado y las tres salidas derivadas se sincronizaron correctamente.'
  };

  Logger.log(
    '[Información de personal] Sincronización solicitada por el Gestor: ' +
    JSON.stringify(response)
  );

  return response;
}

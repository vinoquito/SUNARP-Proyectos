/**
 * ============================================================================
 * CÓDIGO ACTUALIZADO: 10-12-2026
 * Proyecto independiente: Backend/Agente Sunarp
 * Este archivo administra exclusivamente los registros de data agentes sunarp
 * para su consumo por páginas institucionales mediante CSV.
 * No corresponde al módulo Agentes del Gestor de contenidos de intranet.
 * ============================================================================
 */
/**
 * ============================================================================
 * PROYECTO INDEPENDIENTE: REGISTRO DE DATOS DE AGENTES SUNARP
 * ============================================================================
 *
 * Este proyecto NO es el módulo "Agentes Sunarp" que forma parte de las
 * interfaces de los gestores de contenidos.
 *
 * Su responsabilidad es mantener la hoja "data agentes sunarp", que contiene
 * registros de puntos de atención remitidos por el Gestor de contenidos de la
 * intranet. Las páginas web consumen esa hoja mediante publicación CSV.
 *
 * Flujo:
 *   1. Migración única desde la antigua hoja "Agentes Sunarp".
 *   2. En adelante, el Gestor inserta directamente en "data agentes sunarp".
 *   3. Este proyecto completa en los nuevos registros la configuración de
 *      "config agentes", sin volver a copiar ni sincronizar la hoja antigua.
 *
 * No contiene formularios, vistas ni CRUD de agentes.
 * ============================================================================
 */

const AGENTES_SUNARP_CONFIG = Object.freeze({

  HOJA_LEGACY: 'Agentes Sunarp',
  HOJA_DESTINO: 'data agentes sunarp',
  HOJA_CONFIGURACION: 'config agentes',

  HOJAS_AUXILIARES: {
    SEDES: 'sede',
    DEPARTAMENTOS: 'departamentos',
    PROVINCIAS: 'provincias',
    DISTRITOS: 'distritos'
  },

  CAMPOS_CONFIGURACION: [
    'template',
    'section',
    'group',
    'subgroup',
    'block',
    'mode',
    'type',
    'target'
  ],

  CABECERAS_DESTINO: [
    'id',
    'template',
    'section',
    'group',
    'subgroup',
    'block',
    'mode',
    'type',
    'sede_id',
    'sede',
    'nombre',
    'departamento',
    'provincia',
    'distrito_id',
    'distrito',
    'direccion',
    'referencia',
    'url_destination',
    'target',
    'active'
  ]

});


/* ============================================================================
   UTILIDADES GENERALES
   ============================================================================ */


/**
 * Normaliza nombres de campos e identificadores para compararlos.
 */
function normalizarClaveAgentes(valor) {

  return String(valor ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');

}


/**
 * Determina si un valor está vacío.
 */
function estaVacioAgentes(valor) {

  return valor === undefined ||
    valor === null ||
    String(valor).trim() === '';

}


/**
 * Obtiene un campo tolerando mayúsculas, minúsculas y tildes.
 */
function obtenerCampoAgentes(registro, nombres) {

  if (!registro) return '';

  const alternativas = Array.isArray(nombres)
    ? nombres
    : [nombres];

  const claves = Object.keys(registro);

  for (const nombre of alternativas) {

    const buscada = normalizarClaveAgentes(nombre);

    const encontrada = claves.find(clave =>
      normalizarClaveAgentes(clave) === buscada
    );

    if (encontrada !== undefined) {
      return registro[encontrada];
    }

  }

  return '';

}


/**
 * Lee una hoja como registros usando los valores visibles.
 * Así se conservan los ceros iniciales de los códigos UBIGEO.
 */
function leerRegistrosAgentes(hoja) {

  const ultimaFila = hoja.getLastRow();
  const ultimaColumna = hoja.getLastColumn();

  if (ultimaFila < 2 || ultimaColumna === 0) {
    return [];
  }

  const valores = hoja
    .getRange(1, 1, ultimaFila, ultimaColumna)
    .getDisplayValues();

  const cabeceras = valores[0].map(valor =>
    String(valor ?? '').trim()
  );

  return valores.slice(1)
    .map((fila, indice) => {

      const registro = {
        _fila: indice + 2
      };

      cabeceras.forEach((cabecera, index) => {
        if (cabecera) registro[cabecera] = fila[index];
      });

      return registro;

    })
    .filter(registro =>
      cabeceras.some(cabecera =>
        !estaVacioAgentes(registro[cabecera])
      )
    );

}


/**
 * Valida la presencia de los encabezados solicitados.
 */
function validarCabecerasAgentes(hoja, requeridas) {

  const ultimaColumna = hoja.getLastColumn();

  if (ultimaColumna === 0) {
    throw new Error(
      'La hoja "' + hoja.getName() + '" no tiene encabezados.'
    );
  }

  const cabeceras = hoja
    .getRange(1, 1, 1, ultimaColumna)
    .getDisplayValues()[0]
    .map(valor => String(valor ?? '').trim());

  const normalizadas = cabeceras.map(normalizarClaveAgentes);

  const faltantes = requeridas.filter(campo =>
    !normalizadas.includes(normalizarClaveAgentes(campo))
  );

  if (faltantes.length) {
    throw new Error(
      'En la hoja "' + hoja.getName() +
      '" faltan estas columnas: ' + faltantes.join(', ') + '.'
    );
  }

  return cabeceras;

}


/**
 * Verifica que data agentes sunarp use exactamente el contrato acordado.
 */
function validarEstructuraDestinoAgentes(hoja) {

  const ultimaColumna = hoja.getLastColumn();

  if (ultimaColumna !== AGENTES_SUNARP_CONFIG.CABECERAS_DESTINO.length) {
    throw new Error(
      'La hoja "' + AGENTES_SUNARP_CONFIG.HOJA_DESTINO +
      '" debe tener exactamente ' +
      AGENTES_SUNARP_CONFIG.CABECERAS_DESTINO.length +
      ' columnas, en el orden documentado.'
    );
  }

  const cabeceras = hoja
    .getRange(1, 1, 1, ultimaColumna)
    .getDisplayValues()[0]
    .map(valor => String(valor ?? '').trim());

  const esperadas = AGENTES_SUNARP_CONFIG.CABECERAS_DESTINO;

  const coincide = esperadas.every((campo, index) =>
    normalizarClaveAgentes(campo) ===
    normalizarClaveAgentes(cabeceras[index])
  );

  if (!coincide) {
    throw new Error(
      'Los encabezados de "' + AGENTES_SUNARP_CONFIG.HOJA_DESTINO +
      '" no coinciden con el contrato requerido. ' +
      'Se esperaba: ' + esperadas.join(' | ') + '.'
    );
  }

  return cabeceras;

}


/**
 * Convierte el campo active a un booleano real.
 */
function convertirActivoAgentes(valor, descripcion) {

  const normalizado = normalizarClaveAgentes(valor);

  if (['true', '1', 'si', 'sí', 'activo'].includes(normalizado)) {
    return true;
  }

  if (['false', '0', 'no', 'inactivo'].includes(normalizado)) {
    return false;
  }

  throw new Error(
    'El campo "active" tiene un valor no válido en ' +
    descripcion + ': "' + valor + '".'
  );

}


/**
 * Construye un índice por identificador y rechaza IDs duplicados.
 */
function crearIndiceAgentes(registros, nombreHoja) {

  const indice = new Map();

  registros.forEach(registro => {

    const id = obtenerCampoAgentes(registro, 'id');

    if (estaVacioAgentes(id)) return;

    const clave = normalizarClaveAgentes(id);

    if (indice.has(clave)) {
      throw new Error(
        'El ID "' + id + '" está duplicado en la hoja "' +
        nombreHoja + '".'
      );
    }

    indice.set(clave, registro);

  });

  return indice;

}


/**
 * Busca un registro de catálogo por ID.
 */
function obtenerRegistroPorIdAgentes(indice, id, descripcion) {

  if (estaVacioAgentes(id)) {
    throw new Error('Falta el ID de ' + descripcion + '.');
  }

  const registro = indice.get(normalizarClaveAgentes(id));

  if (!registro) {
    throw new Error(
      'No se encontró ' + descripcion + ' con ID "' + id + '".'
    );
  }

  return registro;

}


/* ============================================================================
   CONFIGURACIÓN DE PUBLICACIÓN
   ============================================================================ */


/**
 * Lee la única fila de valores de "config agentes".
 *
 * Estos campos se aplican a cada registro que llega a data agentes sunarp:
 * template, section, group, subgroup, block, mode, type y target.
 */
function obtenerConfiguracionAgentes(hoja) {

  validarCabecerasAgentes(
    hoja,
    AGENTES_SUNARP_CONFIG.CAMPOS_CONFIGURACION
  );

  const registros = leerRegistrosAgentes(hoja);

  if (registros.length !== 1) {
    throw new Error(
      'La hoja "config agentes" debe contener exactamente ' +
      'un registro de configuración.'
    );
  }

  const registro = registros[0];
  const configuracion = {};

  AGENTES_SUNARP_CONFIG.CAMPOS_CONFIGURACION.forEach(campo => {
    configuracion[campo] = obtenerCampoAgentes(registro, campo);
  });

  return configuracion;

}


/* ============================================================================
   MIGRACIÓN FINAL ÚNICA DESDE LA HOJA LEGACY
   ============================================================================ */


/**
 * Reconstruye los nombres geográficos y de sede usando sus claves.
 *
 * sede_id -> sede.id
 * distrito_id -> distritos.id -> provincias.id -> departamentos.id
 */
function reconstruirUbicacionAgente(
  agente,
  indiceSedes,
  indiceDepartamentos,
  indiceProvincias,
  indiceDistritos
) {

  const sedeId = obtenerCampoAgentes(agente, 'sede_id');
  const distritoId = obtenerCampoAgentes(agente, 'distrito_id');

  const sede = obtenerRegistroPorIdAgentes(
    indiceSedes,
    sedeId,
    'la sede del agente de la fila ' + agente._fila
  );

  const distrito = obtenerRegistroPorIdAgentes(
    indiceDistritos,
    distritoId,
    'el distrito del agente de la fila ' + agente._fila
  );

  const provinciaId = obtenerCampoAgentes(
    distrito,
    'id_provincia'
  );

  const provincia = obtenerRegistroPorIdAgentes(
    indiceProvincias,
    provinciaId,
    'la provincia relacionada con el distrito ' + distritoId
  );

  const departamentoId = obtenerCampoAgentes(
    provincia,
    'id_departamento'
  );

  const departamento = obtenerRegistroPorIdAgentes(
    indiceDepartamentos,
    departamentoId,
    'el departamento relacionado con la provincia ' + provinciaId
  );

  return {
    sede: obtenerCampoAgentes(sede, 'name'),
    departamento: obtenerCampoAgentes(departamento, 'name'),
    provincia: obtenerCampoAgentes(provincia, 'name'),
    distrito: obtenerCampoAgentes(distrito, 'name')
  };

}


/**
 * Valida los registros de la antigua hoja "Agentes Sunarp".
 */
function validarAgentesLegacy(registros) {

  const ids = new Set();

  registros.forEach(agente => {

    const id = obtenerCampoAgentes(agente, 'id');

    if (estaVacioAgentes(id)) {
      throw new Error(
        'El registro de la fila ' + agente._fila + ' no tiene ID.'
      );
    }

    const clave = normalizarClaveAgentes(id);

    if (ids.has(clave)) {
      throw new Error(
        'El ID "' + id + '" está duplicado en la hoja "' +
        AGENTES_SUNARP_CONFIG.HOJA_LEGACY + '".'
      );
    }

    ids.add(clave);

    [
      'sede_id',
      'nombre',
      'distrito_id',
      'active'
    ].forEach(campo => {

      if (estaVacioAgentes(obtenerCampoAgentes(agente, campo))) {
        throw new Error(
          'Falta el campo "' + campo + '" en la fila ' +
          agente._fila + ' (ID ' + id + ').'
        );
      }

    });

  });

}


/**
 * MIGRACIÓN FINAL ÚNICA.
 *
 * Ejecutar una sola vez, mientras todavía exista la hoja "Agentes Sunarp".
 * Tras verificar la migración, esa hoja legacy podrá retirarse.
 *
 * Esta función:
 * - conserva sede_id y distrito_id;
 * - reconstruye sede, departamento, provincia y distrito;
 * - incorpora los valores de "config agentes";
 * - transforma active en booleano;
 * - reemplaza el contenido del destino con el conjunto migrado.
 *
 * Esta función NO instala sincronización de la hoja legacy y NO debe volver
 * a ejecutarse después de que el Gestor inserte directamente en el destino.
 */
function migrarAgentesSunarpADataUnaVez() {

  const bloqueo = LockService.getScriptLock();

  if (!bloqueo.tryLock(30000)) {
    throw new Error(
      'No se pudo iniciar la migración: existe otra ejecución.'
    );
  }

  try {

    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (!ss) {
      throw new Error('No se encontró el archivo de Google Sheets.');
    }

    const hojaLegacy = ss.getSheetByName(
      AGENTES_SUNARP_CONFIG.HOJA_LEGACY
    );

    const hojaDestino = ss.getSheetByName(
      AGENTES_SUNARP_CONFIG.HOJA_DESTINO
    );

    const hojaConfiguracion = ss.getSheetByName(
      AGENTES_SUNARP_CONFIG.HOJA_CONFIGURACION
    );

    const auxiliares = AGENTES_SUNARP_CONFIG.HOJAS_AUXILIARES;

    const hojaSedes = ss.getSheetByName(auxiliares.SEDES);
    const hojaDepartamentos = ss.getSheetByName(auxiliares.DEPARTAMENTOS);
    const hojaProvincias = ss.getSheetByName(auxiliares.PROVINCIAS);
    const hojaDistritos = ss.getSheetByName(auxiliares.DISTRITOS);

    if (!hojaLegacy || !hojaDestino || !hojaConfiguracion) {
      throw new Error(
        'Falta alguna hoja principal: Agentes Sunarp, ' +
        'data agentes sunarp o config agentes.'
      );
    }

    if (
      !hojaSedes ||
      !hojaDepartamentos ||
      !hojaProvincias ||
      !hojaDistritos
    ) {
      throw new Error(
        'Falta alguna hoja auxiliar: sede, departamentos, ' +
        'provincias o distritos.'
      );
    }

    validarCabecerasAgentes(hojaLegacy, [
      'id',
      'sede_id',
      'nombre',
      'distrito_id',
      'direccion',
      'referencia',
      'url_destination',
      'active'
    ]);

    validarCabecerasAgentes(hojaSedes, ['id', 'name']);
    validarCabecerasAgentes(hojaDepartamentos, ['id', 'name']);
    validarCabecerasAgentes(
      hojaProvincias,
      ['id', 'name', 'id_departamento']
    );
    validarCabecerasAgentes(
      hojaDistritos,
      ['id', 'name', 'id_provincia']
    );

    const configuracion = obtenerConfiguracionAgentes(hojaConfiguracion);

    const agentes = leerRegistrosAgentes(hojaLegacy);
    const sedes = leerRegistrosAgentes(hojaSedes);
    const departamentos = leerRegistrosAgentes(hojaDepartamentos);
    const provincias = leerRegistrosAgentes(hojaProvincias);
    const distritos = leerRegistrosAgentes(hojaDistritos);

    validarAgentesLegacy(agentes);

    const indiceSedes = crearIndiceAgentes(sedes, auxiliares.SEDES);
    const indiceDepartamentos = crearIndiceAgentes(
      departamentos,
      auxiliares.DEPARTAMENTOS
    );
    const indiceProvincias = crearIndiceAgentes(
      provincias,
      auxiliares.PROVINCIAS
    );
    const indiceDistritos = crearIndiceAgentes(
      distritos,
      auxiliares.DISTRITOS
    );

    const registros = agentes.map(agente => {

      const ubicacion = reconstruirUbicacionAgente(
        agente,
        indiceSedes,
        indiceDepartamentos,
        indiceProvincias,
        indiceDistritos
      );

      return {
        id: obtenerCampoAgentes(agente, 'id'),

        template: configuracion.template,
        section: configuracion.section,
        group: configuracion.group,
        subgroup: configuracion.subgroup,
        block: configuracion.block,
        mode: configuracion.mode,
        type: configuracion.type,

        sede_id: obtenerCampoAgentes(agente, 'sede_id'),
        sede: ubicacion.sede,
        nombre: obtenerCampoAgentes(agente, 'nombre'),
        departamento: ubicacion.departamento,
        provincia: ubicacion.provincia,
        distrito_id: obtenerCampoAgentes(agente, 'distrito_id'),
        distrito: ubicacion.distrito,

        direccion: obtenerCampoAgentes(agente, 'direccion'),
        referencia: obtenerCampoAgentes(agente, 'referencia'),
        url_destination: obtenerCampoAgentes(agente, 'url_destination'),

        target: configuracion.target,

        active: convertirActivoAgentes(
          obtenerCampoAgentes(agente, 'active'),
          'la fila ' + agente._fila +
          ' (ID ' + obtenerCampoAgentes(agente, 'id') + ')'
        )
      };

    });

    const cabeceras = AGENTES_SUNARP_CONFIG.CABECERAS_DESTINO;

    const filas = registros.map(registro =>
      cabeceras.map(cabecera => registro[cabecera] ?? '')
    );

    const columnasNecesarias = cabeceras.length;

    if (hojaDestino.getMaxColumns() < columnasNecesarias) {
      hojaDestino.insertColumnsAfter(
        hojaDestino.getMaxColumns(),
        columnasNecesarias - hojaDestino.getMaxColumns()
      );
    }

    if (hojaDestino.getMaxRows() < filas.length + 1) {
      hojaDestino.insertRowsAfter(
        hojaDestino.getMaxRows(),
        filas.length + 1 - hojaDestino.getMaxRows()
      );
    }

    const filasAnteriores = Math.max(hojaDestino.getLastRow() - 1, 0);
    const filasALimpiar = Math.max(filasAnteriores, filas.length);
    const columnasALimpiar = Math.max(
      hojaDestino.getLastColumn(),
      columnasNecesarias
    );

    hojaDestino
      .getRange(1, 1, 1, columnasNecesarias)
      .setValues([cabeceras]);

    // Retirar encabezados residuales de estructuras anteriores, si existieran.
    if (columnasALimpiar > columnasNecesarias) {
      hojaDestino
        .getRange(
          1,
          columnasNecesarias + 1,
          1,
          columnasALimpiar - columnasNecesarias
        )
        .clearContent();
    }

    if (filasALimpiar > 0) {
      hojaDestino
        .getRange(2, 1, filasALimpiar, columnasALimpiar)
        .clearContent();
    }

    if (filas.length > 0) {
      hojaDestino
        .getRange(2, 1, filas.length, columnasNecesarias)
        .setValues(filas);
    }

    SpreadsheetApp.flush();

    // Sustituye los antiguos disparadores de sincronización por los de
    // aplicación de configuración a nuevas filas del destino.
    instalarDisparadoresConfiguracionAgentesSunarp_();

    Logger.log(
      'Migración única completada. Registros migrados: ' + registros.length
    );

    return {
      success: true,
      migrated: registros.length,
      headers: cabeceras
    };

  } finally {
    bloqueo.releaseLock();
  }

}


/* ============================================================================
   APLICACIÓN DE CONFIGURACIÓN A LOS REGISTROS NUEVOS
   ============================================================================ */


/**
 * Completa exclusivamente los campos de configuración que estén vacíos.
 *
 * No crea, elimina, sincroniza ni reemplaza registros de agentes.
 * Los datos propios del registro (incluidos sede_id y distrito_id) no se
 * modifican. Si el Gestor ya incluyó un campo de configuración, se conserva.
 */
function procesarConfiguracionAgentesSunarpPendiente() {

  const bloqueo = LockService.getScriptLock();

  if (!bloqueo.tryLock(20000)) {
    return {
      success: false,
      message: 'Hay otra ejecución en curso.'
    };
  }

  try {

    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (!ss) {
      throw new Error('No se encontró el archivo de Google Sheets.');
    }

    const hojaDestino = ss.getSheetByName(
      AGENTES_SUNARP_CONFIG.HOJA_DESTINO
    );

    const hojaConfiguracion = ss.getSheetByName(
      AGENTES_SUNARP_CONFIG.HOJA_CONFIGURACION
    );

    if (!hojaDestino || !hojaConfiguracion) {
      throw new Error(
        'No se encontró data agentes sunarp o config agentes.'
      );
    }

    const cabeceras = validarEstructuraDestinoAgentes(hojaDestino);
    const configuracion = obtenerConfiguracionAgentes(hojaConfiguracion);

    const ultimaFila = hojaDestino.getLastRow();

    if (ultimaFila < 2) {
      return {
        success: true,
        processed: 0,
        message: 'No hay registros pendientes.'
      };
    }

    const indices = {};

    cabeceras.forEach((campo, index) => {
      indices[campo] = index;
    });

    const filas = hojaDestino
      .getRange(
        2,
        1,
        ultimaFila - 1,
        cabeceras.length
      )
      .getValues();

    const campos = AGENTES_SUNARP_CONFIG.CAMPOS_CONFIGURACION;
    const columnasModificadas = new Set();
    let registrosCompletados = 0;

    filas.forEach((fila, indiceFila) => {

      const id = fila[indices.id];

      if (estaVacioAgentes(id)) return;

      let modificada = false;

      campos.forEach(campo => {

        const indice = indices[campo];
        const valorActual = fila[indice];
        const valorConfigurado = configuracion[campo];

        if (
          estaVacioAgentes(valorActual) &&
          !estaVacioAgentes(valorConfigurado)
        ) {
          fila[indice] = valorConfigurado;
          columnasModificadas.add(indice);
          modificada = true;
        }

      });

      // Normalizar también active en las filas que inserta directamente el Gestor.
      const indiceActivo = indices.active;
      const valorActivo = fila[indiceActivo];

      if (
        !estaVacioAgentes(valorActivo) &&
        typeof valorActivo !== 'boolean'
      ) {
        fila[indiceActivo] = convertirActivoAgentes(
          valorActivo,
          'la fila ' + (indiceFila + 2) +
          ' (ID ' + id + ')'
        );
        columnasModificadas.add(indiceActivo);
        modificada = true;
      }

      if (modificada) registrosCompletados++;

    });

    // Escribir solamente las columnas de configuración que tuvieron cambios.
    columnasModificadas.forEach(indice => {

      const valores = filas.map(fila => [fila[indice]]);

      hojaDestino
        .getRange(2, indice + 1, valores.length, 1)
        .setValues(valores);

    });

    if (registrosCompletados > 0) {
      SpreadsheetApp.flush();
    }

    Logger.log(
      'Registros con configuración completada: ' + registrosCompletados
    );

    return {
      success: true,
      processed: registrosCompletados
    };

  } finally {
    bloqueo.releaseLock();
  }

}


/**
 * Atiende ediciones manuales en data agentes sunarp.
 *
 * Las escrituras hechas por otro Apps Script no disparan onEdit; por eso
 * también existe el verificador periódico de registros pendientes.
 */
function procesarConfiguracionAgentesSunarpAlEditar(e) {

  if (!e || !e.range) return;

  const hoja = e.range.getSheet();

  if (
    hoja.getName() !== AGENTES_SUNARP_CONFIG.HOJA_DESTINO ||
    e.range.getLastRow() < 2
  ) {
    return;
  }

  procesarConfiguracionAgentesSunarpPendiente();

}


/**
 * Busca registros nuevos insertados programáticamente por el Gestor.
 *
 * Se ejecuta cada minuto y solo completa campos de config agentes que estén
 * vacíos. No vuelve a leer la antigua hoja "Agentes Sunarp".
 */
function verificarConfiguracionAgentesSunarpPendiente() {

  return procesarConfiguracionAgentesSunarpPendiente();

}


/**
 * Instala los disparadores de enriquecimiento del destino y elimina los
 * disparadores antiguos de sincronización de la hoja legacy.
 *
 * La migración única llama internamente a esta función al finalizar.
 */
function instalarDisparadoresConfiguracionAgentesSunarp_() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error(
      'No se pudo acceder al archivo de Google Sheets activo.'
    );
  }

  const funcionesObsoletas = [
    'actualizarDataAgentesSunarpAlEditar',
    'actualizarDataAgentesSunarpAlCambiar',
    'verificarCambiosAgentesSunarp',
    'sincronizarDataAgentesSunarp'
  ];

  const funcionesNuevas = [
    'procesarConfiguracionAgentesSunarpAlEditar',
    'verificarConfiguracionAgentesSunarpPendiente'
  ];

  const funcionesAdministradas = funcionesObsoletas.concat(funcionesNuevas);

  ScriptApp.getProjectTriggers().forEach(trigger => {

    if (funcionesAdministradas.includes(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
    }

  });

  ScriptApp
    .newTrigger('procesarConfiguracionAgentesSunarpAlEditar')
    .forSpreadsheet(ss)
    .onEdit()
    .create();

  ScriptApp
    .newTrigger('verificarConfiguracionAgentesSunarpPendiente')
    .timeBased()
    .everyMinutes(1)
    .create();

  Logger.log(
    'Disparadores de configuración de data agentes sunarp instalados.'
  );

}


/**
 * Función pública para reinstalar los disparadores si fuera necesario.
 * No ejecuta migraciones ni modifica los registros existentes.
 */
function instalarDisparadoresConfiguracionAgentesSunarp() {

  instalarDisparadoresConfiguracionAgentesSunarp_();

  return {
    success: true,
    message: 'Disparadores de configuración instalados.'
  };

}

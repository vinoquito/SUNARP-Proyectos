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
   MIGRACIÓN FINAL ÚNICA DE CLAVES
   ============================================================================ */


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
      'distrito_id'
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
/**
 * MIGRACIÓN FINAL ÚNICA DE CLAVES.
 *
 * La hoja "data agentes sunarp" ya contiene los registros, nombres,
 * direcciones, referencias, enlaces y estado.
 *
 * Esta migración NO reconstruye nombres ni consulta catálogos.
 * Únicamente empareja los registros por id y copia sede_id y distrito_id
 * desde la hoja antigua "Agentes Sunarp" hacia las columnas equivalentes
 * de "data agentes sunarp".
 *
 * No inserta ni elimina registros, no limpia filas, no modifica encabezados
 * y no escribe en ninguna otra columna del destino.
 *
 * Los IDs de la hoja antigua que no tengan una fila equivalente en el
 * destino se informan en el registro de ejecución y se dejan sin insertar.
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

    if (!hojaLegacy || !hojaDestino) {
      throw new Error(
        'No se encontró la hoja Agentes Sunarp o data agentes sunarp.'
      );
    }

    // Validar únicamente las claves que se van a transferir desde el origen.
    const cabecerasLegacy = validarCabecerasAgentes(hojaLegacy, [
      'id',
      'sede_id',
      'distrito_id'
    ]);

    // El destino debe conservar el contrato de 20 columnas ya acordado.
    const cabecerasDestino = validarEstructuraDestinoAgentes(hojaDestino);

    const agentesLegacy = leerRegistrosAgentes(hojaLegacy);
    validarAgentesLegacy(agentesLegacy);

    if (!agentesLegacy.length) {
      throw new Error(
        'La hoja Agentes Sunarp no contiene registros para migrar.'
      );
    }

    const indicesLegacy = {};
    cabecerasLegacy.forEach((campo, index) => {
      indicesLegacy[normalizarClaveAgentes(campo)] = index;
    });

    const indiceSedeDestino = cabecerasDestino.findIndex(campo =>
      normalizarClaveAgentes(campo) === 'sede_id'
    );

    const indiceDistritoDestino = cabecerasDestino.findIndex(campo =>
      normalizarClaveAgentes(campo) === 'distrito_id'
    );

    const indiceIdDestino = cabecerasDestino.findIndex(campo =>
      normalizarClaveAgentes(campo) === 'id'
    );

    const mapaLegacy = new Map();

    agentesLegacy.forEach(registro => {
      const id = normalizarClaveAgentes(
        obtenerCampoAgentes(registro, 'id')
      );

      mapaLegacy.set(id, {
        sede_id: String(obtenerCampoAgentes(registro, 'sede_id')).trim(),
        distrito_id: String(obtenerCampoAgentes(registro, 'distrito_id')).trim()
      });
    });

    const ultimaFilaDestino = hojaDestino.getLastRow();

    if (ultimaFilaDestino < 2) {
      throw new Error(
        'La hoja data agentes sunarp no contiene registros de destino.'
      );
    }

    const filasDestino = hojaDestino
      .getRange(
        2,
        1,
        ultimaFilaDestino - 1,
        cabecerasDestino.length
      )
      .getDisplayValues();

    const idsDestino = new Set();
    const sedeValues = filasDestino.map(fila => [
      fila[indiceSedeDestino]
    ]);
    const distritoValues = filasDestino.map(fila => [
      fila[indiceDistritoDestino]
    ]);

    const idsEncontrados = new Set();
    let registrosActualizados = 0;

    filasDestino.forEach((fila, indiceFila) => {

      const idDestino = String(fila[indiceIdDestino] ?? '').trim();

      if (!idDestino) return;

      const clave = normalizarClaveAgentes(idDestino);

      if (idsDestino.has(clave)) {
        throw new Error(
          'El ID "' + idDestino +
          '" está duplicado en data agentes sunarp.'
        );
      }

      idsDestino.add(clave);

      const claves = mapaLegacy.get(clave);

      if (!claves) return;

      sedeValues[indiceFila][0] = claves.sede_id;
      distritoValues[indiceFila][0] = claves.distrito_id;

      idsEncontrados.add(clave);
      registrosActualizados++;

    });

    if (!registrosActualizados) {
      throw new Error(
        'No se encontró ningún ID coincidente entre Agentes Sunarp ' +
        'y data agentes sunarp. No se modificó el destino.'
      );
    }

    // Escribir únicamente las dos columnas solicitadas.
    hojaDestino
      .getRange(
        2,
        indiceSedeDestino + 1,
        sedeValues.length,
        1
      )
      .setValues(sedeValues);

    hojaDestino
      .getRange(
        2,
        indiceDistritoDestino + 1,
        distritoValues.length,
        1
      )
      .setValues(distritoValues);

    SpreadsheetApp.flush();

    // Retirar los antiguos disparadores de sincronización y activar
    // el procesamiento de config agentes para registros nuevos.
    instalarDisparadoresConfiguracionAgentesSunarp_();

    const idsSinDestino = agentesLegacy
      .filter(registro => !idsEncontrados.has(
        normalizarClaveAgentes(
          obtenerCampoAgentes(registro, 'id')
        )
      ))
      .map(registro => obtenerCampoAgentes(registro, 'id'));

    Logger.log(
      'Migración de claves completada. ' +
      'Registros actualizados: ' + registrosActualizados + '.'
    );

    if (idsSinDestino.length) {
      Logger.log(
        'IDs existentes en Agentes Sunarp sin fila equivalente en ' +
        'data agentes sunarp (no se insertaron): ' +
        idsSinDestino.join(', ') + '.'
      );
    }

    return {
      success: true,
      updated: registrosActualizados,
      legacyRecords: agentesLegacy.length,
      unmatchedIds: idsSinDestino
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

/**
 * Backend/Agente Sunarp
 *
 * Responsabilidad:
 * Aplicar los valores de "config agentes" a un registro recién insertado
 * en "data agentes sunarp".
 *
 * El proyecto emisor debe llamar a:
 *   aplicarConfiguracionAgenteSunarp(id)
 *
 * después de insertar el registro. No se utilizan disparadores ni revisiones
 * periódicas. La migración histórica de claves ya fue ejecutada y no forma
 * parte de este flujo.
 */

const AGENTES_SUNARP = Object.freeze({
  ID_HOJA_CALCULO: '1bMMjklKWjHAM8GfWPFLYmOxz-B20lbsyzeOuOabRh-0',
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
  ],

  DISPARADORES_ANTERIORES: [
    'actualizarDataAgentesSunarpAlEditar',
    'actualizarDataAgentesSunarpAlCambiar',
    'verificarCambiosAgentesSunarp',
    'sincronizarDataAgentesSunarp',
    'procesarConfiguracionAgentesSunarpAlEditar',
    'verificarConfiguracionAgentesSunarpPendiente'
  ]
});


function normalizarClaveAgente_(valor) {
  return String(valor == null ? '' : valor)
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}


function estaVacioAgente_(valor) {
  return valor === undefined ||
    valor === null ||
    String(valor).trim() === '';
}


function obtenerIndicesDestinoAgentes_(hoja) {
  const cantidadColumnas = hoja.getLastColumn();
  const esperadas = AGENTES_SUNARP.CABECERAS_DESTINO;

  if (cantidadColumnas !== esperadas.length) {
    throw new Error(
      'data agentes sunarp debe tener exactamente ' +
      esperadas.length + ' columnas.'
    );
  }

  const cabeceras = hoja
    .getRange(1, 1, 1, cantidadColumnas)
    .getDisplayValues()[0]
    .map(valor => normalizarClaveAgente_(valor));

  const coincide = esperadas.every((campo, indice) =>
    cabeceras[indice] === normalizarClaveAgente_(campo)
  );

  if (!coincide) {
    throw new Error(
      'Los encabezados de data agentes sunarp no coinciden con el contrato establecido.'
    );
  }

  const indices = {};
  esperadas.forEach((campo, indice) => {
    indices[campo] = indice;
  });

  return indices;
}


function obtenerConfiguracionAgentes_() {
  const ss = SpreadsheetApp.openById(AGENTES_SUNARP.ID_HOJA_CALCULO);
  const hoja = ss.getSheetByName(AGENTES_SUNARP.HOJA_CONFIGURACION);

  if (!hoja) {
    throw new Error('No existe la hoja config agentes.');
  }

  const valores = hoja.getDataRange().getDisplayValues();

  if (valores.length < 2) {
    throw new Error('config agentes no contiene una fila de configuración.');
  }

  const indicesCabecera = {};
  const cabeceras = valores[0].map(normalizarClaveAgente_);

  AGENTES_SUNARP.CAMPOS_CONFIGURACION.forEach(campo => {
    const indice = cabeceras.indexOf(normalizarClaveAgente_(campo));

    if (indice === -1) {
      throw new Error(
        'Falta la columna "' + campo + '" en config agentes.'
      );
    }

    indicesCabecera[campo] = indice;
  });

  const registros = valores.slice(1).filter(fila =>
    fila.some(valor => !estaVacioAgente_(valor))
  );

  if (registros.length !== 1) {
    throw new Error(
      'config agentes debe contener exactamente una fila de configuración.'
    );
  }

  const fila = registros[0];
  const configuracion = {};

  AGENTES_SUNARP.CAMPOS_CONFIGURACION.forEach(campo => {
    configuracion[campo] = fila[indicesCabecera[campo]];
  });

  return configuracion;
}


/**
 * Completa la configuración de un único registro.
 *
 * Debe invocarse desde el proyecto que inserta el registro, inmediatamente
 * después de escribirlo en data agentes sunarp.
 *
 * Solo escribe los campos de configuración que estén vacíos. No modifica
 * los demás datos del agente ni crea, elimina o mueve filas.
 *
 * @param {string} id Identificador del registro recién insertado.
 * @return {{success:boolean, id:string, updatedFields:string[]}}
 */
function aplicarConfiguracionAgenteSunarp(id) {
  const idBuscado = String(id == null ? '' : id).trim();

  if (!idBuscado) {
    throw new Error('Debes indicar el ID del agente.');
  }

  const ss = SpreadsheetApp.openById(AGENTES_SUNARP.ID_HOJA_CALCULO);
  const hoja = ss.getSheetByName(AGENTES_SUNARP.HOJA_DESTINO);

  if (!hoja) {
    throw new Error('No existe la hoja data agentes sunarp.');
  }

  const indices = obtenerIndicesDestinoAgentes_(hoja);
  const ultimaFila = hoja.getLastRow();

  if (ultimaFila < 2) {
    throw new Error('data agentes sunarp no contiene registros.');
  }

  const ids = hoja
    .getRange(2, indices.id + 1, ultimaFila - 1, 1)
    .getDisplayValues()
    .flat()
    .map(valor => String(valor).trim());

  const coincidencias = [];

  ids.forEach((valor, indice) => {
    if (valor === idBuscado) coincidencias.push(indice + 2);
  });

  if (coincidencias.length === 0) {
    throw new Error(
      'No se encontró el ID "' + idBuscado + '" en data agentes sunarp.'
    );
  }

  if (coincidencias.length > 1) {
    throw new Error(
      'El ID "' + idBuscado + '" está duplicado en data agentes sunarp.'
    );
  }

  const fila = coincidencias[0];
  const valoresActuales = hoja
    .getRange(fila, 1, 1, AGENTES_SUNARP.CABECERAS_DESTINO.length)
    .getValues()[0];

  const configuracion = obtenerConfiguracionAgentes_();
  const camposActualizados = [];

  AGENTES_SUNARP.CAMPOS_CONFIGURACION.forEach(campo => {
    const indice = indices[campo];
    const valorActual = valoresActuales[indice];
    const valorConfigurado = configuracion[campo];

    if (
      estaVacioAgente_(valorActual) &&
      !estaVacioAgente_(valorConfigurado)
    ) {
      hoja.getRange(fila, indice + 1).setValue(valorConfigurado);
      camposActualizados.push(campo);
    }
  });

  SpreadsheetApp.flush();

  return {
    success: true,
    id: idBuscado,
    updatedFields: camposActualizados
  };
}


/**
 * Limpieza de la implementación anterior.
 *
 * Ejecutar una sola vez para retirar los disparadores de edición y el
 * disparador periódico que instalaba la revisión cada minuto.
 */
function retirarDisparadoresAgentesSunarpObsoletos() {
  const funciones = new Set(
    AGENTES_SUNARP.DISPARADORES_ANTERIORES
  );

  let eliminados = 0;

  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (funciones.has(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
      eliminados++;
    }
  });

  Logger.log('Disparadores anteriores retirados: ' + eliminados);

  return {
    success: true,
    removed: eliminados
  };
}

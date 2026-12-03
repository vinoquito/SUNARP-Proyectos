/**
 * SINCRONIZACIÓN DE CUMPLEAÑOS Y AÑOS DE SERVICIO
 *
 * Fuentes:
 *   personas
 *   asignaciones
 *   servidores datos personales
 *
 * Relaciones:
 *   asignaciones.persona_id -> personas.persona_id
 *   servidores datos personales.servidor_id -> personas.persona_id
 *
 * Salidas independientes:
 *   data cumpleaños  (page: cumpleanios)
 *   data años servicio (page: anios-servicios)
 *
 * Requiere los auxiliares comunes definidos en Código.js:
 *   leerRegistrosDataServidores_()
 *   obtenerCampoDataServidores_()
 *   textoDataServidores_()
 *   normalizarEncabezadoDataServidores_()
 *   convertirActiveDataServidores_()
 */

const DATA_EVENTOS_PERSONAL_CONFIG = Object.freeze({
  TIME_ZONE: 'America/Lima',

  HOJA_PERSONAS: 'personas',
  HOJA_ASIGNACIONES: 'asignaciones',
  HOJA_DATOS_PERSONALES: 'servidores datos personales',

  HOJA_CUMPLEANIOS: 'data cumpleaños',
  HOJA_ANIOS_SERVICIO: 'data años servicio',

  PAGE_CUMPLEANIOS: 'cumpleanios',
  PAGE_ANIOS_SERVICIO: 'anios-servicios',

  BLOCK: 'content',
  MODE: 'collection',
  TYPE_CUMPLEANIOS: 'card-persona-cumpleanios',
  TYPE_ANIOS_SERVICIO: 'card-persona-anios-servicio',

  GROUP_HOY: 'hoy',
  GROUP_PROXIMOS: 'próximos',
  GROUP_RECIENTES: 'recientes',

  // Ventanas inclusivas, sin contar el día de hoy.
  DIAS_PROXIMOS: 7,
  DIAS_RECIENTES: 7,

  // El disparador diario se programa dentro de esta hora local.
  HORA_DISPARADOR: 1,

  CABECERAS_NUEVAS_DESTINO: [
    'correo_institucional',
    'anio_evento',
    'Cargo',
    'Sede',
    'Órgano / Unidad'
  ],

  CABECERAS_COMUNES_DESTINO: [
    'page',
    'group',
    'subgroup',
    'icon',
    'block',
    'mode',
    'type',
    'image_name',
    'image_id',
    'url_destination',
    'target',
    'order',
    'state',
    'Nombres',
    'Apellidos',
    'correo_institucional',
    'dia',
    'mes',
    'anio_evento',
    'Cargo',
    'Sede',
    'Órgano / Unidad'
  ]
});


/* ============================================================================
   FECHAS Y CLASIFICACIÓN DE EVENTOS
   ============================================================================ */

/**
 * Convierte fechas de Sheets (Date) o texto en componentes de calendario.
 * Para texto admite yyyy-MM-dd y dd/MM/yyyy o dd-MM-yyyy.
 */
function _fechaPartesEventosPersonal_(valor, campo, registroId) {
  if (valor === null || valor === undefined || String(valor).trim() === '') {
    return null;
  }

  let anio;
  let mes;
  let dia;

  if (valor instanceof Date && !isNaN(valor.getTime())) {
    const iso = Utilities.formatDate(
      valor,
      DATA_EVENTOS_PERSONAL_CONFIG.TIME_ZONE,
      'yyyy-MM-dd'
    );
    const partes = iso.split('-').map(Number);
    anio = partes[0];
    mes = partes[1];
    dia = partes[2];
  } else {
    const texto = String(valor).trim();
    let coincidencia = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/);

    if (coincidencia) {
      anio = Number(coincidencia[1]);
      mes = Number(coincidencia[2]);
      dia = Number(coincidencia[3]);
    } else {
      coincidencia = texto.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
      if (coincidencia) {
        dia = Number(coincidencia[1]);
        mes = Number(coincidencia[2]);
        anio = Number(coincidencia[3]);
      }
    }
  }

  const fecha = new Date(Date.UTC(anio, mes - 1, dia));

  if (
    !anio || !mes || !dia ||
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() + 1 !== mes ||
    fecha.getUTCDate() !== dia
  ) {
    throw new Error(
      'La fecha "' + campo + '" del registro "' + registroId +
      '" no es válida: "' + valor + '".'
    );
  }

  return { anio, mes, dia };
}


function _fechaHoyEventosPersonal_() {
  const iso = Utilities.formatDate(
    new Date(),
    DATA_EVENTOS_PERSONAL_CONFIG.TIME_ZONE,
    'yyyy-MM-dd'
  );
  const partes = iso.split('-').map(Number);

  return {
    anio: partes[0],
    mes: partes[1],
    dia: partes[2],
    stamp: Date.UTC(partes[0], partes[1] - 1, partes[2])
  };
}


function _esBisiestoEventosPersonal_(anio) {
  return anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0);
}


/**
 * Devuelve el día efectivo de la ocurrencia anual.
 * El 29 de febrero se muestra el 28 en años no bisiestos.
 */
function _diaAniversarioEventosPersonal_(mes, dia, anio) {
  return mes === 2 && dia === 29 && !_esBisiestoEventosPersonal_(anio)
    ? 28
    : dia;
}


/**
 * En años no bisiestos, los aniversarios del 29 de febrero se consideran
 * el 28 de febrero. Se aplica la misma regla a cumpleaños y servicios.
 */
function _stampAniversarioEventosPersonal_(mes, dia, anio) {
  let diaEvento = dia;

  if (mes === 2 && dia === 29 && !_esBisiestoEventosPersonal_(anio)) {
    diaEvento = 28;
  }

  return Date.UTC(anio, mes - 1, diaEvento);
}


/**
 * Clasifica el evento respecto de hoy y devuelve el año del aniversario.
 * "próximos" y "recientes" utilizan las ventanas configuradas arriba.
 */
function _clasificarEventoPersonal_(mes, dia, hoy) {
  const cfg = DATA_EVENTOS_PERSONAL_CONFIG;
  const diaMs = 24 * 60 * 60 * 1000;

  const ocurrenciaAnual = _stampAniversarioEventosPersonal_(
    mes,
    dia,
    hoy.anio
  );

  const siguiente = ocurrenciaAnual >= hoy.stamp
    ? ocurrenciaAnual
    : _stampAniversarioEventosPersonal_(mes, dia, hoy.anio + 1);

  const anterior = ocurrenciaAnual <= hoy.stamp
    ? ocurrenciaAnual
    : _stampAniversarioEventosPersonal_(mes, dia, hoy.anio - 1);

  const diasHasta = Math.round((siguiente - hoy.stamp) / diaMs);
  const diasDesde = Math.round((hoy.stamp - anterior) / diaMs);

  if (diasHasta === 0) {
    return {
      group: cfg.GROUP_HOY,
      distancia: 0,
      anioEvento: new Date(siguiente).getUTCFullYear()
    };
  }

  if (diasHasta >= 1 && diasHasta <= cfg.DIAS_PROXIMOS) {
    return {
      group: cfg.GROUP_PROXIMOS,
      distancia: diasHasta,
      anioEvento: new Date(siguiente).getUTCFullYear()
    };
  }

  if (diasDesde >= 1 && diasDesde <= cfg.DIAS_RECIENTES) {
    return {
      group: cfg.GROUP_RECIENTES,
      distancia: diasDesde,
      anioEvento: new Date(anterior).getUTCFullYear()
    };
  }

  return null;
}


/* ============================================================================
   LECTURA Y VALIDACIÓN DE LAS FUENTES
   ============================================================================ */

function _leerFuentesEventosPersonal_(ss) {
  const cfg = DATA_EVENTOS_PERSONAL_CONFIG;
  const nombres = [
    cfg.HOJA_PERSONAS,
    cfg.HOJA_ASIGNACIONES,
    cfg.HOJA_DATOS_PERSONALES
  ];

  const hojas = {};
  nombres.forEach(nombre => {
    hojas[nombre] = ss.getSheetByName(nombre);
  });

  const faltantes = nombres.filter(nombre => !hojas[nombre]);
  if (faltantes.length) {
    throw new Error(
      'Faltan estas pestañas fuente: ' + faltantes.join(', ') + '.'
    );
  }

  const personas = leerRegistrosDataServidores_(
    hojas[cfg.HOJA_PERSONAS],
    ['persona_id', 'nombres', 'apellidos', 'correo_institucional']
  );

  const asignaciones = leerRegistrosDataServidores_(
    hojas[cfg.HOJA_ASIGNACIONES],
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

  const datosPersonales = leerRegistrosDataServidores_(
    hojas[cfg.HOJA_DATOS_PERSONALES],
    [
      'servidor_id',
      'tipo_documento',
      'numero_documento',
      'fecha_nacimiento',
      'fecha_inicio_servicios',
      'fecha_cese',
      'image_id'
    ]
  );

  const personasPorId = new Map();
  personas.forEach((persona, indice) => {
    const id = textoDataServidores_(
      obtenerCampoDataServidores_(persona, 'persona_id')
    );

    if (!id) {
      throw new Error(
        'La pestaña "personas" contiene un registro sin persona_id ' +
        '(fila ' + (indice + 2) + ').'
      );
    }

    if (personasPorId.has(id)) {
      throw new Error('El persona_id "' + id + '" está duplicado en "personas".');
    }

    personasPorId.set(id, persona);
  });

  const asignacionesPorPersona = new Set();
  const idsAsignacion = new Set();

  asignaciones.forEach((asignacion, indice) => {
    const id = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'asignacion_id')
    );
    const personaId = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'persona_id')
    );

    if (!id) {
      throw new Error(
        'La pestaña "asignaciones" contiene una fila sin asignacion_id ' +
        '(fila ' + (indice + 2) + ').'
      );
    }
    if (idsAsignacion.has(id)) {
      throw new Error('El asignacion_id "' + id + '" está duplicado.');
    }
    idsAsignacion.add(id);

    if (!personaId || !personasPorId.has(personaId)) {
      throw new Error(
        'La asignación "' + id +
        '" referencia una persona inexistente o sin persona_id.'
      );
    }

    const activa = convertirActiveDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'active'),
      id
    );

    if (activa) asignacionesPorPersona.add(personaId);
  });

  const datosPersonalesPorId = new Map();

  datosPersonales.forEach((registro, indice) => {
    const id = textoDataServidores_(
      obtenerCampoDataServidores_(registro, 'servidor_id')
    );

    if (!id || !personasPorId.has(id)) {
      throw new Error(
        'La ficha de datos personales de la fila ' + (indice + 2) +
        ' referencia una persona inexistente o carece de servidor_id.'
      );
    }

    if (datosPersonalesPorId.has(id)) {
      throw new Error(
        'Existe más de una ficha de datos personales para "' + id + '".'
      );
    }

    datosPersonalesPorId.set(id, registro);
  });

/**
 * Lee la información laboral y organizacional de las asignaciones activas.
 * Usa los mismos catálogos y la misma resolución jerárquica del directorio.
 * Cuando una persona tiene más de una asignación activa, conserva los valores
 * distintos de cada campo sin duplicarlos.
 */
function _leerDatosOrganizacionalesEventosPersonal_(ss, asignaciones) {
  const nombres = [
    'cargos',
    'sede',
    'locales',
    'estructura_org',
    'estructura_local'
  ];

  const hojas = {};
  nombres.forEach(nombre => {
    hojas[nombre] = ss.getSheetByName(nombre);
  });

  const faltantes = nombres.filter(nombre => !hojas[nombre]);
  if (faltantes.length) {
    throw new Error(
      'Faltan estas pestañas para resolver los datos laborales: ' +
      faltantes.join(', ') + '.'
    );
  }

  const cargos = leerRegistrosDataServidores_(hojas.cargos, ['id', 'name']);
  const sedes = leerRegistrosDataServidores_(hojas.sede, ['id', 'name']);
  const locales = leerRegistrosDataServidores_(
    hojas.locales,
    ['id', 'name', 'sede_id']
  );
  const estructuras = leerRegistrosDataServidores_(
    hojas.estructura_org,
    ['id', 'name', 'parent_id', 'sede_id']
  );
  const estructurasLocales = leerRegistrosDataServidores_(
    hojas.estructura_local,
    ['id', 'estructura_id', 'local_id']
  );

  const indiceCargos = crearIndiceDataServidores_(cargos, 'cargos');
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

  const acumulados = new Map();

  asignaciones.forEach(asignacion => {
    const asignacionId = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'asignacion_id')
    );
    const personaId = textoDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'persona_id')
    );

    if (!convertirActiveDataServidores_(
      obtenerCampoDataServidores_(asignacion, 'active'),
      asignacionId
    )) return;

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
          'La relación estructura_local "' + estructuraLocalId +
          '" de la asignación "' + asignacionId + '" no tiene estructura_id.'
        );
      }

      estructura = exigirReferenciaDataServidores_(
        indiceEstructuras,
        estructuraId,
        'estructura_id de estructura_local',
        asignacionId
      );
    }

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

    const ruta = estructura
      ? obtenerRutaEstructuraDataServidores_(
          estructuraId,
          indiceEstructuras,
          asignacionId
        )
      : [];

    const nombreCargo = cargo
      ? textoDataServidores_(obtenerCampoDataServidores_(cargo, 'name'))
      : '';
    const nombreSede = sede
      ? textoDataServidores_(obtenerCampoDataServidores_(sede, 'name'))
      : '';
    const unidadOrganica = ruta
      .map(nodo => textoDataServidores_(
        obtenerCampoDataServidores_(nodo, 'name')
      ))
      .filter(Boolean)
      .join(' / ');

    if (!acumulados.has(personaId)) {
      acumulados.set(personaId, {
        cargos: new Set(),
        sedes: new Set(),
        unidadesOrganicas: new Set()
      });
    }

    const acumulado = acumulados.get(personaId);
    if (nombreCargo) acumulado.cargos.add(nombreCargo);
    if (nombreSede) acumulado.sedes.add(nombreSede);
    if (unidadOrganica) acumulado.unidadesOrganicas.add(unidadOrganica);
  });

  const resultado = new Map();
  acumulados.forEach((valores, personaId) => {
    resultado.set(personaId, {
      Cargo: Array.from(valores.cargos).join(' · '),
      Sede: Array.from(valores.sedes).join(' · '),
      'Órgano / Unidad': Array.from(valores.unidadesOrganicas).join(' · ')
    });
  });

  return resultado;
}


  const datosOrganizacionalesPorPersona =
    _leerDatosOrganizacionalesEventosPersonal_(ss, asignaciones);

  return {
    personasPorId,
    asignacionesPorPersona,
    datosPersonalesPorId,
    datosOrganizacionalesPorPersona
  };
}


/* ============================================================================
   CONSTRUCCIÓN DE LOS DOS CONJUNTOS DE PUBLICACIÓN
   ============================================================================ */

function _crearRegistroEventoPersonal_(datos) {
  const cfg = DATA_EVENTOS_PERSONAL_CONFIG;

  return {
    id: datos.personaId,
    page: datos.page,
    group: datos.clasificacion.group,
    subgroup: '',
    icon: '',
    block: cfg.BLOCK,
    mode: cfg.MODE,
    type: datos.type,
    image_name: '',
    image_id: datos.imageId,
    url_destination: '',
    target: '',
    order: 0,
    state: 'activo',
    Nombres: datos.nombres,
    Apellidos: datos.apellidos,
    correo_institucional: datos.correoInstitucional,
    dia: datos.dia,
    mes: datos.mes,
    anio_evento: datos.clasificacion.anioEvento,
    Cargo: datos.organizacion.Cargo,
    Sede: datos.organizacion.Sede,
    'Órgano / Unidad': datos.organizacion['Órgano / Unidad'],
    anios_servicio: datos.aniosServicio === undefined ? '' : datos.aniosServicio,
    _distancia: datos.clasificacion.distancia
  };
}


function _ordenarYAsignarOrdenEventosPersonal_(registros) {
  const cfg = DATA_EVENTOS_PERSONAL_CONFIG;
  const ordenGrupo = new Map([
    [cfg.GROUP_HOY, 1],
    [cfg.GROUP_PROXIMOS, 2],
    [cfg.GROUP_RECIENTES, 3]
  ]);

  registros.sort((a, b) => {
    const grupoA = ordenGrupo.get(a.group) || 99;
    const grupoB = ordenGrupo.get(b.group) || 99;
    if (grupoA !== grupoB) return grupoA - grupoB;

    if (a._distancia !== b._distancia) {
      return a._distancia - b._distancia;
    }

    const apellidoA = String(a.Apellidos || '');
    const apellidoB = String(b.Apellidos || '');
    const comparacionApellidos = apellidoA.localeCompare(apellidoB, 'es', {
      sensitivity: 'base'
    });
    if (comparacionApellidos !== 0) return comparacionApellidos;

    return String(a.Nombres || '').localeCompare(String(b.Nombres || ''), 'es', {
      sensitivity: 'base'
    });
  });

  const contadores = new Map();

  registros.forEach(registro => {
    const siguiente = (contadores.get(registro.group) || 0) + 1;
    contadores.set(registro.group, siguiente);
    registro.order = siguiente;
    delete registro._distancia;
  });

  return registros;
}


function _construirDatosCumpleaniosYAniosServicio_(fuentes, hoy) {
  const cfg = DATA_EVENTOS_PERSONAL_CONFIG;
  const cumpleanios = [];
  const aniosServicio = [];

  fuentes.asignacionesPorPersona.forEach(personaId => {
    const persona = fuentes.personasPorId.get(personaId);
    const datos = fuentes.datosPersonalesPorId.get(personaId);

    // Solo se publican personas con asignación activa y ficha personal.
    if (!persona || !datos) return;

    const fechaCese = _fechaPartesEventosPersonal_(
      obtenerCampoDataServidores_(datos, 'fecha_cese'),
      'fecha_cese',
      personaId
    );

    // Una persona con fecha de cese anterior a hoy ya no se publica.
    if (fechaCese) {
      const ceseStamp = Date.UTC(
        fechaCese.anio,
        fechaCese.mes - 1,
        fechaCese.dia
      );
      if (ceseStamp < hoy.stamp) return;
    }

    const nombres = textoDataServidores_(
      obtenerCampoDataServidores_(persona, 'nombres')
    );
    const apellidos = textoDataServidores_(
      obtenerCampoDataServidores_(persona, 'apellidos')
    );
    const correoInstitucional = textoDataServidores_(
      obtenerCampoDataServidores_(persona, 'correo_institucional')
    );
    const imageId = textoDataServidores_(
      obtenerCampoDataServidores_(datos, 'image_id')
    );
    const organizacion =
      fuentes.datosOrganizacionalesPorPersona.get(personaId) || {
        Cargo: '',
        Sede: '',
        'Órgano / Unidad': ''
      };

    if (!nombres || !apellidos) {
      throw new Error(
        'La persona "' + personaId + '" no tiene nombres y apellidos completos.'
      );
    }

    // CUMPLEAÑOS
    const nacimiento = _fechaPartesEventosPersonal_(
      obtenerCampoDataServidores_(datos, 'fecha_nacimiento'),
      'fecha_nacimiento',
      personaId
    );

    if (nacimiento) {
      const clasificacion = _clasificarEventoPersonal_(
        nacimiento.mes,
        nacimiento.dia,
        hoy
      );

      if (clasificacion) {
        cumpleanios.push(_crearRegistroEventoPersonal_({
          personaId,
          page: cfg.PAGE_CUMPLEANIOS,
          type: cfg.TYPE_CUMPLEANIOS,
          nombres,
          apellidos,
          correoInstitucional,
          imageId,
          dia: _diaAniversarioEventosPersonal_(
            nacimiento.mes,
            nacimiento.dia,
            clasificacion.anioEvento
          ),
          mes: nacimiento.mes,
          organizacion,
          clasificacion
        }));
      }
    }

    // AÑOS DE SERVICIO
    const inicioServicios = _fechaPartesEventosPersonal_(
      obtenerCampoDataServidores_(datos, 'fecha_inicio_servicios'),
      'fecha_inicio_servicios',
      personaId
    );

    if (inicioServicios) {
      const inicioStamp = Date.UTC(
        inicioServicios.anio,
        inicioServicios.mes - 1,
        inicioServicios.dia
      );

      // No se publican fechas de inicio futuras ni aniversarios de cero años.
      if (inicioStamp <= hoy.stamp) {
        const clasificacion = _clasificarEventoPersonal_(
          inicioServicios.mes,
          inicioServicios.dia,
          hoy
        );

        if (clasificacion) {
          const cantidadAniosServicio = clasificacion.anioEvento - inicioServicios.anio;

          if (cantidadAniosServicio >= 1) {
            aniosServicio.push(_crearRegistroEventoPersonal_({
              personaId,
              page: cfg.PAGE_ANIOS_SERVICIO,
              type: cfg.TYPE_ANIOS_SERVICIO,
              nombres,
              apellidos,
              correoInstitucional,
              imageId,
              dia: _diaAniversarioEventosPersonal_(
                inicioServicios.mes,
                inicioServicios.dia,
                clasificacion.anioEvento
              ),
              mes: inicioServicios.mes,
              organizacion,
              aniosServicio: cantidadAniosServicio,
              clasificacion
            }));
          }
        }
      }
    }
  });

  return {
    cumpleanios: _ordenarYAsignarOrdenEventosPersonal_(cumpleanios),
    aniosServicio: _ordenarYAsignarOrdenEventosPersonal_(aniosServicio)
  };
}


/* ============================================================================
   PUBLICACIÓN EN PESTAÑAS EXISTENTES
   ============================================================================ */

function _normalizarCabeceraEventoPersonal_(valor) {
  return normalizarEncabezadoDataServidores_(valor)
    .replace(/\s+/g, '_');
}


function _publicarSalidaEventosPersonal_(ss, nombreHoja, registros, esAnioServicio) {
  const hoja = ss.getSheetByName(nombreHoja);

  if (!hoja) {
    throw new Error(
      'No existe la pestaña de salida "' + nombreHoja +
      '". Debe crearse antes de ejecutar la sincronización.'
    );
  }

  let ultimaColumna = hoja.getLastColumn();
  if (!ultimaColumna) {
    throw new Error(
      'La pestaña "' + nombreHoja + '" debe tener sus encabezados en la primera fila.'
    );
  }

  let cabeceras = hoja.getRange(1, 1, 1, ultimaColumna)
    .getDisplayValues()[0]
    .map(valor => String(valor || '').trim());

  // Agregar automáticamente los nuevos campos de las tarjetas, sin recrear
  // columnas antiguas que fueron retiradas deliberadamente.
  const cabecerasActualesNormalizadas = cabeceras.map(
    _normalizarCabeceraEventoPersonal_
  );
  const nuevasCabeceras = DATA_EVENTOS_PERSONAL_CONFIG.CABECERAS_NUEVAS_DESTINO
    .filter(cabecera =>
      !cabecerasActualesNormalizadas.includes(
        _normalizarCabeceraEventoPersonal_(cabecera)
      )
    );

  if (nuevasCabeceras.length) {
    const columnaInicial = ultimaColumna + 1;
    const ultimaColumnaNecesaria =
      columnaInicial + nuevasCabeceras.length - 1;

    if (ultimaColumnaNecesaria > hoja.getMaxColumns()) {
      hoja.insertColumnsAfter(
        hoja.getMaxColumns(),
        ultimaColumnaNecesaria - hoja.getMaxColumns()
      );
    }

    hoja.getRange(
      1,
      columnaInicial,
      1,
      nuevasCabeceras.length
    ).setValues([nuevasCabeceras]);

    ultimaColumna = hoja.getLastColumn();
    cabeceras = hoja.getRange(1, 1, 1, ultimaColumna)
      .getDisplayValues()[0]
      .map(valor => String(valor || '').trim());
  }

  const cabecerasNormalizadas = cabeceras.map(_normalizarCabeceraEventoPersonal_);
  const duplicadas = cabecerasNormalizadas.filter((valor, indice) =>
    valor && cabecerasNormalizadas.indexOf(valor) !== indice
  );

  if (duplicadas.length) {
    throw new Error(
      'La pestaña "' + nombreHoja +
      '" contiene encabezados duplicados: ' + Array.from(new Set(duplicadas)).join(', ') + '.'
    );
  }

  const requeridas = DATA_EVENTOS_PERSONAL_CONFIG.CABECERAS_COMUNES_DESTINO.slice();
  if (esAnioServicio) requeridas.push('anios_servicio');

  const faltantes = requeridas.filter(cabecera =>
    !cabecerasNormalizadas.includes(_normalizarCabeceraEventoPersonal_(cabecera))
  );

  if (faltantes.length) {
    throw new Error(
      'En la pestaña "' + nombreHoja +
      '" faltan estos encabezados: ' + faltantes.join(', ') + '.'
    );
  }

  const matriz = registros.map(registro => cabeceras.map(cabecera => {
    const valor = obtenerCampoDataServidores_(registro, cabecera);
    return valor === null || valor === undefined ? '' : valor;
  }));

  const ultimaFilaAnterior = hoja.getLastRow();
  const filasNuevas = matriz.length;

  if (filasNuevas) {
    const filasNecesarias = filasNuevas + 1;
    if (filasNecesarias > hoja.getMaxRows()) {
      hoja.insertRowsAfter(
        hoja.getMaxRows(),
        filasNecesarias - hoja.getMaxRows()
      );
    }

    hoja.getRange(2, 1, filasNuevas, ultimaColumna).setValues(matriz);
  }

  if (ultimaFilaAnterior > filasNuevas + 1) {
    hoja.getRange(
      filasNuevas + 2,
      1,
      ultimaFilaAnterior - (filasNuevas + 1),
      ultimaColumna
    ).clearContent();
  }

  return filasNuevas;
}


/* ============================================================================
   PRUEBA DE LECTURA DE FUENTES (NO PUBLICA NI MODIFICA DATOS)
   ============================================================================ */

/**
 * Ejecutar manualmente para comprobar que el proyecto puede leer y relacionar
 * las pestañas fuente. Devuelve y registra una muestra de hasta 20 personas.
 *
 * Esta prueba NO escribe en "data cumpleaños" ni en "data años servicio".
 */
function probarLecturaFuentesCumpleaniosYAniosServicio() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!ss) {
    throw new Error('No se encontró el archivo de Google Sheets activo.');
  }

  const fuentes = _leerFuentesEventosPersonal_(ss);
  const hoy = _fechaHoyEventosPersonal_();
  const resultados = _construirDatosCumpleaniosYAniosServicio_(fuentes, hoy);

  const muestra = [];
  let fichasConFechaNacimiento = 0;
  let fichasConFechaInicioServicios = 0;
  let fichasConImageId = 0;

  fuentes.asignacionesPorPersona.forEach(personaId => {
    const persona = fuentes.personasPorId.get(personaId);
    const datos = fuentes.datosPersonalesPorId.get(personaId);

    if (!persona || !datos) return;

    const fechaNacimiento = _fechaPartesEventosPersonal_(
      obtenerCampoDataServidores_(datos, 'fecha_nacimiento'),
      'fecha_nacimiento',
      personaId
    );
    const fechaInicio = _fechaPartesEventosPersonal_(
      obtenerCampoDataServidores_(datos, 'fecha_inicio_servicios'),
      'fecha_inicio_servicios',
      personaId
    );
    const fotoUrl = textoDataServidores_(
      obtenerCampoDataServidores_(datos, 'image_id')
    );

    if (fechaNacimiento) fichasConFechaNacimiento++;
    if (fechaInicio) fichasConFechaInicioServicios++;
    if (fotoUrl) fichasConImageId++;
    const organizacion =
      fuentes.datosOrganizacionalesPorPersona.get(personaId) || {};

    if (muestra.length < 20) {
      muestra.push({
        servidor_id: personaId,
        nombres: textoDataServidores_(
          obtenerCampoDataServidores_(persona, 'nombres')
        ),
        apellidos: textoDataServidores_(
          obtenerCampoDataServidores_(persona, 'apellidos')
        ),
        fecha_nacimiento: fechaNacimiento
          ? [fechaNacimiento.dia, fechaNacimiento.mes, fechaNacimiento.anio]
              .map((valor, indice) => indice < 2 ? String(valor).padStart(2, '0') : String(valor))
              .join('/')
          : '',
        fecha_inicio_servicios: fechaInicio
          ? [fechaInicio.dia, fechaInicio.mes, fechaInicio.anio]
              .map((valor, indice) => indice < 2 ? String(valor).padStart(2, '0') : String(valor))
              .join('/')
          : '',
        image_id: fotoUrl,
        Cargo: organizacion.Cargo || '',
        Sede: organizacion.Sede || '',
        'Órgano / Unidad': organizacion['Órgano / Unidad'] || ''
      });
    }
  });

  const resumen = {
    prueba: 'LECTURA SOLAMENTE; NO SE MODIFICARON LAS HOJAS DESTINO',
    fechaProceso: [
      hoy.anio,
      String(hoy.mes).padStart(2, '0'),
      String(hoy.dia).padStart(2, '0')
    ].join('-'),
    filasPersonasLeidas: fuentes.personasPorId.size,
    personasConAsignacionActiva: fuentes.asignacionesPorPersona.size,
    fichasDatosPersonalesRelacionadas: fuentes.datosPersonalesPorId.size,
    personasConFechaNacimiento: fichasConFechaNacimiento,
    personasConFechaInicioServicios: fichasConFechaInicioServicios,
    personasConImageId: fichasConImageId,
    registrosQueSePublicarianEnCumpleanios: resultados.cumpleanios.length,
    registrosQueSePublicarianEnAniosServicio: resultados.aniosServicio.length,
    muestra
  };

  Logger.log(JSON.stringify(resumen, null, 2));
  return resumen;
}


/* ============================================================================
   FUNCIÓN PRINCIPAL
   ============================================================================ */

function sincronizarDataCumpleaniosYAniosServicio() {
  const bloqueo = LockService.getScriptLock();

  if (!bloqueo.tryLock(30000)) {
    throw new Error(
      'No se inició la sincronización: ya existe otra ejecución en curso.'
    );
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (!ss) {
      throw new Error('No se encontró el archivo de Google Sheets activo.');
    }

    const fuentes = _leerFuentesEventosPersonal_(ss);
    const hoy = _fechaHoyEventosPersonal_();

    // Construir y validar ambos conjuntos antes de modificar las hojas destino.
    const resultados = _construirDatosCumpleaniosYAniosServicio_(fuentes, hoy);

    const hojasDestinoFaltantes = [
      DATA_EVENTOS_PERSONAL_CONFIG.HOJA_CUMPLEANIOS,
      DATA_EVENTOS_PERSONAL_CONFIG.HOJA_ANIOS_SERVICIO
    ].filter(nombre => !ss.getSheetByName(nombre));

    if (hojasDestinoFaltantes.length) {
      throw new Error(
        'Faltan estas pestañas de salida: ' +
        hojasDestinoFaltantes.join(', ') + '.'
      );
    }

    const cumpleaniosPublicados = _publicarSalidaEventosPersonal_(
      ss,
      DATA_EVENTOS_PERSONAL_CONFIG.HOJA_CUMPLEANIOS,
      resultados.cumpleanios,
      false
    );

    const aniosServicioPublicados = _publicarSalidaEventosPersonal_(
      ss,
      DATA_EVENTOS_PERSONAL_CONFIG.HOJA_ANIOS_SERVICIO,
      resultados.aniosServicio,
      true
    );

    SpreadsheetApp.flush();

    const resumen = {
      fechaProceso: [
        hoy.anio,
        String(hoy.mes).padStart(2, '0'),
        String(hoy.dia).padStart(2, '0')
      ].join('-'),
      personasConAsignacionActiva: fuentes.asignacionesPorPersona.size,
      cumpleaniosPublicados,
      aniosServicioPublicados,
      diasProximos: DATA_EVENTOS_PERSONAL_CONFIG.DIAS_PROXIMOS,
      diasRecientes: DATA_EVENTOS_PERSONAL_CONFIG.DIAS_RECIENTES
    };

    Logger.log(
      'Sincronización de cumpleaños y años de servicio completada: ' +
      JSON.stringify(resumen)
    );

    return resumen;

  } finally {
    bloqueo.releaseLock();
  }
}


/* ============================================================================
   ACTUALIZACIÓN DIARIA
   ============================================================================ */

/**
 * Ejecutar manualmente una sola vez para instalar o reinstalar
 * el disparador diario de actualización.
 */
function instalarDisparadorDiarioCumpleaniosYAniosServicio() {
  const handler = 'sincronizarDataCumpleaniosYAniosServicio';

  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === handler) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger(handler)
    .timeBased()
    .everyDays(1)
    .atHour(DATA_EVENTOS_PERSONAL_CONFIG.HORA_DISPARADOR)
    .inTimezone(DATA_EVENTOS_PERSONAL_CONFIG.TIME_ZONE)
    .create();

  return {
    success: true,
    handler,
    timeZone: DATA_EVENTOS_PERSONAL_CONFIG.TIME_ZONE,
    hour: DATA_EVENTOS_PERSONAL_CONFIG.HORA_DISPARADOR
  };
}

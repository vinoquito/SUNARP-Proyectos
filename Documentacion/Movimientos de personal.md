# Movimientos de personal

## Integración y fuente de datos

Movimientos de personal es una pestaña permanente dentro de **Información de personal**. Está disponible para todas las cuentas que tengan el permiso efectivo `INFORMACION_PERSONAL_VER` en `MOD_INFO_PERSONAL`.

La hoja se encuentra en el mismo Spreadsheet **Directorios telefónicos** que utiliza Información de personal, mediante la clave de fuente `DIRECTORY` configurada en `AppConfig.js`.

Pestaña física: `solicitudes_movimientos_personal`. No se crea un libro ni una pestaña paralela. El servicio no debe buscarla en `APP_DATA`.

## Esquema exacto

La hoja conserva **exactamente los 16 campos acordados y en este orden**:

1. `solicitud_id`
2. `persona_id`
3. `tipo_movimiento_id`
4. `asignacion_origen_id`
5. `estructura_local_destino_id`
6. `local_destino_id`
7. `cargo_destino_id`
8. `condicion_cargo_destino`
9. `anexo_destino`
10. `fecha_inicio`
11. `fecha_fin_prevista`
12. `motivo`
13. `documento_sustento`
14. `estado`
15. `observaciones`
16. `asignacion_destino_id`

`tipo_movimiento_id` admite `DESTAQUE`, `ROTACION` y `CONCURSO`. No se agregan campos de canal, solicitante, revisor ni marcas de tiempo. La trazabilidad de usuario, fecha y operación corresponde a la auditoría central.

`asignacion_origen_id` puede quedar vacío en una solicitud presentada desde el destino. Administración la completa cuando identifica la asignación activa concreta de la persona. Una solicitud desde el origen registra la asignación desde el inicio. La ejecución siempre requiere una asignación de origen identificada y validada.

## Experiencia de usuario y modalidades

La pestaña **Movimientos de personal** es el único punto de entrada para consultar y registrar solicitudes. La creación utiliza un único formulario, no formularios separados ni botones para elegir el origen o el destino.

El formulario se organiza en cuatro secciones:

1. **Datos de la solicitud:** selector «Tipo de solicitud» y selector «Tipo de movimiento».
2. **Identificación del servidor:** tipo y número de documento, búsqueda de la persona y, cuando corresponde, selección de la asignación de origen.
3. **Ubicación solicitada:** sede, local y dependencia mediante la cascada jerárquica. Incluye cargo, condición y anexo de destino.
4. **Vigencia y sustento:** fechas, motivo, documento de sustento y observaciones.

El selector «Tipo de solicitud» ofrece dos modalidades:

- **Desde la asignación de origen:** se identifica a la persona y se elige una asignación activa concreta dentro del ámbito del solicitante. La ubicación de destino se propone desde el catálogo institucional activo, aunque esté fuera del ámbito del origen.
- **Desde la unidad que requiere la incorporación:** se identifica a la persona y se selecciona el destino dentro de los ámbitos autorizados de la cuenta. La asignación de origen queda pendiente para que Administración la identifique.

La cascada de sede, local y dependencia utiliza el árbol `organizationHierarchy` construido por `SUNARPCore.buildOrganizationHierarchy()`, junto con las funciones compartidas de consulta de nodos y descendientes utilizadas por Información de personal. En la modalidad desde destino se carga la instantánea de la sede mediante `getDirectorySiteData()` y se aplican los ámbitos efectivos. No se construye una jerarquía alternativa ni se presenta una lista plana de oficinas.

Los selectores presentan el nombre de la sede, del local y de cada nodo orgánico por nivel. La asignación de origen se identifica por cargo y código de asignación, sin combinar en una misma etiqueta el nombre de la persona, la oficina y la ruta orgánica.

## Capacidades y autorización

- `INFORMACION_PERSONAL_VER`: permite ingresar a la pestaña y consultar únicamente las solicitudes relacionadas con los ámbitos autorizados.
- `INFORMACION_PERSONAL_CREAR`: habilita el formulario único para presentar solicitudes. Se conserva la matriz vigente del módulo; no se otorga un permiso adicional para solicitar.
- `INFORMACION_PERSONAL_MOVIMIENTOS_ADMINISTRAR`: habilita las acciones administrativas. Se mantiene asignado exclusivamente a `ROL_ADMIN`.

El formulario obtiene los catálogos y ámbitos mediante `getDirectoryPersonnelMovementFormBootstrap()`, que reutiliza el bootstrap común de Información de personal y el árbol generado por SUNARP Core. Cada endpoint de escritura vuelve a comprobar el permiso y el ámbito en el servidor:

- La solicitud desde origen valida la asignación de origen; el destino propuesto debe existir y estar activo.
- La solicitud desde destino valida que la ubicación solicitada se encuentre dentro del ámbito efectivo.
- Administración puede revisar una solicitud desde el ámbito del destino. Para identificar una asignación de origen, editar la solicitud, ejecutar el movimiento o registrar un retorno, se comprueba también el ámbito del origen cuando corresponda.

## Administración y estados

La bandeja muestra solicitudes que intersectan los ámbitos efectivos del usuario. Las acciones se separan por responsabilidad:

- **Revisar, observar, devolver a pendiente o rechazar:** requieren permiso administrativo y ámbito en destino. La acción Observar solicita una justificación obligatoria mediante un cuadro de texto SweetAlert2 de SUNARP UI, con máximo de 1000 caracteres. El servidor vuelve a validar que el contenido no esté vacío y que respete ese límite.
- **Cancelar:** Administración puede cancelar desde el ámbito de destino. Además, los usuarios no administradores con permiso `INFORMACION_PERSONAL_CREAR` pueden cancelar solicitudes pendientes u observadas cuando tienen ámbito efectivo en al menos uno de sus extremos. La cancelación no ejecuta ni modifica asignaciones.
- **Identificar el origen de una solicitud desde destino:** requiere además una asignación activa de la persona visible dentro del ámbito del administrador. El servidor verifica que la asignación pertenezca a la persona y que los dos extremos estén autorizados.
- **Editar o ejecutar:** requieren ámbito administrativo tanto en origen como en destino. La ejecución también exige que la solicitud esté pendiente y que el origen esté activo.
- **Registrar retorno:** requiere ámbito en ambos extremos del movimiento ejecutado.

Una solicitud sin origen puede revisarse, observarse, rechazarse o cancelarse desde el ámbito de destino, pero no ejecutarse hasta identificar y validar el origen.

Estados:

- `PENDIENTE`: solicitud registrada y disponible para revisión; solo es ejecutable si ya tiene origen validado.
- `OBSERVADA`: requiere atención; no se ejecuta hasta volver a `PENDIENTE`.
- `RECHAZADA`: decisión administrativa desfavorable luego de evaluar la solicitud.
- `EJECUTADA`: movimiento aplicado.
- `CANCELADA`: solicitud retirada o dejada sin efecto antes de ejecutar, sin equivaler necesariamente a una decisión desfavorable.

**Diferencia entre rechazo y cancelación:** Rechazar es una decisión administrativa desfavorable; Cancelar retira o deja sin efecto una solicitud antes de ejecutarla. Administración conserva la posibilidad de cancelar desde destino y el usuario con permiso de solicitud puede cancelar desde sus ámbitos relacionados.

El esquema conserva los 16 campos acordados y no almacena un identificador individual del usuario que creó la solicitud. Por ello, la autorización de cancelación para usuarios no administradores se basa en el permiso de creación y en tener ámbito efectivo en al menos uno de los extremos, no en una comparación individual con el creador.

## Consulta, fechas y acciones de la bandeja

La bandeja conserva una solicitud cuando el usuario tiene ámbito efectivo en al menos uno de sus extremos (origen o destino). Si el extremo opuesto no se puede resolver dentro del contexto autorizado, se muestra como fuera del ámbito sin descartar la solicitud ni exponer sus identificadores o datos asociados.

La bandeja lee las solicitudes mediante el modo `display` de SUNARP Core para recibir los valores tal como aparecen en la hoja. El normalizador convierte a `AAAA-MM-DD` fechas ISO, `dd/MM/yyyy`, `dd-MM-yyyy`, fechas con hora, nombres de mes en español/inglés, objetos `Date` y seriales numéricos de Sheets. Se valida que el día exista. Un valor anómalo se marca como `Fecha no válida` en su fila y no impide presentar el resto de la bandeja; las operaciones de edición y ejecución conservan la validación estricta.

Las acciones de cada solicitud se representan con iconos Material Symbols semánticos. Cada control conserva un tooltip y una etiqueta accesible que identifica la operación. Los procesos de consulta, búsqueda de persona, carga de jerarquía, apertura de formularios, cambios de estado, ejecución y guardado usan el loader localizado `SUNARPUI.beginSectionLoading()`; cada operación lo retira en `finally`.

La tabla mantiene separación visual respecto del encabezado y la descripción de la pestaña.

## Reglas de asignaciones

La unidad de movimiento es `asignacion_origen_id`, no `persona_id`. Una persona puede mantener varias asignaciones activas. El proceso no impone una restricción general de una asignación activa por persona ni modifica asignaciones distintas de la seleccionada.

En la ejecución ordinaria:
1. Se crea la asignación activa de destino y su identificador se guarda en `asignacion_destino_id`.
2. Se desactiva únicamente la asignación indicada en `asignacion_origen_id`.
3. Si falla una etapa posterior, el servicio intenta compensar las escrituras previas. Son operaciones separadas; no se consideran una transacción atómica.

La ejecución no se habilita antes de `fecha_inicio`. `fecha_fin_prevista` es informativa y no activa ni desactiva asignaciones automáticamente.

## Retorno de destaque o rotación

El retorno está disponible para un destaque o rotación ejecutados, mientras la asignación temporal siga activa y la original permanezca inactiva.

Se registra otra solicitud con el mismo `tipo_movimiento_id`; el vínculo con la solicitud original queda en el prefijo del campo `motivo`, sin añadir una columna.

Al ejecutar el retorno:
- se desactiva la asignación temporal;
- se reactiva la asignación original;
- `asignacion_destino_id` del retorno apunta a la asignación original reactivada;
- no se crea una tercera asignación.

No existe retorno como tipo independiente ni se ofrece retorno para `CONCURSO`.

## Provisionamiento y auditoría

`initializeDirectoryPersonnelMovementsPermission()` mantiene el provisionamiento idempotente del permiso administrativo y su relación exclusiva con `ROL_ADMIN`. Requiere una cuenta con `PERMISOS_ADMINISTRAR` global en Administración de accesos. No asigna usuarios ni ámbitos.

Las altas, revisiones, cambios de estado y ejecuciones usan la auditoría central. La persistencia de solicitudes y asignaciones se realiza mediante SUNARP Core.

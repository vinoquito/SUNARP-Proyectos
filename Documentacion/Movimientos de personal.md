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

La pestaña es el único punto de entrada para solicitar movimientos. No se inicia el proceso desde Nuevo servidor, Editar servidor ni desde una acción lateral de búsqueda de DNI.

Según el permiso y los ámbitos efectivos, la pestaña ofrece:

- **Solicitar desde el origen:** el solicitante selecciona una de sus asignaciones activas dentro de su ámbito, señala el destino requerido y registra tipo, fecha y motivo. Acredita el ámbito de origen; no se exige que tenga ámbito en el destino propuesto.
- **Solicitar desde el destino:** el solicitante busca a la persona mediante tipo y número de documento, selecciona un destino dentro de sus ámbitos y registra la necesidad de incorporación. No tiene que conocer ni consultar la asignación de origen. El campo `asignacion_origen_id` queda vacío hasta que Administración lo identifique.

La lista presenta las solicitudes relacionadas con los ámbitos organizacionales del usuario. Cuando solo uno de los extremos está dentro de su ámbito, el otro extremo se muestra como fuera de ámbito, sin revelar sus datos organizacionales.

## Capacidades y autorización

- `INFORMACION_PERSONAL_VER`: permite ingresar a la pestaña y consultar las solicitudes relacionadas con los ámbitos autorizados.
- `INFORMACION_PERSONAL_CREAR`: permite presentar solicitudes desde origen o destino. Se conserva la matriz vigente del módulo; no se otorga un permiso adicional para solicitar.
- `INFORMACION_PERSONAL_MOVIMIENTOS_ADMINISTRAR`: permite revisar, completar la asignación de origen, observar, rechazar, cancelar y ejecutar solicitudes, así como registrar retornos. Se mantiene asignado exclusivamente a `ROL_ADMIN`.

Cada endpoint vuelve a verificar el permiso efectivo y el ámbito. El rol no amplía los ámbitos:
- La solicitud desde origen comprueba el ámbito de la asignación de origen.
- La solicitud desde destino comprueba el ámbito del destino solicitado.
- Administración comprueba ambos extremos antes de completar el origen o ejecutar el movimiento.

## Administración y estados

Administración consulta las solicitudes que intersectan sus ámbitos. Para una solicitud desde destino, la acción **Completar origen** permite seleccionar una asignación activa de esa persona. El servidor comprueba que pertenezca a la persona solicitada y que el administrador tenga ámbito en origen y destino. Una solicitud sin origen se puede observar, rechazar o cancelar, pero no ejecutar.

Estados:

- `PENDIENTE`: solicitud registrada y disponible para revisión; solo es ejecutable si ya tiene origen validado.
- `OBSERVADA`: requiere atención; no se ejecuta hasta volver a `PENDIENTE`.
- `RECHAZADA`: solicitud denegada.
- `EJECUTADA`: movimiento aplicado.
- `CANCELADA`: solicitud cancelada antes de ejecutar.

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

# Movimientos de personal

## Alcance funcional

La gestión de movimientos se integra como pestaña administrativa dentro de **Información de personal**. No es una nueva identidad de servidor ni un CRUD paralelo de asignaciones: cada solicitud se refiere a un identificador de asignación concreto.

Se admiten dos puntos de inicio que llegan a la misma bandeja:

- Desde **Movimientos de personal**, el administrador selecciona la asignación activa específica que se moverá.
- Desde **Nuevo servidor**, al buscar un documento ya registrado, un usuario con el permiso administrativo puede abrir la solicitud de movimiento para esa persona. Debe seleccionar cuál de sus asignaciones activas corresponde al movimiento.

La búsqueda no crea una segunda persona.

## Fuente de datos

Fuente: APP_DATA.

Pestaña: solicitudes_movimientos_personal.

Encabezados, en este orden:

1. solicitud_id
2. persona_id
3. tipo_movimiento_id
4. asignacion_origen_id
5. estructura_local_destino_id
6. local_destino_id
7. cargo_destino_id
8. condicion_cargo_destino
9. anexo_destino
10. fecha_inicio
11. fecha_fin_prevista
12. motivo
13. documento_sustento
14. estado
15. observaciones
16. asignacion_destino_id

tipo_movimiento_id admite los identificadores DESTAQUE, ROTACION y CONCURSO. No se añade un catálogo adicional.

No se almacenan el canal de inicio, la sede de destino redundante, los identificadores del solicitante/revisor ni fechas de auditoría. La sede se deriva de la relación de destino y el seguimiento de usuario/fecha/operación corresponde al servicio central de auditoría.

## Estados

- PENDIENTE: solicitud registrada y lista para revisión/ejecución.
- OBSERVADA: requiere corrección o atención; no puede ejecutarse hasta volver a PENDIENTE.
- RECHAZADA: solicitud denegada.
- EJECUTADA: movimiento aplicado.
- CANCELADA: solicitud cancelada antes de ejecutar.

Las solicitudes observadas pueden editarse y regresar a PENDIENTE. Las solicitudes ejecutadas no admiten cambios de estado. Las escrituras de solicitudes y asignaciones pasan por SUNARP Core, que aplica su bloqueo central en cada operación. Si una etapa de la ejecución falla, el servicio intenta compensar los cambios de asignación; no se considera una transacción atómica de varias escrituras.

## Reglas de asignaciones

La unidad de movimiento es asignacion_origen_id, no persona_id. Una persona puede mantener varias asignaciones activas. El proceso no impone una restricción general de una asignación activa por persona y no modifica ninguna otra asignación de esa identidad.

En la ejecución ordinaria:

1. Se crea una nueva asignación activa en el destino y se guarda su identificador en asignacion_destino_id.
2. Se desactiva únicamente la asignación indicada en asignacion_origen_id.
3. Si la desactivación del origen o la actualización de la solicitud falla, el servicio intenta revertir los cambios de asignación y deja constancia del error en la auditoría central.

La fecha de inicio no puede ser futura al ejecutar. fecha_fin_prevista es informativa: no activa ni desactiva asignaciones automáticamente. Para ejecutar una solicitud con fecha futura, el administrador deberá hacerlo cuando corresponda.

## Retorno de destaque o rotación

El retorno está disponible únicamente para un destaque o una rotación ejecutados, mientras la asignación temporal siga activa y la asignación original permanezca inactiva.

Se registra una nueva solicitud con tipo_movimiento_id igual al movimiento temporal, y el motivo comienza con "RETORNO DE MOVIMIENTO: MOV_..." para enlazarla a la solicitud que originó el cambio sin añadir una columna de relación.

Al ejecutar el retorno:

- se desactiva la asignación temporal;
- se reactiva el asignacion_id original;
- asignacion_destino_id del retorno apunta a la asignación original reactivada;
- no se crea una tercera asignación.

El retorno no está disponible para CONCURSO. Si el servidor regresa a una adscripción distinta o con condiciones diferentes, debe registrarse como un nuevo movimiento y una nueva asignación.

## Seguridad y ámbitos

La administración requiere el permiso efectivo INFORMACION_PERSONAL_MOVIMIENTOS_ADMINISTRAR, asociado con MOD_INFO_PERSONAL y la operación ADMINISTRAR. Se asigna únicamente a ROL_ADMIN; no se concede a ROL_EDITOR ni a ROL_CONSULTA.

La interfaz oculta la pestaña y la acción de solicitud cuando el permiso no está presente. Todos los endpoints vuelven a comprobar el permiso en servidor.

También se valida el ámbito efectivo del administrador tanto para la asignación de origen como para el destino. El rol no amplía los ámbitos. Las solicitudes fuera del ámbito autorizado no se muestran ni pueden registrarse, cambiarse o ejecutarse.

## Provisionamiento inicial del permiso

La función initializeDirectoryPersonnelMovementsPermission() realiza el alta idempotente del permiso y su relación con ROL_ADMIN. Debe ejecutarse una sola vez desde el editor de Apps Script por una cuenta que tenga PERMISOS_ADMINISTRAR con acceso global al módulo Accesos.

La función no asigna usuarios ni ámbitos. Después del provisionamiento, los administradores que gestionarán movimientos deben tener una asignación ROL_ADMIN en MOD_INFO_PERSONAL y ámbitos suficientes para cubrir las asignaciones de origen y destino que administrarán.

## Auditoría

Las altas, revisiones, cambios de estado y ejecuciones usan la auditoría central del Gestor. Además, los cambios de estado de las asignaciones resultantes pasan por los servicios existentes de asignaciones, que mantienen su propia auditoría. No se replica esa información en columnas de la hoja de solicitudes.

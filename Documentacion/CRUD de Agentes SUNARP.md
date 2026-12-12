# CRUD Agentes SUNARP

**Estado:** implementado y aceptado en la revisión funcional del 11-12-2026. La rama mantiene el PR #1 abierto como Draft. La CI de la última revisión registra 495/495 pruebas aprobadas. La CI no ejecuta `clasp push`, no provisiona permisos en hojas reales y no despliega el Web App.

## Fuente y contrato físico

- Libro: [Agentes SUNARP](https://docs.google.com/spreadsheets/d/1bMMjklKWjHAM8GfWPFLYmOxz-B20lbsyzeOuOabRh-0/edit).
- ID de fuente: `1bMMjklKWjHAM8GfWPFLYmOxz-B20lbsyzeOuOabRh-0`.
- Pestaña: `data agentes sunarp`.
- El backend requiere exactamente estas columnas: `id,sede_id,sede,nombre,departamento,provincia,distrito_id,distrito,direccion,referencia,url_destination,active`.
- `active` se trata como booleano `TRUE/FALSE`. El backend no interpreta `state`, `Activo`, `Inactivo` ni otros valores como sustitutos.

El manifiesto del Gestor declara `webapp.executeAs = "USER_DEPLOYING"`. Por tanto, la cuenta que desplegó el Web App debe tener permiso **Editor** sobre el libro Agentes SUNARP para que SUNARP Core pueda escribir en `data agentes sunarp`. La lectura de datos (incluida una lectura servida desde caché) no demuestra que esa cuenta tenga permisos de escritura.

El CRUD persiste únicamente esos doce campos. `sede` se deriva de la pestaña auxiliar local `AGENTS_SUNARP.sede` del propio libro Agentes SUNARP; esa réplica utiliza los encabezados `id,name` y depende de `MASTER_DATA.sede` mediante `INTRANET_SOURCE_DEPENDENCIES` en `AppConfig.js`. El libro Agentes SUNARP debe tener esa pestaña local replicada desde Global parameters (por ejemplo, mediante `IMPORTRANGE`); el servicio no consulta el libro `DIRECTORY`. `departamento`, `provincia` y `distrito` se normalizan desde `distrito_id` y el catálogo geográfico maestro. El navegador no puede enviar nombres de sede o distrito arbitrarios para sobreescribir esas referencias.

La pestaña operativa de lectura y escritura es `data agentes sunarp`, declarada en `AGENTS_SUNARP_CONFIG.sheetName`. En el alta se insertan los doce campos. En la edición, `id` permanece como clave primaria inmutable y se actualizan los otros once campos; el estado `active` se conserva desde el registro existente.

### Configuración posterior al alta

Después de que `SUNARPCore.insertRecord()` inserta el agente en `data agentes sunarp`, el Gestor invoca directamente `AGENTE_SUNARP_RECEIVER.aplicarConfiguracionAgenteSunarp(id)`, pasando el identificador recién generado. El símbolo de biblioteca `AGENTE_SUNARP_RECEIVER` apunta al proyecto Apps Script `Backend/Agente Sunarp` mediante la dependencia declarada en `appsscript.json`.

La función receptora agrega únicamente la configuración técnica indicada por su contrato: `template=card-default`, `section=main`, `group` vacío, `subgroup` vacío, `block=locations`, `mode=collection`, `type=card` y `target=_blank`. El CRUD de Agentes SUNARP no manipula esos datos técnicos. La invocación se ejecuta solo después de un alta; la lectura, edición, cambio de estado y eliminación de los agentes continúan realizándose mediante las funciones propias de este CRUD.

### Alcance de la jerarquía organizacional

Agentes SUNARP no es un consumidor de la jerarquía `estructura_org.parent_id`: su contrato físico no contiene `estructura_org_id`, `estructura_id`, `local_id` ni `parent_id`. La interfaz utiliza un filtro de sede y la cascada geográfica departamento → provincia → distrito; esta última no es una jerarquía organizacional. Por tanto, no corresponde invocar `buildOrganizationHierarchy()` ni añadir relaciones organizacionales que no existen en el modelo. La autorización se mantiene en SUNARP Core mediante `authorizationIsRecordInScope()`, evaluando exclusivamente `sede_id` y admitiendo solo ámbitos `TOTAL` exclusivo o `SEDE`.

## Autorización y ámbitos

El módulo usa el código `AGENTES_SUNARP` y permisos propios: `AGENTES_SUNARP_VER`, `AGENTES_SUNARP_CREAR`, `AGENTES_SUNARP_EDITAR`, `AGENTES_SUNARP_CAMBIAR_ESTADO` y `AGENTES_SUNARP_ELIMINAR`. Cada RPC vuelve a exigir el permiso correspondiente en servidor. Cada fila y cada escritura también vuelven a validar su `sede_id` con `SUNARPCore.authorizationIsRecordInScope`.

Con las columnas disponibles, los ámbitos verificables son:

- `TOTAL` exclusivo: acceso a todas las sedes y agentes activos que pasen la validación de referencias.
- `SEDE`: acceso únicamente a filas cuyo `sede_id` coincide exactamente con la referencia autorizada.
- `ESTRUCTURA_ORG` y `LOCAL`: no se amplían a toda una sede. La pestaña no contiene identificador de estructura orgánica ni de local; esos ámbitos no se pueden comprobar fila por fila con este contrato. El servicio devuelve un aviso y no muestra registros hasta que exista un ámbito `SEDE` o `TOTAL` compatible. Esto evita conceder acceso mayor que el autorizado.

Los filtros del navegador solo reducen el conjunto ya autorizado. No constituyen el control de seguridad.

## Compatibilidad de las filas de ejemplo

Los registros compartidos originalmente tienen `sede_id` y `distrito_id` vacíos. El backend permite resolverlos únicamente durante la lectura, y solo si el nombre de sede identifica una sede única, y la combinación distrito/provincia/departamento identifica un UBIGEO único. Las filas ambiguas o sin referencia válida se omiten y se contabilizan en `diagnostics.invalidRows`. En una alta o edición se guardan los IDs canónicos.

Cuando se cambie el encabezado actual `state` a `active`, el valor debe ser booleano. No se realiza una migración automática de los estados textuales antiguos.

## Provisionamiento inicial

Un administrador global ejecuta una sola vez `initializeAgentsSunarpAccessCatalog()` desde el editor de Apps Script. La operación:

- crea o comprueba el módulo y sus cinco permisos en las tablas existentes `Modulos`, `Permisos` y `Operaciones`;
- asigna la matriz base: `ROL_ADMIN` todas las operaciones; `ROL_EDITOR` VER/CREAR/EDITAR/CAMBIAR_ESTADO; `ROL_CONSULTA` VER;
- no asigna usuarios ni ámbitos.

Después, Administración de accesos se utiliza para asignar los usuarios, roles y ámbitos individuales, como en los demás módulos. El provisionador no debe asignar automáticamente sedes a personas.

## Servicios y UI

- `getAgentsSunarpData()`
- `saveAgentsSunarpRecord(payload)`
- `setAgentsSunarpStatus(id, active)`
- `deleteAgentsSunarpRecord(id)`
- `initializeAgentsSunarpAccessCatalog()`

La página se registra en Gestión de contenidos con la ruta `agentes-sunarp`. La tabla, búsqueda, filtro de sede, modal de edición, estados y acciones siguen el patrón visual de los mantenimientos. El identificador no se solicita en el alta y se presenta como texto informativo en edición. Si existe una única referencia de ámbito `SEDE` efectiva y coincide con la única sede autorizada, el selector se sustituye por un input oculto con ese `sede_id`; la cantidad de sedes visibles por sí sola no determina este comportamiento. Con `TOTAL`, el selector permanece disponible. Bajo URL de ubicación se incluye un enlace de ayuda a Google Maps, sin modificar el valor persistido. La consulta inicial conserva el loader localizado en la tarjeta de resultados; registrar y editar muestran el loader dentro del cuerpo del formulario, sin cubrir el título, mientras que eliminar, activar/desactivar y consultar el historial utilizan loaders localizados dentro del área de tabla o del contenido del historial, respectivamente. No se utiliza el loader global de página para estas operaciones.

## Formulario, ficha «Ver» y exportaciones (11 de diciembre de 2026)

La tabla conserva su finalidad de resumen y presenta estas columnas: Agente, Sede, Ubicación (departamento / provincia / distrito) y Estado. No se reutiliza esa selección reducida de columnas para la ficha completa del agente.

La fuente única de campos funcionales es `AGENT_RECORD_FIELD_DEFINITIONS`, declarada en `Backend/Gestor de intranet SUNARP/AgentsSunarpScripts.html`. La misma definición alimenta las etiquetas del formulario y `recordFields`, que SUNARP UI utiliza tanto para la acción «Ver» como para Excel y PDF.

| Campo de origen | Etiqueta funcional | Uso |
|---|---|---|
| `id` | Identificador | Solo lectura; se muestra como texto en Editar y no se solicita en Nuevo. |
| `sede` | Sede | Solo se muestra cuando el formulario permite elegir la sede; se omite si el ámbito fija una única sede y el formulario utiliza `sede_id` oculto. |
| `nombre` | Nombre del agente | Formulario, Ver, Excel y PDF. |
| `departamento` | Departamento | Formulario, Ver, Excel y PDF. |
| `provincia` | Provincia | Formulario, Ver, Excel y PDF. |
| `distrito` | Distrito | Formulario, Ver, Excel y PDF. |
| `direccion` | Dirección | Formulario, Ver, Excel y PDF. |
| `referencia` | Referencia | Formulario, Ver, Excel y PDF. |
| `url_destination` | URL de ubicación | Formulario, Ver, Excel y PDF. |

El estado `active` no pertenece al formulario de edición y, por tanto, no se incluye en «Ver», Excel ni PDF. Tampoco se exportan campos técnicos, campos auxiliares de la tabla ni combinaciones derivadas como la celda concatenada de Ubicación. Cuando se fija la sede mediante el ámbito, la ficha y las exportaciones omiten Sede porque el formulario no presenta ese selector.

En SUNARP UI, `recordFields` acepta una lista o una función que devuelve la lista. La resolución común se realiza mediante `resolveRecordFields()` y `getRecordFieldValue()`; el mismo conjunto y orden de campos se aplica a la ficha de lectura y a los dos formatos de exportación. Las columnas de la tabla siguen siendo independientes.

## Disposición transversal de la tabla

- Antes de la tabla: resumen de registros y selector «Mostrar»; a la derecha, selector de descarga Excel / PDF.
- Después de la tabla: información de página y botones «Anterior» / «Siguiente».
- No se mueve la navegación inferior junto con los controles superiores.

## Verificación automatizada

En el HEAD `ece7a5658e8da2f5f9d00718577b132ed4f26e21`, GitHub Actions — Backend regression checks — ejecutó:

- Push, run #2303: 495 pruebas aprobadas, 0 fallidas. https://github.com/vinoquito/SUNARP-Proyectos/actions/runs/48738091349
- Pull Request, run #2304: ejecución completada correctamente. https://github.com/vinoquito/SUNARP-Proyectos/actions/runs/48738094330

El PR #1 permanece abierto y en Draft: https://github.com/vinoquito/SUNARP-Proyectos/pull/1. No se ha fusionado ni desplegado esta rama.

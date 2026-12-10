# Backend/Agente Sunarp

## Alcance del proyecto

Este directorio contiene un proyecto independiente de Google Apps Script asociado a la hoja de cálculo que almacena los registros de agentes y puntos de atención de SUNARP.

**No es el módulo o la vista «Agentes Sunarp» del Gestor de contenidos de intranet.** No contiene formularios, pantallas, CRUD ni interfaz web de administración. Tampoco modifica el código del Gestor.

Su única responsabilidad es atender la hoja **data agentes sunarp**, cuyos registros son consumidos por las páginas web institucionales mediante la publicación CSV de Google Sheets.

## Flujo de datos

### Migración final de las claves existentes

La pestaña antigua **Agentes Sunarp** contiene, entre otros campos, \`id\`, \`sede_id\` y \`distrito_id\`.

La pestaña **data agentes sunarp** ya contiene los registros y sus datos descriptivos: sede, nombre, departamento, provincia, distrito, dirección, referencia, URL y estado.

Por eso, la migración final no reconstruye nombres, no consulta catálogos geográficos y no vuelve a generar los registros. La función:

    migrarAgentesSunarpADataUnaVez()

hace exclusivamente lo siguiente:

1. Busca en ambas pestañas los registros con el mismo \`id\`.
2. Copia \`sede_id\` y \`distrito_id\` desde **Agentes Sunarp** a las columnas equivalentes de **data agentes sunarp**.
3. Conserva intactas todas las demás columnas y filas del destino.
4. Informa en el registro de ejecución los IDs de la hoja antigua que no tengan una fila equivalente en el destino. Esos IDs no se insertan ni se reconstruyen.

La migración valida que la hoja de destino tenga los 20 encabezados acordados, en el orden establecido. No modifica esos encabezados.

Debe ejecutarse una sola vez, antes de retirar la pestaña antigua **Agentes Sunarp**.

### Inserciones posteriores desde el Gestor de contenidos

Después de la migración, el Gestor de contenidos inserta directamente los nuevos registros en **data agentes sunarp**. La pestaña antigua **Agentes Sunarp** deja de participar en el flujo ordinario.

Este proyecto completa los campos de configuración vacíos de cada registro usando la única fila de **config agentes**:

- \`template\`
- \`section\`
- \`group\`
- \`subgroup\`
- \`block\`
- \`mode\`
- \`type\`
- \`target\`

No sobrescribe valores de configuración que ya estén informados y no modifica los datos propios del agente.

Las inserciones efectuadas por otro Apps Script no activan el evento \`onEdit\`. Por ello se instala un disparador periódico que revisa los registros pendientes cada minuto. Las ediciones manuales en **data agentes sunarp** también se procesan mediante un disparador de edición.

La función de instalación es:

    instalarDisparadoresConfiguracionAgentesSunarp()

La migración final instala estos disparadores automáticamente al completarse.

## Contrato de la pestaña data agentes sunarp

Los encabezados y su orden son:

| N.° | Campo | Origen o uso |
|---:|---|---|
| 1 | \`id\` | Identificador del registro. |
| 2 | \`template\` | Configuración de \`config agentes\`. |
| 3 | \`section\` | Configuración de \`config agentes\`. |
| 4 | \`group\` | Configuración de \`config agentes\`. |
| 5 | \`subgroup\` | Configuración de \`config agentes\`. |
| 6 | \`block\` | Configuración de \`config agentes\`. |
| 7 | \`mode\` | Configuración de \`config agentes\`. |
| 8 | \`type\` | Configuración de \`config agentes\`. |
| 9 | \`sede_id\` | Identificador de la sede. |
| 10 | \`sede\` | Nombre de la sede. |
| 11 | \`nombre\` | Nombre del agente o punto de atención. |
| 12 | \`departamento\` | Nombre del departamento. |
| 13 | \`provincia\` | Nombre de la provincia. |
| 14 | \`distrito_id\` | Código del distrito. |
| 15 | \`distrito\` | Nombre del distrito. |
| 16 | \`direccion\` | Dirección. |
| 17 | \`referencia\` | Referencia. |
| 18 | \`url_destination\` | Enlace de destino. |
| 19 | \`target\` | Configuración de \`config agentes\`. |
| 20 | \`active\` | Estado booleano del registro. |

Este orden forma parte del contrato de publicación CSV. Los códigos territoriales se conservan como texto para no perder ceros iniciales.

## Funciones principales

- \`migrarAgentesSunarpADataUnaVez()\`: transfiere únicamente \`sede_id\` y \`distrito_id\` a los registros existentes que coinciden por \`id\`.
- \`procesarConfiguracionAgentesSunarpPendiente()\`: completa los campos de configuración vacíos y normaliza \`active\` en los registros del destino.
- \`procesarConfiguracionAgentesSunarpAlEditar(e)\`: atiende ediciones manuales en el destino.
- \`verificarConfiguracionAgentesSunarpPendiente()\`: procesa inserciones hechas programáticamente por el Gestor.
- \`instalarDisparadoresConfiguracionAgentesSunarp()\`: instala los disparadores nuevos y elimina los disparadores antiguos de sincronización que administra este proyecto.

## Publicación en Google Apps Script

Este directorio contiene su propio \`.clasp.json\`. Para publicar el código, ejecutar \`clasp push\` desde este directorio.

La publicación del código no ejecuta la migración. Esta se ejecuta manualmente desde el editor de Apps Script, seleccionando \`migrarAgentesSunarpADataUnaVez()\` una sola vez.

Después de verificar los IDs transferidos, se puede retirar la pestaña antigua **Agentes Sunarp**. La hoja **data agentes sunarp** permanece como fuente CSV para las páginas web.

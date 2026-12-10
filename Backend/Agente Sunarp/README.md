# Backend/Agente Sunarp

## Alcance del proyecto

Este directorio contiene un proyecto independiente de Google Apps Script asociado a la hoja de cálculo que publica los datos de agentes y puntos de atención de SUNARP.

**No es el módulo o la vista «Agentes Sunarp» que pueda existir dentro de una aplicación Gestor de contenidos.** No contiene formularios, pantallas, CRUD ni una interfaz web de administración. Tampoco modifica el código de otros gestores.

Su única responsabilidad es preparar y mantener los registros de la pestaña **data agentes sunarp**, que son consumidos por las páginas web institucionales mediante la publicación CSV de Google Sheets.

## Flujo de datos

### Migración final de los registros existentes

La pestaña antigua **Agentes Sunarp** se conserva únicamente como fuente de una migración final. Mientras esa pestaña exista, se puede ejecutar manualmente la función:

    migrarAgentesSunarpADataUnaVez()

La función realiza una única reconstrucción de **data agentes sunarp**:

- Copia id, sede_id, distrito_id, nombre, direccion, referencia, url_destination y active.
- Obtiene sede desde el catálogo sede, usando sede_id.
- Obtiene distrito, provincia y departamento mediante la relación distritos → provincias → departamentos, usando distrito_id.
- Incorpora los campos de la única fila de config agentes: template, section, group, subgroup, block, mode, type y target.
- Convierte active a un valor booleano real.

**Atención:** la migración reemplaza las filas de datos existentes en data agentes sunarp por los registros reconstruidos desde la pestaña antigua. Debe ejecutarse una sola vez, antes de retirar la pestaña Agentes Sunarp. No debe volver a ejecutarse cuando el Gestor ya esté insertando directamente en el destino.

### Inserciones posteriores desde el Gestor de contenidos

Después de la migración, el Gestor de contenidos inserta los registros directamente en **data agentes sunarp**. La pestaña antigua Agentes Sunarp deja de participar en el flujo ordinario y no se utiliza para volver a sincronizar, reconstruir o sobrescribir los registros.

El proyecto aplica los valores de config agentes solamente a los campos de configuración que hayan quedado vacíos en las filas nuevas. No modifica los datos propios del agente ni sobrescribe valores de configuración que el Gestor ya haya enviado.

Para cubrir las inserciones programáticas realizadas por otro Apps Script, se instala un disparador periódico que revisa las filas pendientes cada minuto. Las ediciones manuales en data agentes sunarp también se atienden mediante un disparador de edición. Las escrituras realizadas por otro Apps Script no activan el evento onEdit; por eso se requiere la revisión periódica.

La función de instalación es instalarDisparadoresConfiguracionAgentesSunarp(). La migración final instala estos disparadores automáticamente al completarse.

## Contrato de la pestaña data agentes sunarp

Los encabezados y su orden son:

| N.° | Campo | Origen o uso |
|---:|---|---|
| 1 | id | Identificador del registro. |
| 2 | template | Configuración de config agentes. |
| 3 | section | Configuración de config agentes. |
| 4 | group | Configuración de config agentes. |
| 5 | subgroup | Configuración de config agentes. |
| 6 | block | Configuración de config agentes. |
| 7 | mode | Configuración de config agentes. |
| 8 | type | Configuración de config agentes. |
| 9 | sede_id | Clave de la sede. |
| 10 | sede | Nombre de la sede. |
| 11 | nombre | Nombre del agente o punto de atención. |
| 12 | departamento | Nombre del departamento. |
| 13 | provincia | Nombre de la provincia. |
| 14 | distrito_id | Código del distrito. |
| 15 | distrito | Nombre del distrito. |
| 16 | direccion | Dirección. |
| 17 | referencia | Referencia. |
| 18 | url_destination | Enlace de destino. |
| 19 | target | Configuración de config agentes. |
| 20 | active | Estado booleano del registro. |

El orden debe conservarse porque forma parte del contrato de publicación CSV. Los códigos territoriales deben mantenerse como texto para no perder ceros iniciales. active debe llegar como booleano (TRUE/FALSE en la hoja).

## Funciones principales

- migrarAgentesSunarpADataUnaVez(): migración final desde la estructura antigua. Reemplaza los datos del destino.
- procesarConfiguracionAgentesSunarpPendiente(): completa los campos de configuración vacíos en filas existentes del destino.
- procesarConfiguracionAgentesSunarpAlEditar(e): atiende ediciones manuales en el destino.
- verificarConfiguracionAgentesSunarpPendiente(): atiende mediante revisión periódica las inserciones hechas programáticamente por el Gestor.
- instalarDisparadoresConfiguracionAgentesSunarp(): instala los disparadores nuevos y elimina los disparadores antiguos de sincronización que administra este proyecto.

## Publicación en Google Apps Script

Este directorio contiene su propio .clasp.json. Para publicar el código, ejecutar clasp push desde este directorio. La publicación del código no ejecuta la migración: esta se realiza manualmente desde el editor de Apps Script, seleccionando migrarAgentesSunarpADataUnaVez() una sola vez.

Después de verificar la información migrada y que el Gestor inserte directamente en data agentes sunarp, se puede retirar la pestaña antigua Agentes Sunarp. La hoja data agentes sunarp permanece como fuente CSV para las páginas web.

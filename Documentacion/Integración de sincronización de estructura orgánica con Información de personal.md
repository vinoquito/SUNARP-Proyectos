# Integración de cambios de estructura orgánica con Información de personal

## Proyectos y dependencias reales

**Emisor:** `Backend/Gestor de intranet SUNARP/`, rama `feat/directorio-personas-datos-asignaciones`.

**Receptor:** `Backend/Información de personal/Código.js`, rama `feat/backend-informacion-personal`.

El proyecto receptor tiene este Script ID, tomado de su `.clasp.json`:

```text
1D40Ire9lkpkvHHR6O3QQ3uBYUb6DS-NbDigldgXGpUkbRoLBeDCzzjnk
```

El Gestor lo declara en `appsscript.json` como la biblioteca `INFORMACION_PERSONAL_RECEIVER`, versión `0` y modo de desarrollo, siguiendo el patrón de la biblioteca `AGENTE_SUNARP_RECEIVER`.

El proyecto de Información de personal está vinculado al libro **Directorios telefónicos**. Su ID es el mismo que la fuente `DIRECTORY` declarada en `Backend/Gestor de intranet SUNARP/AppConfig.js`:

```text
1voZ8scqmrhy06J18cS1_rCPrxQADRXUq49x8Owxbg6E
```

La función receptora abre expresamente ese libro con `SpreadsheetApp.openById()`. No depende del contexto `getActiveSpreadsheet()` del proyecto que realiza la llamada.

## Origen y momento de la solicitud

La solicitud se genera exclusivamente desde el servicio del Gestor que escribe en `MASTER_DATA.estructura_org`. No se origina en Información de personal ni en eventos de la fórmula `IMPORTRANGE`.

La solicitud se realiza únicamente después de que SUNARP Core confirma la escritura maestra.

| Operación del CRUD | Acción enviada |
|---|---|
| Crear estructura orgánica | `CREATE` |
| Editar estructura orgánica | `UPDATE` |
| Activar o desactivar estructura orgánica | `CHANGE_STATUS` |
| Eliminar estructura orgánica | `DELETE` |
| Guardar una reorganización con cambios | `REORGANIZE` |

Una reorganización produce una sola solicitud después de `updateRecordsByIdBatch`, independientemente del número de filas modificadas.

No se solicita sincronización al consultar catálogos, abrir el organizador, generar una vista previa, mover elementos sin guardar, cancelar una edición ni guardar una reorganización sin cambios.

## Ejecución de la sincronización

Después de que SUNARP Core confirma la escritura en `MASTER_DATA.estructura_org`, el Gestor invoca directamente la biblioteca `INFORMACION_PERSONAL_RECEIVER`.

El libro **Directorios telefónicos** mantiene sus catálogos, incluida la pestaña `estructura_org`, mediante el mecanismo de réplica existente (`IMPORTRANGE`). El flujo de integración no vuelve a consultar `MASTER_DATA`, no calcula firmas SHA-256, no compara filas ni incorpora esperas o sondeos sobre el espejo.

La función receptora valida `requestId`, origen, sistema emisor, entidad y operación. A continuación ejecuta directamente:

```javascript
sincronizarDataServidores()
```

La función existente abre el libro Directorios telefónicos mediante `DATA_SERVIDORES_CONFIG.SPREADSHEET_ID`, lee sus tablas y catálogos disponibles y reconstruye conjuntamente. Para `REORGANIZE`, el emisor envía además la instantánea completa de `estructura_org` de la sede afectada. El receptor sustituye en memoria las filas de esa sede por la instantánea recién guardada antes de calcular las rutas; de ese modo la publicación no depende del recálculo inmediato de `IMPORTRANGE`. La pestaña espejo no se escribe ni se altera. Para altas, ediciones y cambios de estado se aplican en memoria los registros completos recibidos; para eliminaciones se retiran los IDs indicados:

- `data servidores`
- `data telefonos`
- `data anexos ambientes`

De esta manera, cada guardado confirmado de `estructura_org` solicita una reconstrucción de las salidas derivadas. No se instala ningún disparador adicional ni se espera a que una comparación del espejo autorice la ejecución.

## Función receptora y salidas

El Gestor invoca:

```javascript
INFORMACION_PERSONAL_RECEIVER.sincronizarEstructuraDesdeGlobalParameters(request)
```

El receptor ejecuta una sola vez `sincronizarDataServidores()`. Esta función reconstruye conjuntamente las tres salidas derivadas. El receptor devuelve `success: true` junto con el resumen de filas publicadas; si falla la reconstrucción, devuelve el error producido por `sincronizarDataServidores()`.

## Comportamiento del emisor ante errores

El guardado en `Global parameters` y la sincronización son dos resultados distintos:

- Si SUNARP Core no confirma la escritura maestra, no se solicita sincronización.
- Si la escritura maestra se confirma y el receptor falla, el registro permanece guardado.
- El Gestor devuelve `success: true` para la escritura e incluye `synchronization.success: false` y el detalle del fallo.
- La interfaz informa que el cambio quedó guardado, pero que la sincronización está pendiente o falló. No comunica que el guardado principal se revirtió.

## Sincronización inicial y despliegue

La llamada automática cubre los cambios que se guarden después de instalar esta integración. Para incorporar al directorio los cambios que ya existían, después de subir el código del proyecto Información de personal se debe ejecutar **una vez** `sincronizarDataServidores()` manualmente desde ese proyecto.

Para desplegar los cambios:

1. En `Backend/Información de personal`, ejecutar `clasp push` para publicar el receptor y la apertura explícita del libro.
2. En `Backend/Gestor de intranet SUNARP`, ejecutar `clasp push` para incorporar la biblioteca receptora y la invocación directa desde el emisor.
3. Ejecutar una vez `sincronizarDataServidores()` en Información de personal para reconstruir el estado actual.
4. Probar un cambio nuevo en `estructura_org` desde el CRUD y comprobar que el resultado de la operación informa `synchronization.status: COMPLETED`.

La cuenta con la que se ejecuta el Web App del Gestor debe tener acceso de edición al libro Directorios telefónicos para que la biblioteca pueda publicar las tres salidas.

No se requiere instalar disparadores para esta integración entre proyectos.

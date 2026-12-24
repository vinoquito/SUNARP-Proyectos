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

## Verificación del espejo

Después de la escritura, el emisor consulta nuevamente `MASTER_DATA.estructura_org` mediante `SUNARPCore.listRecordsFromSources()` y calcula una firma SHA-256 de la instantánea completa.

La firma se calcula sobre los siete campos de la estructura, canonizados y ordenados por `id`:

```text
id, sede_id, parent_id, tipo_estructura_id, name, order, active
```

El receptor abre el libro Directorios telefónicos y compara esa firma con los valores actuales de su pestaña espejo `estructura_org`. Consulta el espejo cada 2 segundos, hasta un máximo de 60 segundos.

Esto permite verificar también cambios que solo alteren `order` o `active`, además de altas, ediciones, eliminaciones y cambios de `parent_id`. La comparación no depende del orden físico de las filas.

**Si el espejo no coincide, la función no ejecuta la reconstrucción** y devuelve un error concreto. No publica datos utilizando una jerarquía anterior ni declara éxito anticipadamente.

La fórmula `IMPORTRANGE` continúa siendo el mecanismo de réplica de los catálogos en el libro Directorios telefónicos; no es el disparador de la sincronización. El disparador funcional entre proyectos es la llamada de biblioteca desde el CRUD del Gestor, seguida de la verificación explícita del espejo.

## Función receptora y salidas

El Gestor invoca:

```javascript
INFORMACION_PERSONAL_RECEIVER.sincronizarEstructuraDesdeGlobalParameters(request)
```

El receptor valida `requestId`, origen, sistema emisor, entidad, operación y firma esperada. Cuando confirma que el espejo está actualizado, ejecuta una sola vez:

```javascript
sincronizarDataServidores()
```

Esta función reconstruye conjuntamente las tres salidas del proyecto:

- `data servidores`
- `data telefonos`
- `data anexos ambientes`

El receptor devuelve `success: true` junto con la firma verificada y el resumen de filas publicadas. Si el espejo no se actualiza dentro del límite de espera o falla la reconstrucción, devuelve un error.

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
2. En `Backend/Gestor de intranet SUNARP`, ejecutar `clasp push` para incorporar la biblioteca receptora y el emisor con firma.
3. Ejecutar una vez `sincronizarDataServidores()` en Información de personal para reconstruir el estado actual.
4. Probar un cambio nuevo en `estructura_org` desde el CRUD y comprobar que el resultado de la operación informa `synchronization.status: COMPLETED`.

La cuenta con la que se ejecuta el Web App del Gestor debe tener acceso de edición al libro Directorios telefónicos para que la biblioteca pueda publicar las tres salidas.

No se requiere instalar disparadores para esta integración entre proyectos.

# Integración de cambios de estructura orgánica con Información de personal

## Origen de la solicitud

La solicitud se genera exclusivamente desde el servicio del Gestor que escribe en `MASTER_DATA.estructura_org`. No se origina en Información de personal ni en una fórmula `IMPORTRANGE`.

El servicio emisor es:

- `Backend/Gestor de intranet SUNARP/SiteOrganizationMaintenanceService.js`

La solicitud se realiza únicamente después de que SUNARP Core confirma la escritura maestra.

## Operaciones que generan una solicitud

| Operación del CRUD | Acción enviada |
|---|---|
| Crear estructura orgánica | `CREATE` |
| Editar estructura orgánica | `UPDATE` |
| Activar o desactivar estructura orgánica | `CHANGE_STATUS` |
| Eliminar estructura orgánica | `DELETE` |
| Guardar una reorganización con cambios | `REORGANIZE` |

La reorganización produce una sola solicitud después del lote `updateRecordsByIdBatch`, sin importar cuántos registros hayan cambiado.

No se solicita sincronización al consultar catálogos, abrir el organizador, generar una vista previa, mover elementos todavía no guardados, cancelar una edición ni guardar una reorganización sin cambios.

## Contrato del receptor

El proyecto de Información de personal debe exponer una función pública de biblioteca con esta firma:

```javascript
sincronizarEstructuraDesdeGlobalParameters(request)
```

La llamada se realiza desde el servidor del Gestor mediante la dependencia:

```javascript
INFORMACION_PERSONAL_RECEIVER.sincronizarEstructuraDesdeGlobalParameters(request)
```

El objeto `request` contiene:

- `requestId`: identificador único de la solicitud.
- `origin`: `GLOBAL_PARAMETERS`.
- `source`: `GESTOR_INTRANET_MANTENIMIENTOS`.
- `entity`: `estructura_org`.
- `operation`: una de las acciones de la tabla anterior.
- `siteId`: sede afectada, cuando corresponde.
- `recordIds`: identificadores de los registros afectados.
- `records`: valores esperados después de crear/editar/activar/desactivar, valores anteriores para eliminar o pares `id`, `parent_id`, `order` para reorganizar.

El receptor debe validar el origen, la entidad, la operación y los identificadores permitidos. No debe aceptar solicitudes del navegador ni exponer directamente `sincronizarDataServidores()`.

## Responsabilidades del receptor

Antes de reconstruir las salidas, el proyecto de Información de personal debe comprobar que su hoja espejo de `estructura_org` ya refleja los valores esperados en la solicitud. Para una eliminación, debe comprobar que el identificador ya no exista; para una reorganización, debe verificar todos los pares `parent_id` y `order` del lote.

La comprobación debe leer el espejo y comparar valores; no debe usar el evento de actualización de `IMPORTRANGE` como disparador. Si el espejo todavía no coincide, el receptor debe reintentar de forma acotada y devolver un resultado no exitoso si no logra confirmar la actualización.

Solo después de validar el espejo, el receptor invoca una vez:

```javascript
sincronizarDataServidores()
```

Para confirmar la finalización debe devolver, como mínimo:

```javascript
{ success: true, message: '...' }
```

Si el proceso falla o el espejo no está actualizado, debe devolver `{ success: false, message: '...' }` o lanzar un error. No debe informar éxito anticipadamente.

## Comportamiento del emisor ante errores

El guardado en `Global parameters` y la sincronización son dos resultados distintos:

- Si SUNARP Core no confirma la escritura maestra, no se solicita sincronización.
- Si la escritura maestra se confirma y el receptor falla, el registro permanece guardado.
- El Gestor devuelve `success: true` para la escritura e incluye `synchronization.success: false` y el detalle del fallo.
- La interfaz informa que el cambio quedó guardado, pero que la sincronización está pendiente o falló. No comunica que el guardado principal se revirtió.

## Dependencia externa pendiente

El repositorio contiene el emisor y sus pruebas, pero no contiene el proyecto Apps Script de Información de personal ni su identificador de biblioteca. Por ello, la dependencia `INFORMACION_PERSONAL_RECEIVER` y la función receptora todavía deben incorporarse al proyecto destino y registrarse en el manifiesto del Gestor. Hasta entonces, el emisor devuelve el estado `NOT_CONFIGURED`; no simula una sincronización completada.

Antes de habilitar la integración se debe revisar el código del proyecto destino, en particular `sincronizarDataServidores()`, la ubicación/estructura de la hoja espejo y el contrato de las otras dos salidas derivadas.

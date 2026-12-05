# CRUD de Documentos normativos SUNARP

**Rama de implementación:** `feat/directorio-personas-datos-asignaciones`  
**Módulo:** `MOD_DOC_NORMATIVOS` / `DOCUMENTOS_NORMATIVOS`  
**Estado:** implementación de código en revisión; pendiente sincronización y validación manual en Apps Script.

## 1. Fuentes de datos

El libro operativo es independiente:

- Spreadsheet ID: `1SSjAgEPPgbk3FWOm1_YFG4aEiaTx4VgVSw5NcmCw8uc`
- Clave de fuente en Gestor: `NORMATIVE_DOCUMENTS`
- Pestaña operativa: `data documentos normativos`

La configuración está en `Backend/Gestor de intranet SUNARP/AppConfig.js`. El módulo no consulta los libros DIRECTORY ni SECURITY para obtener sus datos operativos o catálogos.

### 1.1. Réplicas locales

El libro operativo debe disponer de las siguientes pestañas auxiliares, replicadas mediante `IMPORTRANGE`:

| Pestaña local | Fuente maestra |
|---|---|
| `tipo_documento_normativo` | `Global parameters.tipo_documento_normativo` |
| `sedes` | `Global parameters.sede` |
| `estructura_org` | `Global parameters.estructura_org` |

Las dependencias se declaran en `INTRANET_SOURCE_DEPENDENCIES.NORMATIVE_DOCUMENTS`. El servicio lee estas réplicas del mismo libro operativo y usa `listRecordsFromSourcesCached()`; Core compone las generaciones de cada réplica y de su maestro.

No se debe sustituir este patrón por consultas directas a otro libro operativo ni por lecturas del maestro cuando corresponde consumir la réplica.

## 2. Esquema y compatibilidad CSV

La pestaña `data documentos normativos` mantiene los nombres y la semántica de sus columnas consumidas por el proyecto externo Intranet.

Encabezados originales, en su orden:

```text
page
id
text
group
subgroup
sede
estructura_nivel_1
estructura_nivel_2
estructura_nivel_3
estructura_nivel_4
Tipo de documento normativo
código
versión
aprobado por
fecha de aprobación
observaciones
description
icon
block
mode
type
image_name
image_id
url_destination
target
order
state
```

La migración acordada hace lo siguiente:

1. Cambia el encabezado `state` a `active` en la misma posición.
2. Convierte los valores heredados reconocidos `Activo`/`Inactivo` y `TRUE`/`FALSE` a booleanos `TRUE`/`FALSE`.
3. Añade al final, sin desplazar las columnas CSV originales, `tipo_documento_normativo_id`, `sede_id` y `estructura_org_id`.
4. Resuelve las referencias y sincroniza los campos de nombres con los catálogos: `sede`, `Tipo de documento normativo` y los cuatro niveles organizacionales.
5. Conserva `page`, `id`, `text`, los metadatos de presentación y el enlace de destino con sus funciones originales.

El esquema resultante contiene todos los encabezados originales, con `active` en lugar de `state`, seguidos de:

```text
tipo_documento_normativo_id
sede_id
estructura_org_id
```

No se crean `published`, `local_id`, otro estado textual, ni identificadores redundantes por cada nivel organizacional. El campo `id` sigue identificando cada documento; `page` identifica la página común.

### 2.1. Catálogo maestro de tipos

`Global parameters.tipo_documento_normativo` es un catálogo común con encabezados `id,name`. Nombres registrados:

- Directiva
- Lineamiento
- Reglamento
- Procedimiento
- Manual
- Instructivo
- Mapa

Los IDs deben ser numéricos, únicos y persistentes. El servicio expone `assignNormativeDocumentTypeIds()`, protegida por administrador global, que conserva los IDs existentes y asigna valores numéricos a los vacíos una sola vez. No genera IDs a partir de filas, posiciones ni nombres y no vuelve a recalcular IDs existentes.

Después de asignar los IDs maestros, debe esperarse a que la pestaña auxiliar `tipo_documento_normativo` refleje los cambios de `IMPORTRANGE` antes de ejecutar la migración operativa.

No existe CRUD de este catálogo dentro de Documentos normativos: la administración corresponde a Global parameters.

### 2.2. Metadatos de presentación

Los campos `icon`, `block`, `mode`, `type`, `image_name` e `image_id` se mantienen para el consumidor Intranet. El formulario permite conservarlos/editar sus valores sin reinterpretar su semántica. `image_id` y `image_name` no se reutilizan para identificar el PDF. El enlace del documento se guarda exclusivamente en `url_destination`; `target` se conserva, con `_blank` como valor inicial sugerido para registros nuevos.

## 3. Jerarquía organizacional compartida

La jerarquía procede exclusivamente de `estructura_org.parent_id`, con `sede_id` y `order`. No se recorre `locales.parent_id` ni `estructura_local`.

SUNARP Core incorpora `CoreOrganizationHierarchy.js` y estas APIs públicas:

- `buildOrganizationHierarchy(records, options)`
- `getOrganizationAncestors(records, nodeId, options)`
- `getOrganizationDescendants(records, nodeId, options)`
- `resolveOrganizationPath(records, siteId, names, options)`

El módulo no construye índices, árboles, rutas ni recorridos propios de `parent_id`. El backend carga su réplica local, comprueba los ámbitos con `authorizationIsRecordInScope()`, filtra los nodos autorizados y entrega ese conjunto a la API de Core. El árbol resultante se usa tanto en los filtros como en el formulario.

La función de Core valida IDs duplicados, padres inexistentes o inactivos, cruces de sede y ciclos. La construcción de la jerarquía no concede acceso: la autorización sigue siendo una responsabilidad separada de Core Authorization y del servicio servidor.

La migración de los árboles locales que mantienen otros módulos queda fuera del alcance de esta implementación.

## 4. Permisos y ámbitos

El módulo existente utiliza exactamente estos permisos:

- `DOCUMENTOS_NORMATIVOS_VER`
- `DOCUMENTOS_NORMATIVOS_CREAR`
- `DOCUMENTOS_NORMATIVOS_EDITAR`
- `DOCUMENTOS_NORMATIVOS_PUBLICAR`
- `DOCUMENTOS_NORMATIVOS_ELIMINAR`

Matriz documentada:

| Rol | Ver | Crear | Editar | Publicar | Eliminar |
|---|---|---|---|---|---|
| `ROL_ADMIN` | Sí | Sí | Sí | Sí | Sí |
| `ROL_EDITOR` | Sí | Sí | Sí | No | No |
| `ROL_CONSULTA` | Sí | No | No | No | No |

Cada RPC valida el permiso en servidor con `_accessRequirePermission_()`, utiliza `_accessRunAudited_()` para escrituras y evalúa el ámbito por Core. El frontend solo refleja las capacidades devueltas; no sustituye la autorización.

Los ámbitos verificables por el esquema son `TOTAL`, `SEDE` y `ESTRUCTURA_ORG`. Para `ESTRUCTURA_ORG`, la evaluación de Core respeta `incluir_descendientes`.

El esquema no tiene `local_id`. Por ello, un usuario con ámbito exclusivamente `LOCAL` no puede obtener ni modificar documentos por inferencia de sede o unidad orgánica; Core deniega de forma segura. Un ámbito LOCAL no se amplía a otros ámbitos.

### 4.1. Publicación: definición pendiente

La matriz de permisos y el catálogo de operaciones definen `PUBLICAR` como una operación distinta de `CAMBIAR_ESTADO`. Sin embargo, la documentación vigente no precisa qué dato persistente cambia al publicar ni establece que publicación equivalga a activar un registro.

La columna heredada `state` se migra a `active` booleano. Esa decisión no demuestra que `active` sea el resultado de la operación PUBLICAR. Por tanto:

- No se implementa una transición PUBLICAR → `active = TRUE`.
- No se incorpora `published`, otro estado textual ni un permiso adicional.
- La respuesta del servidor informa al administrador cuando posee `DOCUMENTOS_NORMATIVOS_PUBLICAR` de que la semántica persistente aún no está definida.
- La interfaz no muestra una acción de publicación con efecto supuesto.
- Los registros nuevos se crean con `active = FALSE`; no existe todavía una operación documentada que permita activar o publicar esos registros dentro de este módulo.

Antes de habilitar publicación o activación, debe actualizarse el contrato funcional y de datos para precisar la diferencia o equivalencia, los valores afectados y la persistencia esperada.

## 5. Servicios y operaciones

Archivo: `Backend/Gestor de intranet SUNARP/NormativeDocumentsService.js`.

- `getNormativeDocumentsData()`: carga catálogos locales, construye la jerarquía autorizada y devuelve documentos que pasan referencias y ámbito.
- `saveNormativeDocument(payload)`: alta y edición; el servidor resuelve los IDs y los nombres canónicos y comprueba la sede, la estructura, el tipo y el ámbito.
- `deleteNormativeDocument(id)`: eliminación física autorizada y auditada.
- `assignNormativeDocumentTypeIds()`: asignación controlada de IDs al catálogo maestro común.
- `migrateNormativeDocumentsSchema()`: migración estructural controlada del libro operativo.

Las altas/ediciones conservan los metadatos CSV existentes, guardan las referencias canónicas y escriben los nombres correspondientes desde los catálogos. La ruta organizacional más específica se almacena como `estructura_org_id`; las columnas de texto de niveles se sincronizan para Intranet.

Las escrituras CRUD utilizan los métodos públicos de SUNARP Core. La migración del esquema se realiza con `runSourceWriteBatch()`, después de prevalidar todos los registros, y activa la invalidación de generaciones de la fuente. Las operaciones quedan auditadas por el wrapper compartido del Gestor.

## 6. Interfaz

Archivos:

- `Backend/Gestor de intranet SUNARP/ViewNormativeDocuments.html`
- `Backend/Gestor de intranet SUNARP/NormativeDocumentsScripts.html`

La página se incorpora al shell existente en `AppViews.html`, `Index.html` y a la navegación virtual de `Código.js`, bajo Gestión de contenidos. Requiere `DOCUMENTOS_NORMATIVOS_VER`.

La vista utiliza SUNARP UI para tabla, filtros/selectores, campos, botones, modal, confirmación, notificaciones y loader localizado. Los filtros de sede y estructura están dentro de la tarjeta. Los selectores en cascada consumen los nodos del árbol de Core; no reconstruyen la jerarquía. No se añade un renderer de tabla ni un sistema de formularios paralelo.

La tabla presenta denominación, tipo, código, sede, unidad orgánica, fecha y `active`. La acción de estado se muestra como indicador sin toggle: la matriz no define `DOCUMENTOS_NORMATIVOS_CAMBIAR_ESTADO`. Editar y Eliminar aparecen únicamente cuando la capacidad efectiva correspondiente está concedida.

## 7. Archivos y enlaces

La carga automatizada y la administración de Drive quedan fuera de esta etapa. El usuario autorizado ingresa manualmente el enlace en `url_destination`; se conserva `target`. Pueden utilizarse enlaces de gob.pe o Google Drive, siempre que sus permisos permitan la visualización por usuarios autenticados del dominio `sunarp.gob.pe`.

No se hacen públicos los documentos en Internet ni se conceden permisos generales de edición. No se almacena un identificador de PDF en `image_id` y no se incorpora `drive_file_id`.

## 8. Migración y verificación manual pendiente

Orden de ejecución después de sincronizar el código en el entorno de prueba:

1. Confirmar que el libro operativo tiene las pestañas auxiliares y las tres fórmulas `IMPORTRANGE` configuradas.
2. Ejecutar con administrador global `assignNormativeDocumentTypeIds()` una sola vez, solo si los IDs siguen vacíos.
3. Esperar la actualización de la réplica local `tipo_documento_normativo`.
4. Ejecutar con administrador global `migrateNormativeDocumentsSchema()`. La rutina cancela antes de escribir si detecta estados no reconocidos, IDs duplicados, referencias inexistentes, sede inconsistente, rutas orgánicas ambiguas o jerarquías inválidas.
5. Comprobar encabezados/valores CSV, las nuevas referencias y las columnas de presentación consumidas por Intranet.
6. Probar por separado ADMIN, EDITOR y CONSULTA; ámbitos TOTAL, SEDE y ESTRUCTURA_ORG, incluidos descendientes; y denegación segura de ámbito LOCAL exclusivo.
7. Validar los filtros, formularios, tabla, acciones, auditoría e invalidación de caché en Apps Script.

Estas migraciones no se ejecutan durante la edición del repositorio. No se han modificado las hojas de cálculo reales, ejecutado `clasp push`, ni validado visualmente la página en Apps Script.

## 9. Pendientes fuera de esta etapa

- Precisar la semántica y el efecto persistente de PUBLICAR en relación con `active`.
- Definir si existe una operación de activación distinta y qué permiso la autoriza, sin inventar un permiso.
- Migrar progresivamente los árboles locales de otros módulos a la API compartida.
- Corregir en una etapa transversal la desviación de Agentes SUNARP que consulta sedes desde `DIRECTORY.sede` en lugar de su propia réplica local.
- Automatizar la carga y gestión de archivos/carpetas en Drive.

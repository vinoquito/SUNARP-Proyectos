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
| `sede` | `Global parameters.sede` |
| `estructura_org` | `Global parameters.estructura_org` |
| `tipos_estructura` | `Global parameters.tipos_estructura` |

Las dependencias se declaran en `INTRANET_SOURCE_DEPENDENCIES.NORMATIVE_DOCUMENTS`. El servicio lee estas réplicas del mismo libro operativo y usa `listRecordsFromSourcesCached()`; Core compone las generaciones de cada réplica y de su maestro. La réplica `estructura_org` debe incluir `tipo_estructura_id`; `tipos_estructura` aporta el nombre visible del tipo para que los filtros jerárquicos usen denominaciones reales (por ejemplo, Órgano, Gerencia o Unidad funcional), igual que Información de personal. No se muestran rótulos artificiales de nivel 1, nivel 2, etc.

En particular, el libro operativo debe tener la pestaña local `tipos_estructura` con los encabezados `id`, `name` y `active`, replicada desde `Global parameters.tipos_estructura`. La fórmula de la celda A1 puede ser:

```gs
=IMPORTRANGE("1oIAWBuSE0SiwINa0v0KybCYiwKZFootQXoccwKDVBIE","tipos_estructura!A:C")
```

Debe autorizarse `IMPORTRANGE` cuando Google Sheets lo solicite. Esta réplica es necesaria para mostrar los nombres reales de los tipos orgánicos en los selectores.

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
3. Inserta `sede_id` inmediatamente después de `sede`.
4. Inserta `estructura_org_id` inmediatamente después de `estructura_nivel_4`.
5. Inserta `tipo_documento_normativo_id` inmediatamente después de `Tipo de documento normativo`.
6. Resuelve las referencias y sincroniza los campos de nombres con los catálogos: `sede`, `Tipo de documento normativo` y los cuatro niveles organizacionales.
7. Conserva `page`, `id`, `text`, los metadatos de presentación y el enlace de destino con sus funciones originales.

El esquema resultante conserva la secuencia original y coloca cada referencia junto a su campo descriptivo:

```text
sede | sede_id
estructura_nivel_1 | estructura_nivel_2 | estructura_nivel_3 | estructura_nivel_4 | estructura_org_id
Tipo de documento normativo | tipo_documento_normativo_id
```

La columna `active` reemplaza `state` en la misma posición original. La función inserta físicamente las tres columnas en esos puntos; no se requiere insertarlas manualmente.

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

Los IDs deben ser numéricos, únicos y persistentes. Para los siete nombres actuales, con todos los IDs vacíos, `assignNormativeDocumentTypeIds()` asignará una sola vez: Directiva = `1`, Lineamiento = `2`, Reglamento = `3`, Procedimiento = `4`, Manual = `5`, Instructivo = `6` y Mapa = `7`. La función está protegida por administrador global, conserva cualquier ID válido que ya exista y asigna los IDs faltantes a partir del máximo existente. No se escriben manualmente.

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

Al recortar la jerarquía para ámbitos `ESTRUCTURA_ORG`, se conservan las relaciones `parent_id` entre todos los nodos que permanecen autorizados. Core recibe `rootIds` únicamente para una raíz de ámbito cuyo padre directo quedó fuera del conjunto autorizado; no se debe convertir cada referencia de ámbito en raíz si su padre también está autorizado. Esto evita que ámbitos explícitos anidados desplacen hijos o nietos a la primera cascada.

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

El cambio del indicador `active` requiere el permiso separado `DOCUMENTOS_NORMATIVOS_CAMBIAR_ESTADO` (`operacion_id = CAMBIAR_ESTADO`). Este código aún no forma parte de los quince permisos de la tabla física documentada ni se ha asignado a roles; hasta que se aprovisione en `Global parameters.permisos` y en `RolPermiso`, la interfaz muestra el estado sin acción y el servidor deniega cualquier intento. No se reutiliza `DOCUMENTOS_NORMATIVOS_PUBLICAR`, porque publicar y activar/desactivar son operaciones distintas. La asignación del nuevo permiso a roles queda pendiente de definición.

El esquema no tiene `local_id`. Por ello, un usuario con ámbito exclusivamente `LOCAL` no puede obtener ni modificar documentos por inferencia de sede o unidad orgánica; Core deniega de forma segura. Un ámbito LOCAL no se amplía a otros ámbitos.

### 4.1. Operación PUBLICAR

La operación `PUBLICAR` no forma parte del CRUD implementado en esta etapa. No interviene en la creación, edición ni normalización de la columna `active`. Su eventual incorporación o eliminación del catálogo de operaciones queda pendiente de una decisión funcional separada.

## 5. Servicios y operaciones

Archivo: `Backend/Gestor de intranet SUNARP/NormativeDocumentsService.js`.

- `getNormativeDocumentsData()`: carga catálogos locales, construye la jerarquía autorizada y devuelve documentos que pasan referencias y ámbito.
- `saveNormativeDocument(payload)`: alta y edición; el servidor resuelve los IDs y los nombres canónicos y comprueba la sede, la estructura, el tipo y el ámbito.
- `deleteNormativeDocument(id)`: eliminación física autorizada y auditada.
- `setNormativeDocumentStatus(id, active)`: cambia `active` a booleano `TRUE/FALSE` mediante SUNARP Core, con permiso específico y auditoría.
- `assignNormativeDocumentTypeIds()`: asignación controlada de IDs al catálogo maestro común.
- `migrateNormativeDocumentsSchema()`: migración estructural controlada del libro operativo.

Las altas/ediciones conservan los metadatos CSV existentes, guardan las referencias canónicas y escriben los nombres correspondientes desde los catálogos. Los documentos nuevos nacen con `active = TRUE`, igual que los registros nuevos de los CRUDs de catálogos existentes; al editar se conserva el estado actual. La ruta organizacional más específica se almacena como `estructura_org_id`; las columnas de texto de niveles se sincronizan para Intranet.

Las escrituras CRUD utilizan los métodos públicos de SUNARP Core. La migración del esquema se realiza con `runSourceWriteBatch()`, después de prevalidar todos los registros, y activa la invalidación de generaciones de la fuente. Las operaciones quedan auditadas por el wrapper compartido del Gestor.

## 6. Interfaz

Archivos:

- `Backend/Gestor de intranet SUNARP/ViewNormativeDocuments.html`
- `Backend/Gestor de intranet SUNARP/NormativeDocumentsScripts.html`

La página se incorpora al shell existente en `AppViews.html` e `Index.html` y reutiliza la ruta ya registrada en `APP_DATA.Menu`: `CONTENIDOS > NORMATIVA > NORMATIVA_ADMIN` (`normativa-administrativa`). `Código.js` asigna a esa opción el permiso efectivo `DOCUMENTOS_NORMATIVOS_VER`; no crea una segunda opción de menú ni modifica la hoja `Menu`.

La vista utiliza SUNARP UI para tabla, filtros/selectores, campos, botones, modal, confirmación, notificaciones, estado inline y loader localizado. Los filtros comparten una sola barra en este orden: Sede, los selectores jerárquicos que correspondan y Tipo de documento al final. Los selectores de estructura son hermanos en esa misma barra y toman su etiqueta del `tipo_estructura_name` resuelto mediante `tipos_estructura`; cada selección habilita únicamente sus hijos directos, consumiendo `children` de la jerarquía de Core. No se muestran etiquetas artificiales por número de nivel. El conjunto de opciones no es todo el catálogo orgánico autorizado: se construye desde los `estructura_org_id` de los documentos visibles para la sede y agrega sus ancestros mediante `ancestorIds`. En cada nivel solo se ofrecen los hijos directos que pertenecen a esas rutas. Así se omiten ramas sin documentos, se mantienen los niveles intermedios y no se necesita un selector Local para limitar artificialmente el catálogo. No se muestra un selector Local: el esquema operativo de documentos no tiene `local_id`, pero esa omisión solo elimina el filtro de adscripción física; no elimina ni aplana niveles orgánicos. La cascada debe seguir la cadena real de `estructura_org.parent_id` desde cada raíz visible de la sede hasta sus hijos directos. Si el primer RPC de carga devuelve una respuesta nula, la interfaz repite automáticamente la consulta una vez, sin requerir salir de la página.

La tabla presenta únicamente denominación, tipo, código, sede, órgano/unidad y estado; no incluye la fecha de aprobación. Incluye las acciones Editar, Historial y Eliminar según corresponda. Historial utiliza el componente compartido y requiere `AUDITORIA_VER`. El estado utiliza `SUNARPUI.createStatusAction()` con el mismo indicador y acción inline de Información de personal; la autorización del cambio sigue siendo comprobada por el endpoint servidor con `DOCUMENTOS_NORMATIVOS_CAMBIAR_ESTADO`.

Los formularios muestran campos comprensibles para el usuario: denominación, tipo, sede, jerarquía orgánica, código, versión, aprobado por, fecha de aprobación, observaciones y enlace del documento. No exponen `description`, `group`, `subgroup`, `icon`, `block`, `mode`, `type`, `image_name`, `image_id`, `target` ni `order`. Al editar, el servicio conserva esos metadatos y el orden sin sobrescribirlos desde el formulario; al crear, quedan con los valores iniciales del servicio. La fecha se normaliza a `yyyy-MM-dd` para evitar mostrar marcas de tiempo ISO en el formulario.

## 7. Archivos y enlaces

La carga automatizada y la administración de Drive quedan fuera de esta etapa. El usuario autorizado ingresa manualmente el enlace en `url_destination`; se conserva `target`. Pueden utilizarse enlaces de gob.pe o Google Drive, siempre que sus permisos permitan la visualización por usuarios autenticados del dominio `sunarp.gob.pe`.

No se hacen públicos los documentos en Internet ni se conceden permisos generales de edición. No se almacena un identificador de PDF en `image_id` y no se incorpora `drive_file_id`.

## 8. Migración y verificación manual pendiente

Orden de ejecución después de sincronizar el código en el entorno de prueba:

1. Confirmar que el libro operativo tiene las cuatro pestañas auxiliares (`tipo_documento_normativo`, `sede`, `estructura_org`, `tipos_estructura`) y sus fórmulas `IMPORTRANGE` configuradas.
2. Ejecutar con administrador global `assignNormativeDocumentTypeIds()` una sola vez, solo si los IDs siguen vacíos.
3. Esperar la actualización de la réplica local `tipo_documento_normativo`.
4. Ejecutar con administrador global `migrateNormativeDocumentsSchema()`. La rutina cancela antes de escribir si detecta estados no reconocidos, IDs duplicados, referencias inexistentes, sede inconsistente, rutas orgánicas ambiguas o jerarquías inválidas.
5. Comprobar encabezados/valores CSV, las nuevas referencias y las columnas de presentación consumidas por Intranet.
6. Probar por separado ADMIN, EDITOR y CONSULTA; ámbitos TOTAL, SEDE y ESTRUCTURA_ORG, incluidos descendientes; y denegación segura de ámbito LOCAL exclusivo. Definir y aprovisionar el permiso `DOCUMENTOS_NORMATIVOS_CAMBIAR_ESTADO` y su asignación en `RolPermiso` antes de probar Activar/Desactivar.
7. Validar los filtros, formularios, tabla, acciones, auditoría e invalidación de caché en Apps Script.

Estas migraciones no se ejecutan durante la edición del repositorio. No se han modificado las hojas de cálculo reales, ejecutado `clasp push`, ni validado visualmente la página en Apps Script.

## 9. Pendientes fuera de esta etapa

- Decidir en una etapa posterior si la operación `PUBLICAR` permanece en el catálogo o se elimina. No forma parte del CRUD actual.
- Definir si existe una operación de activación distinta y qué permiso la autoriza, sin inventar un permiso.
- Migrar progresivamente los árboles locales de otros módulos a la API compartida.
- Corregir en una etapa transversal la desviación de Agentes SUNARP que consulta sedes desde `DIRECTORY.sede` en lugar de su propia réplica local.
- Automatizar la carga y gestión de archivos/carpetas en Drive.

# Experiencia transversal de navegación y tablas

**Ámbito:** Gestor de intranet SUNARP, SUNARP UI y resolución de autorización de SUNARP Core.

## Identidad visual
El encabezado compartido muestra únicamente «Gestor de contenidos Sunarp». El nombre proviene de `INTRANET_CONFIG.APP_NAME`; el componente de encabezado no agrega un monograma.

## Acciones de tablas
Todas las tablas que utilizan `SUNARPUI.createDataTable` reciben la acción de consulta «Ver» cuando el módulo no proporciona ya su propia acción de detalle. La vista es de solo lectura y muestra campos de negocio como texto, excluyendo identificadores técnicos simples, compuestos o en arreglos (por ejemplo, `id`, `persona_id`, `sede_ids`), metadatos internos y valores de auditoría no destinados a la ficha funcional. Cada columna puede personalizar su etiqueta, presentación o exclusión mediante `detailLabel`, `detailFormat` y `detailVisible`; un módulo puede definir `detailFields` para restringir y ordenar la ficha.

El rol efectivo se obtiene de la ruta activa del shell, cuyo `roleName` fue resuelto desde `auth.moduleAccess`. En las tablas de una ruta cuyo rol efectivo sea Editor se ocultan las acciones de fila Historial y Eliminar. Esta regla de presentación no sustituye la autorización de backend: cada servicio debe seguir validando permisos, ámbito y auditoría.

## Búsqueda, filtros y paginación
El DataTable compartido incorpora «Limpiar filtros» después del buscador. Restablece la búsqueda, los filtros internos y los filtros externos declarados en `externalFilters`; `onReset` y `onClearFilters` permiten sincronizar el estado de filtros que pertenecen al módulo.

El resumen y el tamaño de página se presentan antes de la tabla; la información de página y los botones «Anterior» / «Siguiente» permanecen debajo. La selección de formato de descarga se ubica a la derecha del resumen y del tamaño de página.

## Exportación
El DataTable ofrece Excel y PDF. En modo cliente, exporta todos los registros que cumplen la búsqueda y los filtros, aunque estén en páginas distintas. En modo servidor, utiliza `options.exportData({ search, filters, page, pageSize })` cuando el módulo proporciona una consulta de exportación; si no la proporciona, exporta la página que ya fue consultada, sin solicitar ni asumir registros adicionales. El listado de Usuarios de Administración de accesos recorre las páginas del servicio autorizado (hasta 100 registros por página) y exporta el conjunto completo filtrado.

Los datos exportados usan las columnas de la tabla, en el mismo orden, excluyendo las que declaren `exportable: false`. `exportValue` o `exportFormat` permiten presentar un valor específico; en su defecto se aplica `format` o el valor funcional de la columna. SUNARP UI carga SheetJS para archivos XLSX y jsPDF con AutoTable para PDF.

## Navegación y módulos autorizados
El menú se filtra en el servidor antes de entregarse al shell. Una ruta de módulo debe estar asociada a un permiso activo cuyo `modulo_id` corresponda a un módulo registrado y activo en el catálogo que ya viene en el contexto de autorización. Las únicas rutas sin permiso son las rutas públicas de inicio configuradas expresamente; los nodos contenedores se conservan solo cuando tienen descendientes visibles. No se muestran opciones deshabilitadas como sustituto de una autorización denegada.

La lógica reutiliza `auth.modules`, `auth.permissionsCatalog`, `auth.moduleAccess` y `hasPermission_` del Gestor/Core. No se agrega una consulta paralela ni una nueva API pública a SUNARP Core.

## Campos de detalle y exportación explícitos

Además del comportamiento general basado en columnas, el DataTable admite `recordFields` como arreglo o función. Cuando un módulo necesita que «Ver», Excel y PDF muestren los campos completos del formulario de edición, debe proporcionar una única definición funcional mediante esta opción.

Cada elemento puede identificar `key`, `label` y un `value(row)` para resolver campos derivados. SUNARP UI resuelve esa definición una sola vez para la ficha y las exportaciones, de modo que ambas operaciones conservan los mismos campos y el mismo orden. No se deben inferir los campos completos a partir de las columnas de la tabla ni exportar indiscriminadamente todas las propiedades del objeto.

Si el módulo no declara `recordFields`, se conserva el comportamiento general del componente: la ficha usa las columnas y las propiedades de negocio no técnicas del registro; la exportación usa las columnas exportables. Por ello, cada módulo con formulario más amplio que su tabla debe declarar el esquema funcional explícito.

Agentes SUNARP adopta este patrón mediante `AGENT_RECORD_FIELD_DEFINITIONS` y `recordFields: getAgentRecordFields`. La tabla muestra Agente, Sede, Ubicación resumida y Estado; la ficha y Excel/PDF muestran los campos editables y el identificador de solo lectura. Se omite Sede cuando el formulario la fija por ámbito y no la presenta como selector. El campo Estado no se exporta porque no forma parte del formulario de edición.

Información de personal tiene una ficha de lectura compuesta por persona y múltiples asignaciones. Su acción «Ver» sustituye el detalle genérico del DataTable y reutiliza el modal de SUNARP UI. La cabecera muestra fotografía, nombre, correo e identificador; los datos personales y cada tarjeta de asignación distribuyen los campos en dos columnas, con adaptación a una columna en pantallas estrechas. Las fechas se presentan como `dd/mm/aaaa`. El endpoint `getDirectoryPersonViewById()` exige `INFORMACION_PERSONAL_VER` en servidor; no reutiliza el endpoint de edición ni exige `INFORMACION_PERSONAL_EDITAR`. La consulta entrega solo las asignaciones que superan la autorización y el ámbito efectivos del solicitante. La fotografía se resuelve contra el origen público configurado en `INTRANET_PUBLIC_ORIGIN`, bajo `/intranet/imagenes/`, nunca contra el origen del iframe de Apps Script.

El historial de Información de personal también utiliza el componente compartido. Cada página consultada inicia el loader localizado mediante `beginLoading(content)`, que se libera en el `finally` de esa página; no se emplea el loader global.

## Disposición de resumen y paginación

- Resumen y selector de tamaño de página se colocan arriba de la tabla.
- El selector de descarga se ubica a la derecha de esa misma franja.
- El número de página y los botones «Anterior» / «Siguiente» permanecen debajo de la tabla.


### Rendimiento de Información de personal

El precalentamiento de contexto y el bootstrap de formulario no leen el conjunto completo de personas: utilizan las fuentes de catálogos agrupadas y cacheadas por SUNARP Core. «Ver» y «Editar» localizan la identidad por `persona_id`, mantienen la consulta autorizada de asignaciones y obtienen los datos personales por `servidor_id`. El historial conserva la caché central compartida y registra tiempos de autorización, consulta del índice y mapeo en el log del servidor.

### Exportación completa de Información de personal

El DataTable admite exportData también en modo cliente. El proveedor recibe las filas que ya cumplen la búsqueda y los filtros, sin limitarse a la página visible. Información de personal envía únicamente sus identificadores de asignación; el backend verifica que todos pertenezcan a la instantánea autorizada de la sede y devuelve los campos funcionales del formulario de edición.

recordFields define el conjunto y el orden de campos para XLSX y PDF. exportPdfColumns y exportPdfBody permiten una disposición PDF específica sin modificar el conjunto de datos de Excel. Información de personal utiliza estas opciones para agrupar el PDF por Sede → Local → Dependencia, y mantiene la ruta de dependencia completa, incluidos sus separadores « / ».

La exportación Excel utiliza xlsx-js-style para el encabezado negro con texto blanco. El encabezado PDF compartido utiliza gris claro. Los estilos son parte del archivo generado, no solo de la vista HTML.

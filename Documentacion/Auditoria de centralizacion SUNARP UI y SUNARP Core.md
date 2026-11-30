# Auditoría de centralización de SUNARP UI y SUNARP Core

## 1. Alcance y punto de partida

Auditoría de solo lectura realizada sobre la rama `feat/directorio-personas-datos-asignaciones`, HEAD
`8352344ef2af76b90701b19a71fff0a0d3ddef42`. El PR #1 continúa abierto,
en draft y sin merge.

Se revisaron los contratos de datos y permisos, las APIs públicas y la
implementación de SUNARP UI/Core, la configuración de fuentes del Gestor,
las vistas, los scripts y los servicios de las nueve secciones funcionales
existentes. No se modificaron datos de libros ni se desplegó código.

## 2. Contratos que condicionan la migración

- Los cinco catálogos maestros de autorización (`roles`, `permisos`,
  `modulos`, `tipos_ambitos`, `operaciones`) se resuelven en
  `Global parameters` mediante `INTRANET_SECURITY_CATALOG_SHEETS` y
  `getIntranetSecurityDataSource()`.
- `Seguridad` conserva usuarios, relaciones, ámbitos asignados y auditoría.
  Las pestañas `Sedes` y `EstructuraOrg` del libro Seguridad son réplicas,
  no fuentes maestras alternativas.
- Los catálogos de mantenimiento se mantienen en sus fuentes documentadas
  de Global parameters y las réplicas/dependencias actuales no se combinan.
- Información de personal conserva el modelo normalizado
  `personas`, `servidores datos personales` y `asignaciones`; una persona
  puede carecer de ficha personal y `active` permanece booleano.
- Los ámbitos TOTAL, SEDE, ESTRUCTURA_ORG y LOCAL conservan sus semánticas.
  Agentes SUNARP solo admite TOTAL/SEDE; las restricciones de los
  mantenimientos y la administración global de Seguridad no se amplían.
- Los eventos de auditoría siguen registrándose mediante el flujo común
  `_accessRunAudited_()` y SUNARP Core `appendAuditEvent()`; el contenido
  de los eventos sigue siendo específico de cada dominio.

## 3. Matriz de auditoría

| Funcionalidad | SUNARP UI/Core actual | Módulos que la utilizan | Duplicación detectada | Corrección necesaria |
|---|---|---|---|---|
| Tabla, búsqueda, filtros, paginación y acciones por fila | `SUNARPUI.createDataTable()` y `SUNARPUIDataTable`; `rowActions` es configurable y el renderizado/evento del botón pertenece a la biblioteca | Información de personal, Administración de accesos, Agentes SUNARP, Ubicación geográfica, Sedes y locales, Organización institucional, Datos del personal, Directorio telefónico y Seguridad | No hay una segunda implementación de la tabla principal. Información de personal conserva una tabla interna específica para editar las asignaciones de una persona | Mantener DataTable como componente común. Conservar la tabla interna de asignaciones por ser una edición relacional propia del dominio, no una segunda tabla de catálogo |
| Acciones de fila | DataTable ofrece `rowActions` con etiqueta, icono, variante, visibilidad, estado deshabilitado, título y callback | Los nueve módulos/secciones que presentan tablas | Las acciones de negocio se configuran localmente, como corresponde; no se duplica el renderer común de botones | Mantener la configuración de cada módulo y no crear otro renderer de acciones |
| Badge de estado con acción inline | UI solo ofrece `createBadge()`; DataTable admite contenido de celda personalizado, pero no existe un componente común badge + acción + confirmación + estado pendiente | Información de personal, Administración de accesos, Agentes SUNARP, Sedes y locales, Organización institucional, Datos del personal, Directorio telefónico y Seguridad | Cada consumidor monta el badge/texto, botón, evento, bloqueo temporal, llamada RPC y actualización local. Seguridad ni siquiera usa `createBadge()`. Ubicación geográfica no tiene esta columna | Incorporar un componente común configurable de estado/acción inline en SUNARP UI y migrar todos los consumidores afectados |
| Confirmación de operaciones | SweetAlert2 se carga desde UI, pero SUNARP UI no expone una API pública uniforme de confirmación | Información de personal, Administración de accesos, Agentes SUNARP, Ubicación geográfica, Sedes y locales, Organización institucional, Datos del personal, Directorio telefónico y Seguridad | Uso mezclado de `window.confirm()` y `Swal.fire()`, con opciones, mensajes y manejo de resultado repetidos localmente | Exponer una API común `confirmAction()`; permitir configuración del texto/estilo por operación y mantener cada callback de negocio en el módulo |
| Selectores | `SUNARPUI.createSelect()` existe y ya es consumido por Información de personal, Administración de accesos, Agentes SUNARP y Seguridad | Información de personal, Administración de accesos, Agentes SUNARP y Seguridad; los mantenimientos construyen varios selectores de forma local | Site/Organization, Geographic y Telephone vuelven a crear controles select directamente; otros módulos solo reutilizan el constructor básico y mantienen builders propios | Ampliar el contrato común de campos/selectores sin eliminar las cascadas, referencias ni reglas jerárquicas propias de cada entidad |
| Campos de formulario y botones | UI centraliza modales, pero no expone constructores públicos uniformes de campo y botón de formulario | Los nueve módulos tienen formularios o controles; con mayor presencia en Administración de accesos y los mantenimientos | Builders locales de input, textarea, etiqueta/campo, botón y grilla: `createInput/createTextarea/createField/createButton`, `makeField`, `geoField`, `addTextField/addSelectField`, `button`, etc. | Añadir primitivas configurables `createField()` y `createButton()`; migrar campos simples y mantener los formularios especializados/cascadas en el módulo |
| Modales | `SUNARPUI.openModal()` y `closeModal()` | Administración de accesos, Agentes SUNARP, Información de personal y los mantenimientos que editan registros | La apertura/cierre está centralizada; los módulos construyen contenido, campos y footer de acuerdo con la entidad | Reutilizar las APIs actuales; no crear otro motor de modales |
| Pestañas | `SUNARPUI.createTabs()` con navegación y callback | Administración de accesos, Ubicación geográfica, Sedes y locales, Organización institucional, Datos del personal, Directorio telefónico y Seguridad | No se detectó otra implementación del componente de pestañas | Mantener la API actual |
| Loaders | SUNARP UI dispone de loader global, `beginLoading()` y `beginSectionLoading()` | Los nueve módulos consumen loaders globales o localizados, directamente o mediante wrappers | Administración de accesos añade un overlay/spinner propio (`beginElementLoading()` y estilos de `ViewAccesos.html`); otros wrappers solo parametrizan el componente común | Migrar el overlay duplicado de Administración de accesos al loader compartido donde el contrato visual lo permita; conservar los wrappers que solo fijan destino/mensaje |
| Alertas y notificaciones | `SUNARPUI.notify()` y `showAlert()` | Los nueve módulos | Los wrappers locales de notificación delegan en UI y añaden fallback de error/consola; no se detectó un segundo sistema visual generalizado | Reutilizar las APIs existentes; no crear otro sistema de alertas |
| Lectura, consulta y CRUD | Core ya ofrece `listRecords`, `listRecordsFromSources`, `listRecordsFromSourcesCached`, `queryRecords`, `findRecordsByFields`, `searchRecordsByFields`, `insertRecord`, `updateRecord`, `deleteRecord` y operaciones compuestas | Los siete servicios: Directory, Access Management, Agents, Geographic Maintenance, Site/Organization Maintenance, Personnel/Telephone Maintenance y Security Maintenance | Los servicios conservan resolutores de fuente, validaciones de relaciones y reglas de negocio por entidad; no se identificó un motor CRUD paralelo completo | No crear otro motor CRUD. Mantener configuración/validación específica y usar las APIs Core existentes |
| Cambio de estado en servidor | Core expone `setRecordStatus(source,idField,id,statusField,statusValue,options)` | Directory, Agentes, Access Management y Seguridad ya lo usan; Site/Organization Maintenance y Personnel/Telephone Maintenance llaman a `updateRecord()` con `{active: boolean}` | Dos servicios vuelven a ejecutar como actualización genérica una operación que ya tiene API transversal | Cambiar esos dos consumidores a `setRecordStatus()`, conservando autorización, auditoría, respuesta y booleano TRUE/FALSE |
| Autorización | Core expone resolución de identidad/contexto, comprobación de permiso y ámbito; Access Management centraliza `_accessRequirePermission_()` y el contexto compartido | Los siete servicios del Gestor | Existen wrappers por módulo, pero codifican permisos y semánticas de ámbito distintas. Los requisitos TOTAL exclusivo de mantenimientos, TOTAL/SEDE de Agentes y administración global de Seguridad son restricciones propias, no duplicación que permita ampliar permisos | Mantener la comprobación en servidor y las restricciones de cada dominio. No reemplazar autorización por filtros visuales ni introducir ámbitos más amplios |
| Validación estructural y referencial | Core ofrece `validateRecord()` y `assertValidRecord()`; los servicios también verifican referencias/jerarquías de su entidad | Los siete servicios | Las validaciones de nombre único, jerarquía, código UBIGEO, sede/estructura/local, referencias y reglas de integridad son de dominio | Usar validación Core para estructura común; conservar validaciones de dominio y no inventar reglas genéricas |
| Auditoría | Core ofrece `appendAuditEvent()`; Access Management centraliza `_accessWriteAudit_()` y `_accessRunAudited_()` | Los siete servicios del Gestor utilizan el flujo común | Los constructores de payload varían por entidad, pero identifican acciones y datos de dominio; no son otro escritor de auditoría | Conservar el wrapper y el contrato Core. No borrar detalles de auditoría específicos |
| Caché e invalidación | Core centraliza `getOrBuildCachedValue()`, lecturas versionadas e `invalidateSourceCache()` | Los siete servicios | Los nombres de caché y listas de fuentes se definen localmente según dependencia funcional | Conservar claves/dependencias existentes; no abrir una optimización general de rendimiento |

## 4. Hallazgos por módulo

- **Información de personal / Directory**: consume DataTable, selectores, badge, modales, alertas, notificaciones y acciones superiores. Reimplementa el control inline de estado y confirmación de eliminación. Su editor jerárquico y su tabla de asignaciones son específicos del modelo normalizado y deben conservarse.
- **Administración de accesos**: consume DataTable, selectores, pestañas, badge, modales y notificaciones. Reimplementa el control inline de estado, confirmación, botones/campos y overlay localizado. Su paginación remota de Usuarios/Auditoría y sus editores de permisos/ámbitos son específicos.
- **Agentes SUNARP**: consume DataTable, selector común, badge, modales y notificaciones. Reimplementa estado inline y confirmación de eliminación; construye controles simples. Ubigeo, cascada territorial y los datos de sede son específicos.
- **Ubicación geográfica**: consume DataTable, pestañas, modal, loader y notificaciones. Mantiene builders locales de campos/botones y confirmaciones. La relación departamento-provincia-distrito, los códigos UBIGEO y sus validaciones son específicos.
- **Sedes y locales / Organización institucional**: consume DataTable, pestañas, badge, modal, loader y notificaciones. Reimplementa estado inline con confirmación, campos y algunos selectores. La generación de códigos, jerarquía de locales/estructura y protecciones referenciales son específicas.
- **Datos del personal / Directorio telefónico**: consume DataTable, pestañas, badge, modal, loader y notificaciones. Reimplementa estado inline con confirmación y constructores de campo. Sus entidades, dependencias entre catálogos y restricciones de integridad son específicas.
- **Seguridad**: consume DataTable, pestañas, selectores, modal, loader y notificaciones. Reimplementa estado inline/confirmación y su presentación del estado no usa el badge compartido. Las protecciones de catálogos esenciales y el requisito de administrador global son específicos.

## 5. Incidencia de la pestaña Permisos: diagnóstico de código

El contrato documentado fija `Modulos` en `Global parameters.modulos`, con
encabezados `modulo_id, codigo, nombre, descripcion, active`, y
`Permisos` en `Global parameters.permisos`, con
`permiso_id, codigo, modulo_id, operacion_id, descripcion, active`.

El código actual sigue este camino:

1. `AppConfig.js` enruta `Modulos` y `Permisos` a MASTER_DATA mediante
   `INTRANET_SECURITY_CATALOG_SHEETS` y
   `getIntranetSecurityDataSource()`.
2. `_accessLoadPermissionCatalogs_()` solicita los tres catálogos
   `modules`, `operations` y `permissions` desde esas fuentes.
3. `_getAccessManagementTabData_('permissions')` relaciona
   `permissions.modulo_id` con `modules.modulo_id` y devuelve
   `modulo_nombre` desde `modules.nombre`.
4. El loader de `renderActiveTab()` asigna `result.modules` y
   `result.permissions` a `state.data`.
5. En `renderPermissions()`, el selector tiene la opción
   `__ALL__`, pero su valor inicial se pasa como cadena vacía y el
   filtrado descarta todas las filas cuando no hay selección.

Por tanto, en la entrada inicial de la pestaña el problema verificable en
el código es el filtro inicial vacío: la tabla recibe cero permisos hasta
que se selecciona expresamente un módulo o “Todos los módulos”. La
búsqueda alternativa del frontend, que vuelve a resolver el nombre y
asigna `—`, no corrige ese estado inicial y puede ocultar un contrato
inconsistente.

La corrección prevista es iniciar el selector en `__ALL__`, renderizar
exclusivamente el `modulo_nombre` producido por el servidor y validar la
relación de cada permiso con el catálogo maestro, sin sustituir un
identificador no relacionado por un texto inventado. El test actual verifica
la respuesta backend con un fixture y busca cadenas estáticas; no ejecuta
el flujo de selección/renderizado del navegador, por lo que debe ampliarse.

## 6. Cambios delimitados para las fases siguientes

### Fase 2 — SUNARP UI/Core

- SUNARP UI: incorporar las APIs reutilizables `createStatusAction()`,
  `confirmAction()`, `createField()` y `createButton()`, con pruebas
  propias. La configuración debe admitir permisos/visibilidad, variantes,
  estado pendiente, mensajes de confirmación y callback asíncrono.
- SUNARP Core: no crear duplicados de repositorio, autorización, validación,
  caché o auditoría: esas APIs ya están en la biblioteca. La capacidad de
  cambio de estado ya existe como `setRecordStatus()`; se migrarán los
  servicios que aún escriben `active` mediante `updateRecord()`.
  No se identifica en esta auditoría una operación CRUD genérica adicional
  que justifique otra API Core.

### Fase 3 — consumidores

Migrar el control inline de estado, confirmaciones y campos/botones simples
en Directory, Access Management, Agents SUNARP, Geographic Maintenance,
Site/Organization Maintenance, Personnel/Telephone Maintenance y Security.
Conservar configuración de filas y reglas de negocio; no dejar copias del
comportamiento visual transversal.

### Fase 4 — Permisos

Aplicar el diagnóstico anterior con prueba de integración del contrato de
respuesta y del valor inicial del filtro/renderizado.

### Fase 5 — regresión

Ejecutar `node --test tests/*.test.cjs`, ampliar pruebas de SUNARP UI/Core y
verificar las ejecuciones de GitHub Actions asociadas a cada commit. La
validación automatizada no se presentará como prueba visual en Apps Script.

## 7. Fuera de alcance

No se incluye optimización general de rendimiento, reconstrucción de
cachés, cambios de infraestructura, cambios en fuentes/esquemas, corrección
de datos reales, despliegue, `clasp push`, modificación de `main` ni
merge del PR.

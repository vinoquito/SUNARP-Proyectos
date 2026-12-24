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

## 6. Implementación ejecutada por fases

### Fase 2 — SUNARP UI/Core (implementada)

- Se añadieron a SUNARP UI `createStatusAction()`, `confirmAction()`,
  `createField()` y `createButton()`; la API existente `createSelect()`
  se conserva y se reutiliza dentro de los constructores comunes.
- `createStatusAction()` centraliza badge, acción inline, visibilidad por
  capacidad, confirmación opcional, bloqueo durante la operación y
  actualización visual. El callback mantiene la llamada de negocio del
  módulo.
- `createField()` admite input, textarea, select y envoltura de un control
  ya creado por el módulo, preservando cascadas y valores preparados.
- SUNARP Core no recibió otro motor CRUD ni APIs duplicadas. Se reutilizó
  `setRecordStatus()` desde Site/Organization y Personnel/Telephone, que
  antes usaban `updateRecord(..., {active})`.

### Fase 3 — consumidores (implementada)

- Información de personal / Directory, Administración de accesos, Agentes
  SUNARP, Ubicación geográfica, Sedes y locales, Organización institucional,
  Datos del personal, Directorio telefónico y Seguridad mantienen sus vistas
  y reglas de dominio y consumen las APIs comunes donde corresponde.
- Los seis consumidores que muestran estado inline usan
  `SUNARPUI.createStatusAction()`; las confirmaciones de los siete scripts
  de módulo pasan por `SUNARPUI.confirmAction()`.
- Los siete scripts delegan los constructores de campos simples en
  `SUNARPUI.createField()`. Los botones comunes usados por Administración
  de accesos, Ubicación geográfica, Seguridad y el editor relacional de
  asignaciones de Directory usan `SUNARPUI.createButton()`.
- Directory conserva la edición relacional y sus validaciones jerárquicas,
  pero ya no crea localmente botones ni textarea. Administración de accesos
  dejó de mantener un overlay propio y usa el loader localizado de UI.
- Se conservaron las acciones configuradas en DataTable, la tabla específica
  de asignaciones, los checkboxes de selección de permisos y los controles
  dinámicos de opciones cuando forman parte de un editor/cascada de dominio.

### Fase 4 — Permisos (implementada)

- El servicio construye una relación indexada por `modulo_id` a partir del
  catálogo maestro `Global parameters.modulos` y devuelve
  `modulo_nombre` desde `modulos.nombre`.
- La respuesta rechaza módulos con identificador/nombre vacío, identificadores
  duplicados y permisos que apunten a un `modulo_id` inexistente. No se
  generan nombres de reemplazo.
- El selector de la vista inicia en `__ALL__` y la tabla muestra el
  `modulo_nombre` entregado por el servicio; se eliminó la búsqueda
  alternativa en frontend y el placeholder `—` que ocultaba inconsistencias.
- Se amplió la prueba de servicio para comprobar nombres, relación huérfana y
  filtro inicial.

### Fase 5 — regresión (ejecutada)

- GitHub Actions, ejecución `46537742383`, job `142268067357`:
  **430 pruebas aprobadas, 0 fallidas**.
- Se incorporaron pruebas para APIs de SUNARP UI, integración de los
  consumidores, cambio de estado, confirmaciones, campos/botones, loader
  compartido y relación de nombres en Permisos.
- La validación realizada es automatizada. No se declara una prueba visual
  real en Apps Script, porque no se hizo despliegue ni `clasp push`.


## 7. Fuera de alcance

No se incluye optimización general de rendimiento, reconstrucción de
cachés, cambios de infraestructura, cambios en fuentes/esquemas, corrección
de datos reales, despliegue, `clasp push`, modificación de `main` ni
merge del PR.


## 8. Matriz final de centralización

| Capacidad compartida | API común final | Consumidores efectivos |
|---|---|---|
| Tabla, búsqueda, filtros, ordenamiento, paginación y acciones de fila | `SUNARPUI.createDataTable()` / `SUNARPUIDataTable` | Las nueve secciones funcionales; configuración y callbacks propios de cada entidad |
| Estado con badge y acción inline | `SUNARPUI.createStatusAction()` | Directory, Administración de accesos, Agentes SUNARP, Sedes/Locales, Organización institucional, Datos del personal/Directorio telefónico y Seguridad (seis scripts, que cubren ambas secciones de mantenimiento) |
| Confirmación | `SUNARPUI.confirmAction()` | Los siete scripts de módulo, sin `window.confirm()` ni `Swal.fire()` locales |
| Campos simples y envoltura de controles existentes | `SUNARPUI.createField()` | Los siete scripts de módulo |
| Selectores | `SUNARPUI.createSelect()` y `createField({kind:'select'})` | Directory, Access Management, Agents, Geographic, Site/Organization, Personnel/Telephone y Security |
| Botones comunes | `SUNARPUI.createButton()` | Access Management, Geographic Maintenance, Security Maintenance y editor relacional de Directory |
| Loader localizado | `SUNARPUI.beginSectionLoading()` | Administración de accesos; sus demás módulos conservan loaders comunes o wrappers que solo fijan destino/mensaje |
| Lectura, CRUD, validación, autorización, caché e invalidación, auditoría | APIs ya existentes de SUNARP Core | Los servicios de los siete dominios; no se creó un motor paralelo |
| Cambio de estado en fuente | `SUNARPCore.setRecordStatus()` | Directory, Access Management, Agents, Security, Site/Organization y Personnel/Telephone |

La centralización no elimina la configuración de dominio: los textos, visibilidad,
permisos, callbacks RPC, reglas de cascada, validaciones referenciales y
presentación de datos siguen siendo responsabilidad del módulo cuando son
específicos de su entidad.

## 8.1. Extensión posterior: jerarquía organizacional compartida

En la rama `feat/directorio-personas-datos-asignaciones` se incorpora `Backend/SUNARP Core/CoreOrganizationHierarchy.js`, con estas APIs públicas:

- `buildOrganizationHierarchy(records, options)`
- `getOrganizationAncestors(records, nodeId, options)`
- `getOrganizationDescendants(records, nodeId, options)`
- `resolveOrganizationPath(records, siteId, names, options)`

Core centraliza la validación de identificadores, referencias padre-hijo, sede, nodos inactivos y ciclos; genera rutas y descendientes a partir de `estructura_org.parent_id`. No consulta hojas ni sustituye la autorización. La salida de cada nodo incluye también `orderPath` para ordenar por la ruta completa. De forma predeterminada se omiten nodos inactivos; `includeInactive: true` permite resolver rutas históricas y no debe utilizarse para poblar selectores activos. El servicio consumidor resuelve su pestaña auxiliar local, aplica la autorización con `authorizationIsRecordInScope()` y entrega a Core únicamente los nodos que puede presentar. SUNARP UI conserva la construcción visual de los selectores; no implementa el algoritmo de jerarquía.

Documentos normativos fue el primer consumidor de la API pública. En la revisión actual también se completó la integración de **Información de personal** con la misma API.

**Información de personal — integración completada en esta revisión:**

- El backend construye `catalogs.organizationHierarchy` mediante `SUNARPCore.buildOrganizationHierarchy()` para la instantánea restringida a la sede y para los catálogos del formulario.
- Las rutas de `estructura_local` utilizan `node.path`; los filtros de estructura y los ancestros contextuales utilizan `node.ancestorIds`; el ordenamiento usa `node.orderPath`. El servicio ya no mantiene recorridos propios de `estructura_org.parent_id` para esas operaciones.
- El frontend crea únicamente un mapa de búsqueda por ID sobre los nodos de Core. Las cascadas leen `hierarchy.roots`, `node.children`, `ancestorIds` y `pathParts`; se retiraron los índices DFS, rutas, relaciones padre-hijo e intervalos de subárbol reconstruidos en la página.
- Las reglas de visibilidad por ámbito, la selección del Local y el conjunto de nodos que tienen asignaciones autorizadas siguen siendo responsabilidad del Gestor. No constituyen otra implementación del árbol ni sustituyen la autorización de Core.

**Agentes SUNARP no consume un árbol organizacional.** La inspección de `AgentsSunarpService.js`, `AgentsSunarpScripts.html` y su contrato físico confirma que su cascada departamento → provincia → distrito es geográfica. No contiene una referencia a `estructura_org` ni a `locales`, por lo que no corresponde migrarla a `CoreOrganizationHierarchy`. Si la centralización realizada para Agentes se refiere a esa cascada territorial, es una lógica geográfica diferente de la jerarquía organizacional del punto 10. El servicio reutiliza `authorizationIsRecordInScope()` de Core para comprobar `TOTAL` exclusivo y `SEDE`.

La alineación de la fuente de sedes de Agentes también se mantiene: el selector lee la réplica local `AGENTS_SUNARP.sede`, cuya dependencia maestra `MASTER_DATA.sede` está declarada en `AppConfig.js`; no consulta `DIRECTORY.sede`.

La auditoría de los otros módulos debe seguir por separado. Esta actualización no declara migrados los selectores organizacionales de Administración de accesos ni de los mantenimientos que aún puedan construir jerarquías propias.

### 8.2. Verificación del punto 10: resultado actual

El requisito de que no existía una API pública genérica quedó superado por la implementación de `CoreOrganizationHierarchy.js`. En la rama actual, los cuatro métodos públicos están presentes en el contrato de Core y se ejercitan mediante `tests/core-organization-hierarchy.test.cjs` y `tests/core-public-contract.test.cjs`.

La cobertura que debe conservarse comprende:

- Índice de nodos, raíces y relaciones de hijos mediante `parent_id`.
- Rutas completas, antecesores, descendientes y orden de cada nivel de la ruta.
- Rechazo de IDs duplicados, padres inexistentes/inactivos, ciclos y relaciones entre sedes.
- Inclusión opcional de nodos inactivos para reconstruir rutas históricas, sin cambiar el comportamiento predeterminado de selectores activos.

Core construye y valida el árbol. CoreAuthorization/DataQuery mantienen la comprobación de permisos y ámbitos. El Gestor limita la presentación a los registros y nodos que corresponden a su módulo. Esta separación evita duplicar el motor de jerarquía o confundir la disponibilidad visual de un nodo con una autorización.

### 8.3. Validación y requisito de biblioteca

La validación automatizada correspondiente a la integración de Información de personal terminó correctamente en GitHub Actions: ejecución `48942634751`, commit `2a90ec816e61d63e7bf6fb8f98f69adf4f1d8e2c`, con 505 pruebas aprobadas, 0 fallidas y 0 omitidas.

El manifiesto del Gestor (`Backend/Gestor de intranet SUNARP/appsscript.json`) referencia `SUNARPCore` con `version: "16"` y `developmentMode: true`. En este modo Apps Script ignora el número de versión y utiliza el código actual del proyecto de biblioteca. El uso de HEAD es apropiado para desarrollo por usuarios con acceso de edición a SUNARP Core; no garantiza que los usuarios finales de una implementación desplegada tengan acceso a ese head de desarrollo.

**Antes de distribuir a usuarios del dominio:** crear una versión publicada de SUNARP Core que incluya `buildOrganizationHierarchy` y las demás funciones de la API, y actualizar el manifiesto del Gestor a esa versión con `developmentMode: false`. El número se debe obtener de la versión creada en Apps Script; no puede inferirse del repositorio. No se ha creado una versión de biblioteca, ejecutado `clasp push` ni desplegado el Gestor en esta etapa.

## 9. Commits de la etapa

| Fase | Commit | Descripción |
|---|---|---|
| 1 | `67974f9fad28e09030d7d6b17c7b620009b24939` | Auditoría de arquitectura y contratos |
| 2 | `90cf363e9955c4ff93073a42a84c1ad1fdfd31e0` | Componentes comunes de SUNARP UI |
| 3 | `b8fd99b345dabfdc458ef41503d200e5eaa596c0` | Estado/confirmación: Directory, Access, Agents, Geographic y Site/Organization |
| 3 | `9acbc77538012aaf26a7627b5118e2c510dfb418` | Estado/confirmación: Personnel/Telephone y Security; uso de Core `setRecordStatus()` |
| 3 | `4671c744ad3a7b769b7ec3aece8e3ef792efdb72` | Constructores de campos comunes |
| 3 | `882ad3661693a09b0b998c2319fb6f5e0c4a5541` | Botones, campos y loader localizado comunes |
| 4 | `eaf40614443254b69f2946c14c8dc48e0d1d5d42` | Relación de permisos con catálogo maestro y filtro inicial |
| 5 | `36079fa338e5133c2c546ab15d69bfe3ec116573` | Alineación de mocks y pruebas al contrato compartido |
| 3 | `5cbd91a6d4b444ddadb5e7a22245241fc8d92499` | Botones y textarea del editor relacional de Directory centralizados |

## 10. Pendiente de validación fuera de CI

Queda pendiente la comprobación visual y funcional en el entorno de prueba de
Apps Script, sin despliegue desde esta etapa: revisar la disposición de los
nuevos botones/campos comunes, el comportamiento en navegador de la acción
inline y la vista inicial de Permisos con los catálogos reales. El CI valida
contratos y regresiones automatizadas; no sustituye esa comprobación visual.

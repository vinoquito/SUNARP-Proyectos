# Servicios en Línea SUNARP

Documentación del proyecto frontend ubicado en:

\`Frontend/serviciosenlinea/portal/\`

Este README se mantiene en la raíz de \`Frontend/serviciosenlinea\` para documentar el proyecto y para que GitHub muestre esta carpeta con su nombre propio. **La aplicación permanece dentro de \`portal\`, respetando la estructura de la copia local.**

## 1. Descripción general

Servicios en Línea SUNARP es un portal web multipágina construido con HTML, CSS y JavaScript ejecutados directamente en el navegador. Las páginas comparten navegación, pie de página, estilos y componentes visuales.

En la versión revisada no se encontró un proceso de compilación ni un manifiesto de dependencias de Node.js dentro de \`portal\`. Los archivos se sirven directamente desde el servidor web.

La página principal es:

- \`portal/index.html\`

## 2. Estructura del proyecto

\`\`\`text
Frontend/
└── serviciosenlinea/
    ├── README.md
    └── portal/
        ├── index.html
        ├── servicios-gratuitos.html
        ├── consulta-de-verificadores.html
        ├── consulta-registral-para-municipalidades-y-gobiernos-regionales.html
        ├── registro-de-bienes-muebles.html
        ├── registro-de-personas-juridicas.html
        ├── registro-de-personas-naturales.html
        ├── registro-de-propiedad-inmueble.html
        ├── servicio-de-inscripcion-registral-sid.html
        ├── servicio-de-publicidad-registral-en-linea-sprl.html
        ├── tarjeta-de-identificacion-vehicular-electronica-tive.html
        ├── components/
        │   ├── navbar.html
        │   └── footer.html
        ├── css/
        │   ├── bootstrap.min.css
        │   ├── styles.css
        │   └── styles-.css
        ├── img/
        │   ├── id-peru/
        │   ├── paginas-internas/
        │   ├── servicios-gratuitos/
        │   ├── sunarp-simplifica/
        │   ├── ui/
        │   └── ventana-emergente/
        └── js/
            ├── bootstrap.bundle.min.js
            ├── main.js
            ├── modal-validacion-identidad.js
            ├── paginas-internas.js
            └── servicios-gratuitos.js
\`\`\`

### Carpetas de imágenes

| Carpeta | Contenido |
|---|---|
| \`img/id-peru/\` | Imágenes de los cinco servicios que se muestran dentro del modal de validación. |
| \`img/paginas-internas/\` | Imágenes utilizadas en las páginas de contenido y detalle. |
| \`img/servicios-gratuitos/\` | Imágenes asociadas a los servicios del catálogo de servicios gratuitos. |
| \`img/sunarp-simplifica/\` | Imágenes de los servicios de SUNARP Simplifica. |
| \`img/ui/\` | Logotipos, favicon, recursos generales e imágenes de interfaz. |
| \`img/ventana-emergente/\` | Recursos gráficos del modal de validación de identidad: fotografía, iconos, tiendas y reproducción del tutorial. |

## 3. Páginas del portal

| Archivo | Función |
|---|---|
| \`index.html\` | Página de inicio. Contiene el banner principal, accesos destacados, SUNARP Simplifica, sección de ID Perú, servicios y videos tutoriales. |
| \`servicios-gratuitos.html\` | Presenta el catálogo completo de servicios gratuitos. |
| \`servicio-de-publicidad-registral-en-linea-sprl.html\` | Página informativa del Servicio de Publicidad Registral en Línea. |
| \`servicio-de-inscripcion-registral-sid.html\` | Página informativa del Servicio de Inscripción Registral. |
| \`registro-de-personas-naturales.html\` | Información del Registro de Personas Naturales. |
| \`registro-de-personas-juridicas.html\` | Información del Registro de Personas Jurídicas. |
| \`registro-de-bienes-muebles.html\` | Información del Registro de Bienes Muebles. |
| \`registro-de-propiedad-inmueble.html\` | Información del Registro de Propiedad Inmueble. |
| \`consulta-de-verificadores.html\` | Información de la Consulta de Verificadores. |
| \`consulta-registral-para-municipalidades-y-gobiernos-regionales.html\` | Información de la consulta registral dirigida a municipalidades y gobiernos regionales. |
| \`tarjeta-de-identificacion-vehicular-electronica-tive.html\` | Página informativa de la Tarjeta de Identificación Vehicular Electrónica. |

Las páginas de contenido son, en su mayoría, estructuras HTML ligeras. Cada una define el valor de \`window.paginaActual\`, que utiliza \`paginas-internas.js\` para seleccionar y representar el contenido correspondiente.

### Claves utilizadas por las páginas internas

| Página | Valor de \`window.paginaActual\` |
|---|---|
| SPRL | \`sprl\` |
| SID | \`sid\` |
| Personas naturales | \`personasNaturales\` |
| Personas jurídicas | \`personasJuridicas\` |
| Bienes muebles | \`bienesMuebles\` |
| Propiedad inmueble | \`propiedadesInmuebles\` |
| Consulta de verificadores | \`consultaVerificadores\` |
| Consulta para municipalidades y gobiernos regionales | \`consultaMunicipalidadesGobiernosRegionales\` |
| TIVE | \`tive\` |

## 4. Archivos JavaScript y responsabilidades

### \`js/main.js\`

Contiene dos responsabilidades:

1. Inicializa Google Analytics 4. La constante \`ID_MEDICION\` contiene el identificador de medición utilizado por el portal.
2. Carga los fragmentos compartidos mediante la función \`cargarComponente(id, archivo)\`.

Los fragmentos se insertan en los contenedores que tengan estos identificadores:

- \`#navbar\`: carga \`components/navbar.html\`.
- \`#footer\`: carga \`components/footer.html\`.

La carga utiliza \`fetch()\`. Por ello, la aplicación debe abrirse a través de un servidor HTTP, como Laragon; no debe probarse abriendo los HTML directamente con el protocolo \`file://\`.

### \`js/servicios-gratuitos.js\`

Contiene el arreglo \`serviciosGratuitos\`, que funciona como fuente de datos del catálogo de servicios.

Cada elemento utiliza estos campos:

| Campo | Función |
|---|---|
| \`nombre\` | Nombre del servicio. |
| \`url\` | Destino del enlace. |
| \`imagen\` | Ruta de la imagen del servicio. |
| \`alt\` | Texto alternativo de la imagen. |
| \`externo\` | Indica si el enlace abre en otra pestaña. |
| \`activo\` | Determina si el servicio se muestra. |
| \`orden\` | Posición del servicio en la presentación. |

El archivo contiene 28 registros de servicios. También se encarga de:

- Crear las tarjetas de servicios.
- Ordenar los servicios por el campo \`orden\`.
- Excluir los servicios cuyo campo \`activo\` no sea verdadero.
- Construir el carrusel de la página de inicio mediante \`#servicios-track\`.
- Construir la cuadrícula completa de \`servicios-gratuitos.html\` mediante \`#servicios-grid\`.
- Ajustar la cantidad de servicios por página según el ancho de pantalla.

Los enlaces generados utilizan la clase \`servicio-gratuito\`, que también es reconocida por el modal de validación.

### \`js/modal-validacion-identidad.js\`

Implementa el modal de validación de identidad mediante una función autoejecutable (IIFE). El HTML del modal se inserta dinámicamente en el \`document.body\`; por eso no existe una copia estática del modal dentro de las páginas HTML.

Responsabilidades:

- Detectar la selección de determinados servicios gratuitos.
- Determinar el destino del servicio seleccionado.
- Abrir el modal y conservar el enlace desde el que se abrió.
- Permitir cerrar mediante el botón, el fondo o la tecla Escape.
- Restaurar el foco al enlace anterior al cerrar, cuando corresponde.
- Abrir el destino seleccionado al pulsar Continuar.
- Abrir el formulario de registro y el tutorial en pestañas independientes.

El modal se carga desde \`index.html\` y \`servicios-gratuitos.html\`.

#### Identificación de servicios

La función \`obtenerDestino(enlace)\` primero revisa \`data-servicio\`. Si no encuentra una clave válida, utiliza el texto del enlace para identificar los servicios reconocidos.

Los destinos se centralizan en el objeto \`destinos\`. Si se modifica un servicio protegido por el modal, revisar también su clave o su nombre y el destino correspondiente.

#### Contenido y orden actual del modal

1. Encabezado institucional con el logotipo y el botón de cierre.
2. Fotografía de presentación.
3. Acceso al tutorial de uso del ID Perú.
4. Título «Antes de continuar».
5. Tres instrucciones para validar la identidad.
6. Información para ciudadanos extranjeros.
7. Acceso al registro de una cuenta.
8. Mensaje de que la validación se realiza una sola vez.
9. Tarjetas de los cinco servicios.
10. Enlaces de descarga de ID Perú para Google Play y App Store.
11. Aviso para quienes ya validaron su identidad.
12. Botón Continuar.

El HTML de esta estructura se encuentra en \`modal-validacion-identidad.js\`. Sus estilos se encuentran en \`css/styles.css\`.

### \`js/paginas-internas.js\`

Contiene el objeto \`paginas\`, que almacena el contenido de las nueve páginas internas.

Cada entrada define la información que utiliza la función \`renderPaginaInterna(contenido)\`, entre ella:

- Título.
- Color del encabezado.
- Icono y texto alternativo, cuando corresponda.
- Contenido de la columna izquierda.
- Contenido de la columna derecha.

Al final del archivo se obtiene la entrada correspondiente mediante \`paginas[window.paginaActual]\` y se inserta el HTML generado en \`#contenido-pagina\`.

Para incorporar o modificar el contenido de una página interna, revisar tanto la clave definida en el HTML como la entrada correspondiente en este objeto.

### \`js/bootstrap.bundle.min.js\`

Distribución local de Bootstrap Bundle, utilizada para las interacciones de componentes Bootstrap, como el menú desplegable y la navegación móvil.

## 5. Componentes compartidos

### \`components/navbar.html\`

Fragmento de navegación principal. Incluye:

- Inicio.
- Nuestros servicios.
- Nuestros registros.
- Nuestras oficinas.
- Formularios y herramientas.
- Portal institucional.

Los enlaces de las páginas internas se mantienen como rutas relativas al directorio \`portal\`.

### \`components/footer.html\`

Fragmento de pie de página. Incluye:

- Logotipo SUNARP.
- Enlaces a redes sociales.
- Enlace al portal institucional.
- Información de Aló Sunarp.
- Horario y correo de consultas.
- Derechos reservados.

Los dos fragmentos se cargan desde \`main.js\`; no se debe duplicar su contenido en cada página.

## 6. Estilos y dependencias visuales

### Hojas de estilo

| Archivo | Uso observado |
|---|---|
| \`css/bootstrap.min.css\` | Estilos base de Bootstrap. |
| \`css/styles.css\` | Hoja de estilos propia del portal. Está enlazada por las páginas HTML y contiene los estilos generales y los del modal. |
| \`css/styles-.css\` | Archivo presente en el proyecto, pero no está enlazado por las páginas HTML revisadas. No eliminarlo ni modificarlo sin comprobar antes si existe otro uso. |

La hoja propia define estas variables principales:

| Variable | Valor |
|---|---|
| \`--color-fondo\` | \`#f9f9fa\` |
| \`--color-crema\` | \`#ffefe1\` |
| \`--color-azul\` | \`#d3e5ee\` |
| \`--color-oscuro\` | \`#303c39\` |
| \`--color-sprl\` | \`#ffaf00\` |
| \`--color-sid\` | \`#eb3219\` |
| \`--color-sigm\` | \`#8ec321\` |
| \`--color-turquesa\` | \`#00A5A5\` |

Bootstrap Icons se carga desde CDN. Esta dependencia requiere conexión a Internet para mostrar los iconos correspondientes.

### Modal de identidad

Los estilos del modal están agrupados en \`styles.css\` bajo el comentario «MODAL DE VALIDACIÓN DE IDENTIDAD».

El modal utiliza clases con el prefijo \`modal-identidad__\`. Los ajustes de distribución, tamaños y comportamiento responsive deben mantenerse en esa sección para evitar afectar componentes generales del portal.

Los recursos específicos están en \`img/ventana-emergente/\` y \`img/id-peru/\`. Si se cambian nombres o ubicaciones de imágenes, actualizar las referencias en el JavaScript.

## 7. URLs externas y configuración por ambiente

El modal centraliza las direcciones externas en las constantes \`URL_FORMULARIO\` y \`destinos\` de \`modal-validacion-identidad.js\`.

En la versión revisada, esas direcciones utilizan servicios del entorno de desarrollo \`servicios2-desa.sunarp.gob.pe\`. Antes de una publicación en producción, verificar y reemplazar las direcciones que correspondan al ambiente productivo. No asumir que las URLs de desarrollo son definitivas.

Los enlaces de Google Play, App Store y YouTube están definidos en el propio HTML dinámico del modal.

Los demás servicios tienen sus enlaces en el arreglo \`serviciosGratuitos\` de \`servicios-gratuitos.js\`.

## 8. Ejecución local

La estructura local utilizada es:

\`\`\`text
C:\\laragon\\www\\serviciosenlinea\\
└── portal\\
    ├── index.html
    ├── css\\
    ├── components\\
    ├── img\\
    └── js\\
\`\`\`

Si Laragon publica la carpeta \`www\` como raíz web, la página de inicio se puede abrir mediante:

\`http://localhost/serviciosenlinea/portal/\`

Debe probarse mediante HTTP porque el proyecto utiliza \`fetch()\` para cargar la navegación y el pie de página.

## 9. Recomendaciones para mantenimiento

- Mantener \`portal\` como raíz de los archivos de la aplicación. Las rutas relativas de CSS, JavaScript, componentes e imágenes parten de esa ubicación.
- Para modificar la navegación o el pie, editar los archivos de \`components/\`.
- Para cambiar servicios, revisar el arreglo \`serviciosGratuitos\` en \`js/servicios-gratuitos.js\`.
- Para cambiar información de páginas internas, editar la entrada correspondiente en \`js/paginas-internas.js\`.
- Para cambiar el flujo del modal, editar \`js/modal-validacion-identidad.js\`; para cambiar su presentación, editar \`css/styles.css\`.
- Mantener los nombres y rutas de los recursos gráficos, salvo que se actualicen también todas sus referencias.
- Comprobar la presentación en escritorio y móvil después de cambios de diseño.
- Verificar las URLs externas y los destinos según el ambiente antes de publicar.

## 10. Git y flujo de trabajo

Repositorio: \`vinoquito/SUNARP-Proyectos\`

Carpeta del proyecto: \`Frontend/serviciosenlinea/\`

Rama de trabajo: \`feat/frontend-serviciosenlinea\`

La versión inicial también se incorporó a \`main\`. El desarrollo y los cambios de este proyecto deben realizarse en \`feat/frontend-serviciosenlinea\`, sin mezclarlo con la rama \`feat/frontend-servicios\`.

Para actualizar la copia local del repositorio:

\`\`\`cmd
cd /d C:\\laragon\\www\\SUNARP-Proyectos-git
git switch feat/frontend-serviciosenlinea
git pull --ff-only origin feat/frontend-serviciosenlinea
\`\`\`

Para copiar la aplicación actualizada a la carpeta que utiliza Laragon:

\`\`\`cmd
robocopy "Frontend\\serviciosenlinea\\portal" "C:\\laragon\\www\\serviciosenlinea\\portal" /E
\`\`\`

La documentación debe actualizarse cuando cambien las rutas, páginas, responsabilidades de los archivos JavaScript, dependencias o mecanismos de funcionamiento descritos aquí.

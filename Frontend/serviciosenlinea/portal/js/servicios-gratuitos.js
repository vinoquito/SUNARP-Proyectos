const serviciosGratuitos = [
    {
        nombre: "PLATAFORMA JULIO",
        url: "https://ia-julio.sunarp.gob.pe",
        imagen: "img/servicios-gratuitos/servicio-ia-sunarp.png",
        alt: "Plataforma Julio",
        externo: true,
        activo: true,
        orden: 1
    },
    {
        nombre: "VEHÍCULOS A MI NOMBRE",
        url: "https://vehiculosaminombre.sunarp.gob.pe/",
        imagen: "img/servicios-gratuitos/servicio-vehiculos-a-mi-nombre.png",
        alt: "Vehículos a mi Nombre",
        externo: false,
        activo: true,
        orden: 2
    },
    {
        nombre: "SEGUIMIENTO TRANSPARENTE DE EXPEDIENTES",
        url: "https://mire-ya.sunarp.gob.pe/",
        imagen: "img/servicios-gratuitos/servicio-mire-ya.png",
        alt: "Mire Ya",
        externo: true,
        activo: true,
        orden: 3
    },
    {
        nombre: "SERVICIO DE LECTURA MULTILINGÜE",
        url: "https://sigueloplus.sunarp.gob.pe/siguelo/",
        imagen: "img/servicios-gratuitos/servicio-lectura-multilingue.png",
        alt: "Servicio de Lectura Multilingüe",
        externo: true,
        activo: true,
        orden: 4
    },
    {
        nombre: "ALERTA GARANTÍA MOBILIARIA VEHICULAR",
        url: "https://alertaregistral.sunarp.gob.pe/alerta/Inicio",
        imagen: "img/servicios-gratuitos/servicio-alerta-garantia-mobiliaria-vehicular.png",
        alt: "Alerta Garantía Mobiliaria Vehicular",
        externo: true,
        activo: true,
        orden: 5
    },
    {
        nombre: "ALERTA CLONACIÓN",
        url: "https://alertaregistral.sunarp.gob.pe/alerta/Inicio",
        imagen: "img/servicios-gratuitos/servicio-alerta-clonacion.png",
        alt: "Alerta Clonación",
        externo: true,
        activo: true,
        orden: 6
    },
    {
        nombre: "BASE GRÁFICA REGISTRAL",
        url: "https://visor-bgr.sunarp.gob.pe/",
        imagen: "img/servicios-gratuitos/servicio-base-grafica-registral.png",
        alt: "Base Gráfica Registral",
        externo: true,
        activo: true,
        orden: 7
    },
    {
        nombre: "TIVATIVE",
        url: "https://tivative.sunarp.gob.pe/",
        imagen: "img/servicios-gratuitos/servicio-tivative.png",
        alt: "Tivative",
        externo: true,
        activo: true,
        orden: 8
    },
    {
        nombre: "TARJETA DE IDENTIFICACIÓN VEHICULAR ELECTRÓNICA",
        url: "tarjeta-de-identificacion-vehicular-electronica-tive.html",
        imagen: "img/servicios-gratuitos/servicio-tive.png",
        alt: "Tarjeta de Identificación Vehicular Electrónica",
        externo: false,
        activo: true,
        orden: 9
    },
    {
        nombre: "CONOCE AQUÍ",
        url: "https://conoce-aqui.sunarp.gob.pe/",
        imagen: "img/servicios-gratuitos/servicio-conoce-aqui.png",
        alt: "Conoce Aquí",
        externo: true,
        activo: true,
        orden: 10
    },
    {
        nombre: "ALERTA ROBO",
        url: "https://alertarobo.sunarp.gob.pe/",
        imagen: "img/servicios-gratuitos/servicio-alerta-robo.png",
        alt: "Alerta Robo",
        externo: true,
        activo: true,
        orden: 11
    },
    {
        nombre: "SÍGUELO PLUS",
        url: "https://sigueloplus.sunarp.gob.pe/siguelo/",
        imagen: "img/servicios-gratuitos/servicio-siguelo-plus.png",
        alt: "Síguelo Plus",
        externo: true,
        activo: true,
        orden: 12
    },
    {
        nombre: "ALERTA REGISTRAL",
        url: "https://alertaregistral.sunarp.gob.pe/alerta/Inicio",
        imagen: "img/servicios-gratuitos/servicio-alerta-registral.png",
        alt: "Alerta Registral",
        externo: true,
        activo: true,
        orden: 13
    },
    {
        nombre: "CONSULTA VEHICULAR",
        url: "https://consultavehicular.sunarp.gob.pe/consulta-vehicular",
        imagen: "img/servicios-gratuitos/servicio-consulta-vehicular.png",
        alt: "Consulta Vehicular",
        externo: true,
        activo: true,
        orden: 14
    },
    {
        nombre: "CONSULTA DE PROPIEDAD",
        url: "https://www2.sunarp.gob.pe/consulta-propiedad",
        imagen: "img/servicios-gratuitos/servicio-consulta-propiedad.png",
        alt: "Consulta de Propiedad",
        externo: true,
        activo: true,
        orden: 15
    },
    {
        nombre: "CONSULTA DE PUBLICIDAD Y VERIFICACIÓN DE CERTIFICADO CON FIRMA ELECTRÓNICA",
        url: "https://enlinea.sunarp.gob.pe/sunarpweb/pages/acceso/frmTitulos.faces",
        imagen: "img/servicios-gratuitos/servicio-consulta-publicidad-verificacion-certificado-firma-electronica.png",
        alt: "Consulta de Publicidad y Verificación de Certificado con Firma Electrónica",
        externo: true,
        activo: true,
        orden: 16
    },
    {
        nombre: "DIRECTORIO DE PERSONAS JURÍDICAS",
        url: "https://www.sunarp.gob.pe/dn-personas-juridicas.asp",
        imagen: "img/servicios-gratuitos/servicio-directorio-personas-juridicas.png",
        alt: "Directorio de Personas Jurídicas",
        externo: true,
        activo: true,
        orden: 17
    },
    {
        nombre: "CONSULTA DE VERIFICADORES",
        url: "consulta-de-verificadores.html",
        imagen: "img/servicios-gratuitos/servicio-consulta-verificadores.png",
        alt: "Consulta de Verificadores",
        externo: false,
        activo: true,
        orden: 18
    },
    {
        nombre: "VERIFICAR LOS DOCUMENTOS GENERADOS POR EL MÓDULO SACS",
        url: "https://sid.sunarp.gob.pe/sid/validaDocusacs.htm",
        imagen: "img/servicios-gratuitos/servicio-verificar-documento-generado-sacs.png",
        alt: "Verificar los documentos generados por el módulo SACS",
        externo: true,
        activo: true,
        orden: 19
    },
    {
        nombre: "SISTEMA INTEGRADO DE PRECEDENTES - SIP SUNARP",
        url: "https://scr.sunarp.gob.pe/sip/",
        imagen: "img/servicios-gratuitos/servicio-sistema-integrado-precedentes.png",
        alt: "Sistema Integrado de Precedentes - SIP Sunarp",
        externo: true,
        activo: true,
        orden: 20
    },
    {
        nombre: "SISTEMA INTEGRADO DE NORMATIVA REGISTRAL",
        url: "https://scr.sunarp.gob.pe/sinr/",
        imagen: "img/servicios-gratuitos/servicio-sistema-integrado-normativa-registral.png",
        alt: "Sistema Integrado de Normativa Registral",
        externo: true,
        activo: true,
        orden: 21
    },
    {
        nombre: "BIBLIOTECA REGISTRAL DIGITAL",
        url: "https://biblioteca.sunarp.gob.pe/",
        imagen: "img/servicios-gratuitos/servicio-biblioteca-registral-digital.png",
        alt: "Biblioteca Registral Digital",
        externo: true,
        activo: true,
        orden: 22
    },
    {
        nombre: "PLAZOS PREFERENTES",
        url: "https://scr.sunarp.gob.pe/plazos-preferentes/",
        imagen: "img/servicios-gratuitos/servicio-plazos-preferentes.png",
        alt: "Plazos Preferentes",
        externo: true,
        activo: true,
        orden: 23
    },
    {
        nombre: "COMPRAS MENORES O IGUALES A 8 UITS",
        url: "https://8uit.sunarp.gob.pe/portal",
        imagen: "img/servicios-gratuitos/servicio-compras-menores-iguales-8-uits.png",
        alt: "Compras menores o iguales a 8 UITs",
        externo: true,
        activo: true,
        orden: 24
    },
    {
        nombre: "CASILLA ELECTRÓNICA",
        url: "https://casilla.sunarp.gob.pe/casillaelectronica/",
        imagen: "img/servicios-gratuitos/servicio-casilla-electronica.png",
        alt: "Casilla Electrónica",
        externo: true,
        activo: true,
        orden: 25
    },
    {
        nombre: "MESA DE TRÁMITE VIRTUAL",
        url: "https://mesadetramite.sunarp.gob.pe/mtdv-ui/",
        imagen: "img/servicios-gratuitos/servicio-mesa-tramite-documentario-virtual.png",
        alt: "Mesa de Trámite Virtual",
        externo: true,
        activo: true,
        orden: 26
    },
    {
        nombre: "PLATAFORMA DE SERVICIOS INSTITUCIONALES",
        url: "https://psi.sunarp.gob.pe/ProyOrganizaSII/login.jsf",
        imagen: "img/servicios-gratuitos/servicio-plataforma-servicios-institucionales.png",
        alt: "Plataforma de Servicios Institucionales",
        externo: true,
        activo: true,
        orden: 27
    },
    {
        nombre: "CONSULTA REGISTRAL (PARA MUNICIPIOS Y GOBIERNOS REGIONALES)",
        url: "consulta-registral-para-municipalidades-y-gobiernos-regionales.html",
        imagen: "img/servicios-gratuitos/servicio-consulta-registral-municipalidades-gobiernos-regionales.png",
        alt: "Consulta Registral (Para Municipios y Gobiernos Regionales)",
        externo: false,
        activo: true,
        orden: 28
    },
];

const track = document.getElementById("servicios-track");
const prev = document.getElementById("servicios-prev");
const next = document.getElementById("servicios-next");

let paginaActual = 0;
let serviciosPorPagina = 5;

if (track && prev && next) {

    function obtenerServiciosPorPagina() {
        if (window.innerWidth <= 767.98) {
            return 1;
        }

        if (window.innerWidth <= 991.98) {
            return 3;
        }

        return 5;
    }

    function obtenerServiciosActivos() {
        return serviciosGratuitos
            .filter(servicio => servicio.activo)
            .sort((a, b) => a.orden - b.orden);
    }

    function crearServicio(servicio) {
        const enlace = document.createElement("a");

        enlace.className = "servicio-gratuito";
        enlace.href = servicio.url;

        if (servicio.externo) {
            enlace.target = "_blank";
            enlace.rel = "noopener noreferrer";
        }

        enlace.innerHTML = `
            <img src="${servicio.imagen}" alt="${servicio.alt}">
            <span>${servicio.nombre}</span>
        `;

        return enlace;
    }

    function renderizarServicios() {
        const servicios = obtenerServiciosActivos();

        serviciosPorPagina = obtenerServiciosPorPagina();

        const totalPaginas = Math.ceil(servicios.length / serviciosPorPagina);

        if (paginaActual >= totalPaginas) {
            paginaActual = Math.max(totalPaginas - 1, 0);
        }

        track.innerHTML = "";

        for (let i = 0; i < servicios.length; i += serviciosPorPagina) {
            const slide = document.createElement("div");
            slide.className = "servicios-slide";

            const grupo = servicios.slice(i, i + serviciosPorPagina);

            grupo.forEach(servicio => {
                slide.appendChild(crearServicio(servicio));
            });

            track.appendChild(slide);
        }

        actualizarSlider(totalPaginas);
    }

    function actualizarSlider(totalPaginas) {
        track.style.transform = `translateX(-${paginaActual * 100}%)`;

        prev.style.visibility =
            paginaActual > 0 ? "visible" : "hidden";

        next.style.visibility =
            paginaActual < totalPaginas - 1 ? "visible" : "hidden";
    }

    prev.addEventListener("click", () => {
        if (paginaActual > 0) {
            paginaActual--;
            const totalPaginas = Math.ceil(
                obtenerServiciosActivos().length / serviciosPorPagina
            );
            actualizarSlider(totalPaginas);
        }
    });

    next.addEventListener("click", () => {
        const totalPaginas = Math.ceil(
            obtenerServiciosActivos().length / serviciosPorPagina
        );

        if (paginaActual < totalPaginas - 1) {
            paginaActual++;
            actualizarSlider(totalPaginas);
        }
    });

    let anchoAnterior = window.innerWidth;

    window.addEventListener("resize", () => {
        if (window.innerWidth !== anchoAnterior) {
            anchoAnterior = window.innerWidth;
            paginaActual = 0;
            renderizarServicios();
        }
    });

    renderizarServicios();
}


/* Vista completa: todos los servicios visibles */
const contenedor = document.getElementById("servicios-grid");

if (contenedor) {

    serviciosGratuitos
        .filter(servicio => servicio.activo)
        .sort((a, b) => a.orden - b.orden)
        .forEach(servicio => {

            const enlace = document.createElement("a");
            enlace.className = "servicio-gratuito";
            enlace.href = servicio.url;

            if (servicio.externo) {
                enlace.target = "_blank";
                enlace.rel = "noopener noreferrer";
            }

            const imagen = document.createElement("img");
            imagen.src = servicio.imagen;
            imagen.alt = servicio.alt;

            const texto = document.createElement("span");
            texto.textContent = servicio.nombre;

            enlace.appendChild(imagen);
            enlace.appendChild(texto);

            contenedor.appendChild(enlace);
        });
}

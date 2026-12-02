
/* =========================================================
   MODAL DE VALIDACIÓN DE IDENTIDAD
   ========================================================= */

(function () {
    const URL_FORMULARIO =
        "https://servicios2-desa.sunarp.gob.pe/formulario-unico-ui/register";

    const destinos = {
        conoce: "https://servicios2-desa.sunarp.gob.pe/conoce-aqui",
        bgr: "https://servicios2-desa.sunarp.gob.pe/visor-bgr",
        tive: "https://servicios2-desa.sunarp.gob.pe/tivative",
        propiedad: "https://servicios2-desa.sunarp.gob.pe/consulta-propiedad",
        vehiculos: "http://servicios2-desa.sunarp.gob.pe/vehiculo-nombre"
    };

    let modal;
    let servicioPendiente = null;
    let enlaceAnterior = null;

    function obtenerDestino(enlace) {
        const clave = enlace.dataset.servicio;

        if (clave && destinos[clave]) {
            return destinos[clave];
        }

        const nombre = (
            enlace.querySelector("span")?.textContent || ""
        ).trim().toUpperCase();

        if (nombre.includes("VEHÍCULOS A MI NOMBRE")) {
            return destinos.vehiculos;
        }

        if (nombre.includes("BASE GRÁFICA REGISTRAL")) {
            return destinos.bgr;
        }

        if (nombre.includes("CONOCE AQUÍ")) {
            return destinos.conoce;
        }

        if (nombre.includes("CONSULTA DE PROPIEDAD")) {
            return destinos.propiedad;
        }

        if (
            nombre.includes("TIVATIVE")
        ) {
            return destinos.tive;
        }

        return null;
    }

    function abrirModal(enlace, destino) {
        servicioPendiente = destino;
        enlaceAnterior = enlace;

        modal.hidden = false;
        document.body.classList.add("modal-identidad-abierta");

        modal.querySelector(".modal-identidad__cerrar").focus();
    }


function cerrarModal(restaurarFoco = true) {
    if (!modal || modal.hidden) return;

    const enlace = enlaceAnterior;

    modal.hidden = true;
    document.body.classList.remove("modal-identidad-abierta");

    servicioPendiente = null;
    enlaceAnterior = null;

    if (restaurarFoco && enlace) {
        enlace.focus({ preventScroll: true });
    }
}


    function inicializarModal() {
        if (document.getElementById("modal-validacion-identidad")) return;

        document.body.insertAdjacentHTML("beforeend", `
            <div class="modal-identidad" id="modal-validacion-identidad" hidden>
                <div class="modal-identidad__fondo" data-modal-cerrar></div>

                <section class="modal-identidad__dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="modal-identidad-titulo"
                    aria-describedby="modal-identidad-descripcion"
                    tabindex="-1">

                    <!-- Encabezado institucional -->
                    <header class="modal-identidad__header">
                        <img
                            class="modal-identidad__logo"
                            src="img/ui/logo-sunarp.png"
                            alt="SUNARP">

                        <button
                            class="modal-identidad__cerrar"
                            type="button"
                            aria-label="Cerrar ventana de validación de identidad"
                            data-modal-cerrar>&times;</button>
                    </header>

                    <div class="modal-identidad__cuerpo">

                        <!-- Presentación: imagen junto al título, descripción y registro -->
                        <div class="modal-identidad__presentacion">

                            <img
                                class="modal-identidad__imagen"
                                src="img/ventana-emergente/imagen-modal-validacion-identidad.png"
                                alt=""
                                aria-hidden="true">

                            <!-- Fila 1: título -->
                            <h2 class="modal-identidad__titulo"
                                id="modal-identidad-titulo">
                                <span>Antes de</span>
                                <span>continuar</span>
                            </h2>

                            <!-- Fila 2: descripción -->
                            <p class="modal-identidad__texto"
                                id="modal-identidad-descripcion">
                                A partir de <strong class="modal-identidad__id-peru">17 de noviembre</strong> para acceder a los servicios gratuitos de Sunarp,
                                debes crear tu cuenta y validar tu identidad
                                utilizando la aplicación
                                <strong class="modal-identidad__id-peru">ID Perú</strong>.
                            </p>

                            <!-- Fila 3: ciudadanos extranjeros -->
                            <div class="modal-identidad__bloque modal-identidad__bloque--extranjero">

                                <img
                                    class="modal-identidad__icono"
                                    src="img/ventana-emergente/icono-world.png"
                                    alt=""
                                    aria-hidden="true">

                                <div class="modal-identidad__bloque-contenido">

                                    <p class="modal-identidad__bloque-titulo">
                                        ¿Eres ciudadano extranjero?
                                    </p>

                                    <p class="modal-identidad__bloque-texto">
                                        Registra con tu número de carné de extranjería y tus datos completos para realizar el proceso de validación de tu identidad.
                                    </p>

                                </div>

                            </div>

                            <!-- Fila 4: registro -->
                            <div class="modal-identidad__bloque modal-identidad__bloque--registro">
                                <img
                                    class="modal-identidad__icono modal-identidad__icono--registro"
                                    src="img/ventana-emergente/icono-user.png"
                                    alt=""
                                    aria-hidden="true">

                                <div class="modal-identidad__bloque-contenido">

                                    <div class="modal-identidad__registro-titulo">
                                        <p class="modal-identidad__bloque-titulo">
                                            ¿Aún no tienes una cuenta?
                                        </p>
                                    </div>

                                    <div class="modal-identidad__registro-descripcion">
                                        <p class="modal-identidad__bloque-texto">
                                            <a
                                                href="${URL_FORMULARIO}"
                                                class="modal-identidad__registro"
                                                id="modal-validacion-registro"
                                                target="_blank"
                                                rel="noopener noreferrer">Registra tus datos aquí</a>
                                            para crear tu cuenta y validar tu identidad.
                                        </p>
                                    </div>

                                </div>

                            </div>

                        </div>

                        <!-- Mensaje de validación única -->
                        <div class="modal-identidad__validacion">
                            <img
                                class="modal-identidad__icono modal-identidad__icono--validacion"
                                src="img/ventana-emergente/icono-check.png"
                                alt=""
                                aria-hidden="true">

                            <div>
                                <div class="modal-identidad__validacion-titulo">
                                    <p>La validación se realiza una sola vez</p>
                                </div>

                                <p class="modal-identidad__validacion-subtitulo">
                                    para acceder a estos cinco servicios
                                </p>
                            </div>
                        </div>

                        <!-- Tarjetas decorativas de servicios -->
                        <div class="modal-identidad__servicios"
                            aria-label="Servicios gratuitos disponibles">

                            <div class="modal-identidad__servicio id-peru-card-conoce">
                                <img
                                    src="img/id-peru/id-peru-servicio-conoce-aqui.png"
                                    alt=""
                                    aria-hidden="true">
                            </div>

                            <div class="modal-identidad__servicio id-peru-card-grafica">
                                <img
                                    src="img/id-peru/id-peru-servicio-base-grafica-registral.png"
                                    alt=""
                                    aria-hidden="true">
                            </div>

                            <div class="modal-identidad__servicio id-peru-card-propiedad">
                                <img
                                    src="img/id-peru/id-peru-servicio-consulta-propiedad.png"
                                    alt=""
                                    aria-hidden="true">
                            </div>

                            <div class="modal-identidad__servicio id-peru-card-vehiculos">
                                <img
                                    src="img/id-peru/id-peru-servicio-vehiculos-a-mi-nombre.png"
                                    alt=""
                                    aria-hidden="true">
                            </div>

                            <div class="modal-identidad__servicio id-peru-card-tive">
                                <img
                                    src="img/id-peru/id-peru-servicio-tive.png"
                                    alt=""
                                    aria-hidden="true">
                            </div>

                        </div>

                        <!-- Descarga de ID Perú -->
                        <div class="modal-identidad__bloque modal-identidad__bloque--descarga">

                            <div class="modal-identidad__bloque-contenido">

                                <p class="modal-identidad__bloque-titulo">
                                    ¿No tienes la aplicación ID Perú?
                                </p>

                                <p class="modal-identidad__bloque-texto">
                                    Descárgala desde Google Play o App Store.
                                </p>

                            </div>

                            <div class="modal-identidad__tiendas">

                                <a
                                    class="modal-identidad__tienda"
                                    href="https://play.google.com/store/apps/details?id=pe.gob.reniec.pki.reniecidaas2"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Descargar ID Perú desde Google Play">

                                    <img
                                        src="img/ventana-emergente/logotipo-google-play.png"
                                        alt="Google Play">
                                </a>

                                <a
                                    class="modal-identidad__tienda"
                                    href="https://apps.apple.com/pe/app/id-per%C3%BA/id6473041276"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Descargar ID Perú desde App Store">

                                    <img
                                        src="img/ventana-emergente/logotipo-app-store.png"
                                        alt="App Store">
                                </a>

                            </div>

                        </div>

                        <!-- Tutorial y mensaje informativo -->
                        <div class="modal-identidad__pie">

                            <!-- Tutorial -->
                            <div class="modal-identidad__tutorial">

                                <a
                                    href="https://youtu.be/wgqR34Bv_d0"
                                    target="_blank"
                                    rel="noopener noreferrer">

                                    <img
                                        src="img/ventana-emergente/icono-reproducir-video.png"
                                        alt=""
                                        aria-hidden="true">

                                    <p>
                                        <strong>Ver el tutorial</strong><br>
                                        de uso del ID Perú
                                    </p>

                                </a>

                            </div>

                            <!-- Mensaje informativo -->
                            <div class="modal-identidad__mensaje">

                                <span
                                    class="modal-identidad__mensaje-icono"
                                    aria-hidden="true">i</span>

                                <p>
                                    Si ya creaste tu cuenta y validaste tu identidad según corresponda.
                                    <br>
                                    Selecciona <strong>Continuar</strong> para ingresar.
                                </p>

                            </div>

                        </div>

                        <!-- Botón continuar -->
                        <button
                            type="button"
                            class="modal-identidad__continuar"
                            id="modal-identidad-continuar">

                            <span>Continuar</span>

                            <span
                                class="modal-identidad__continuar-flecha"
                                aria-hidden="true">→</span>

                        </button>


                    </div>
                </section>
            </div>
        `);


        modal = document.getElementById("modal-validacion-identidad");

        document.addEventListener("click", function (event) {
            const registro = event.target.closest("#modal-validacion-registro");

            if (registro) {
                event.preventDefault();
                window.open(URL_FORMULARIO, "_blank", "noopener,noreferrer");
                return;
            }

            const cerrar = event.target.closest("[data-modal-cerrar]");

            if (cerrar && modal.contains(cerrar)) {
                cerrarModal();
                return;
            }

            const enlace = event.target.closest("a.servicio-gratuito, a.id-peru-card");

            if (!enlace) return;

            const destino = obtenerDestino(enlace);

            if (!destino) return;

            event.preventDefault();
            abrirModal(enlace, destino);
        });

        document.getElementById("modal-identidad-continuar")
            .addEventListener("click", function () {
                const destino = servicioPendiente;

                cerrarModal(false);

                if (destino) {
                    window.open(destino, "_blank", "noopener,noreferrer");
                }
            });

        document.addEventListener("keydown", function (event) {
            if (!modal || modal.hidden) return;

            if (event.key === "Escape") {
                cerrarModal();
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", inicializarModal, {
            once: true
        });
    } else {
        inicializarModal();
    }
})();
/* =========================================================
   GOOGLE ANALYTICS 4
   ========================================================= */

(function () {

    const ID_MEDICION = "G-VE6CYJ15BJ";

    // Evitar inicializaciones duplicadas.
    if (window.__sunarpAnalyticsLoaded) return;
    window.__sunarpAnalyticsLoaded = true;

    // Inicializar Google Analytics.
    window.dataLayer = window.dataLayer || [];

    window.gtag = function () {
        window.dataLayer.push(arguments);
    };

    window.gtag("js", new Date());
    window.gtag("config", ID_MEDICION);

    // Cargar la biblioteca de Google Analytics.
    const script = document.createElement("script");

    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ID_MEDICION}`;

    document.head.appendChild(script);

})();

async function cargarComponente(id, archivo) {
    const elemento = document.getElementById(id);

    if (elemento) {
        const response = await fetch(archivo);
        elemento.innerHTML = await response.text();
    }
}

cargarComponente('navbar', 'components/navbar.html');
cargarComponente('footer', 'components/footer.html');
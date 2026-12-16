/**
 * Google Analytics 4 - Intranet SUNARP
 *
 * Utiliza la misma etiqueta de Google compartida por los proyectos SUNARP.
 * No crea una propiedad ni un identificador de medición adicional.
 *
 * index.js registra la portada y content.js registra la vista inicial
 * y cada navegación interna mediante hash.
 */
(function () {
    'use strict';

    if (window.__sunarpIntranetAnalyticsLoaded) return;

    // Etiqueta compartida utilizada también por el proyecto Servicios.
    const ID_MEDICION = 'G-VE6CYJ15BJ';

    function obtenerRutaSegura(path) {
        const value = String(path || window.location.pathname).trim();
        const hashIndex = value.indexOf('#');

        const pathname = (hashIndex >= 0 ? value.slice(0, hashIndex) : value)
            .split('?', 1)[0]
            .trim();

        const fragment = hashIndex >= 0
            ? value.slice(hashIndex + 1).split('?', 1)[0].trim()
            : '';

        const safePath = pathname || '/';
        const normalizedPath = safePath.startsWith('/')
            ? safePath
            : '/' + safePath;

        return normalizedPath + (fragment ? '#' + fragment : '');
    }

    function obtenerTituloSeguro(title) {
        return String(title || document.title || 'Intranet SUNARP')
            .replace(/[\r\n\t]+/g, ' ')
            .trim()
            .slice(0, 150);
    }

    function trackPageView({ pagePath, pageTitle } = {}) {
        if (typeof window.gtag !== 'function') return false;

        const safePath = obtenerRutaSegura(pagePath);
        const safeTitle = obtenerTituloSeguro(pageTitle);

        window.gtag('event', 'page_view', {
            page_title: safeTitle,
            page_location: window.location.origin + safePath,
            page_path: safePath
        });

        return true;
    }

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
        window.dataLayer.push(arguments);
    };

    window.gtag('js', new Date());
    window.gtag('config', ID_MEDICION, {
        send_page_view: false
    });

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID_MEDICION;
    document.head.appendChild(script);

    window.intranetAnalytics = {
        enabled: true,
        trackPageView: trackPageView
    };

    window.__sunarpIntranetAnalyticsLoaded = true;
})();

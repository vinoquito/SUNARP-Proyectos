/**
 * Google Analytics 4 - Proyecto Servicios SUNARP
 *
 * Se carga desde assets/js/bootstrap.js para que Directorio Telefónico,
 * Agente SUNARP y las futuras aplicaciones compartan esta implementación.
 *
 * Configurar aquí el ID de medición GA4 propio del proyecto Servicios.
 */
(function () {
    'use strict';

    if (window.__sunarpServiciosAnalyticsLoaded) return;

    const ID_MEDICION = 'G-VE6CYJ15BJ';

    function obtenerRutaSegura(path) {
        const value = String(path || window.location.pathname)
            .split(/[?#]/, 1)[0]
            .trim();

        if (!value) return '/';

        return value.startsWith('/') ? value : '/' + value;
    }

    function obtenerTituloSeguro(title) {
        return String(title || document.title || 'SUNARP')
            .replace(/[\r\n\t]+/g, ' ')
            .trim()
            .slice(0, 150);
    }

    function trackPageView({ pagePath, pageTitle } = {}) {
        if (!window.__sunarpServiciosAnalyticsEnabled || typeof window.gtag !== 'function') {
            return;
        }

        const safePath = obtenerRutaSegura(pagePath);
        const safeTitle = obtenerTituloSeguro(pageTitle);

        window.gtag('event', 'page_view', {
            page_title: safeTitle,
            page_location: window.location.origin + safePath,
            page_path: safePath
        });
    }

    window.serviciosAnalytics = {
        enabled: false,
        trackPageView: trackPageView
    };

    if (!/^G-[A-Z0-9]+$/.test(ID_MEDICION)) {
        console.warn('[SUNARP Analytics] Falta configurar el ID de medición GA4 del proyecto Servicios.');
        return;
    }

    window.__sunarpServiciosAnalyticsLoaded = true;
    window.__sunarpServiciosAnalyticsEnabled = true;
    window.serviciosAnalytics.enabled = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
        window.dataLayer.push(arguments);
    };

    window.gtag('js', new Date());
    window.gtag('config', ID_MEDICION, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false
    });

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID_MEDICION;
    document.head.appendChild(script);

    // Las aplicaciones del proyecto son documentos HTML independientes.
    // Cada carga registra una vista y omite parámetros y fragmentos de URL.
    trackPageView();
})();

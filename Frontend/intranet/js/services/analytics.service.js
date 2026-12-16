/**
 * Google Analytics 4 - Intranet SUNARP
 *
 * Reutiliza la etiqueta global de Google ya instalada para la propiedad
 * de Intranet. Este módulo no crea otra propiedad, flujo ni etiqueta,
 * y no necesita declarar un ID de medición independiente.
 *
 * La vista inicial la registra la etiqueta global. Las vistas internas
 * se envían desde content.js cuando cambia la ruta mediante hash.
 */
(function () {
    'use strict';

    if (window.__sunarpIntranetAnalyticsLoaded) return;

    const SELECTOR_ETIQUETA_GOOGLE = [
        'script[src*="googletagmanager.com/gtag/js"]',
        'script[src*="googletagmanager.com/gtm.js"]'
    ].join(',');

    function existeEtiquetaGlobal() {
        return (
            typeof window.gtag === 'function' ||
            Boolean(document.querySelector(SELECTOR_ETIQUETA_GOOGLE))
        );
    }

    function prepararCanalGlobal() {
        if (!existeEtiquetaGlobal()) {
            console.warn(
                '[SUNARP Analytics] No se detectó una etiqueta global de Google en esta página. ' +
                'No se enviarán eventos para evitar crear una configuración paralela.'
            );
            return false;
        }

        window.dataLayer = window.dataLayer || [];
        window.gtag = window.gtag || function () {
            window.dataLayer.push(arguments);
        };

        return true;
    }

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
        if (!prepararCanalGlobal()) return false;

        const safePath = obtenerRutaSegura(pagePath);
        const safeTitle = obtenerTituloSeguro(pageTitle);

        window.gtag('event', 'page_view', {
            page_title: safeTitle,
            page_location: window.location.origin + safePath,
            page_path: safePath
        });

        return true;
    }

    window.intranetAnalytics = {
        get enabled() {
            return existeEtiquetaGlobal();
        },
        trackPageView: trackPageView
    };

    window.__sunarpIntranetAnalyticsLoaded = true;
})();

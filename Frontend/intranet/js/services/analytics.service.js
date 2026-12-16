/**
 * Google Analytics 4 - Intranet SUNARP
 *
 * Se carga desde js/bootstrap.js. Las aplicaciones llaman a
 * intranetAnalytics.trackPageView() cuando termina de cargar cada vista.
 *
 * Configurar aquí el ID de medición GA4 propio de la Intranet.
 */
(function () {
    'use strict';

    if (window.__sunarpIntranetAnalyticsLoaded) return;

    const ID_MEDICION = '';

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
        if (!window.__sunarpIntranetAnalyticsEnabled || typeof window.gtag !== 'function') {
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

    window.intranetAnalytics = {
        enabled: false,
        trackPageView: trackPageView
    };

    if (!/^G-[A-Z0-9]+$/.test(ID_MEDICION)) {
        console.warn('[SUNARP Analytics] Falta configurar el ID de medición GA4 de la Intranet.');
        return;
    }

    window.__sunarpIntranetAnalyticsLoaded = true;
    window.__sunarpIntranetAnalyticsEnabled = true;
    window.intranetAnalytics.enabled = true;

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
})();

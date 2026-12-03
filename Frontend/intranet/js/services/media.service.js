function buildImageUrl(id) {
    if (id === null || id === undefined) return '';

    let source = String(id).trim();
    if (!source) return '';

    // Las URL absolutas se respetan sin modificaciones.
    if (/^(?:https?:)?\\/\\//i.test(source)) {
        return source;
    }

    // Acepta separadores Windows y rutas físicas del servidor,
    // convirtiéndolas a rutas públicas de la intranet.
    source = source.replace(/\\\\/g, '/');

    const marker = 'intranet/imagenes/';
    const markerIndex = source.toLowerCase().lastIndexOf(marker);

    if (markerIndex >= 0) {
        source = source.slice(markerIndex);
    }

    // Ruta pública absoluta.
    if (source.startsWith('/intranet/')) {
        return encodeURI(source);
    }

    if (source.startsWith('/imagenes/')) {
        return encodeURI('/intranet' + source);
    }

    if (source.startsWith('/')) {
        return encodeURI(source);
    }

    if (source.startsWith('./imagenes/')) {
        source = source.slice(2);
    }

    // Ruta relativa completa recomendada en la hoja image_id.
    if (source.startsWith('imagenes/')) {
        return encodeURI('/intranet/' + source);
    }

    // Variantes relativas para facilitar la migración de rutas existentes.
    if (source.startsWith('upload/')) {
        return encodeURI('/intranet/imagenes/' + source);
    }

    if (source.startsWith('fotografias-personal/')) {
        return encodeURI('/intranet/imagenes/upload/' + source);
    }

    // Permite registrar solo el nombre de archivo cuando está directamente
    // dentro de la carpeta general de fotografías personales.
    if (/^[^/]+\\.(?:avif|gif|jpe?g|png|webp)$/i.test(source)) {
        return encodeURI(
            '/intranet/imagenes/upload/fotografias-personal/' + source
        );
    }

    // Identificadores de Drive sin separadores de ruta.
    if (!source.includes('/')) {
        return 'https://lh3.googleusercontent.com/d/' +
            encodeURIComponent(source);
    }

    // Cualquier otra ruta relativa se interpreta desde la raíz del sitio.
    return encodeURI('/' + source.replace(/^\\/+/, ''));
}

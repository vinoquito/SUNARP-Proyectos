function buildImageUrl(id) {
    if (id === null || id === undefined) return '';

    const source = String(id).trim();
    if (!source) return '';

    // Las URL absolutas y las rutas del servidor se sirven directamente.
    if (/^(?:https?:)?\/\//i.test(source)) {
        return source;
    }

    if (/^(?:\/|\.\.?\/)/.test(source)) {
        return source;
    }

    // Admite las rutas registradas con o sin la raíz /intranet/.
    if (source.startsWith('intranet/')) {
        return `/${source}`;
    }

    if (source.startsWith('imagenes/')) {
        return `/intranet/${source}`;
    }

    // Los identificadores de Drive no contienen barras.
    if (source.includes('/')) {
        return `/${source.replace(/^\/+/, '')}`;
    }

    return `https://lh3.googleusercontent.com/d/${encodeURIComponent(source)}`;
}
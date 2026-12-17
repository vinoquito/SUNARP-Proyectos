function parseCSV(text) {

    const rows = [];

    let row = [];

    let current = '';

    let insideQuotes = false;

    for (let i = 0; i < text.length; i++) {

        const char = text[i];

        const next = text[i + 1];

        // =========================
        // COMILLAS ESCAPADAS ("")
        // =========================
        if (
            char === '"' &&
            insideQuotes &&
            next === '"'
        ) {

            current += '"';

            i++;

            continue;
        }

        // =========================
        // ABRIR / CERRAR COMILLAS
        // =========================
        if (char === '"') {

            insideQuotes =
                !insideQuotes;

            continue;
        }

        // =========================
        // SEPARADOR DE COLUMNA
        // =========================
        if (
            char === ',' &&
            !insideQuotes
        ) {

            row.push(current);

            current = '';

            continue;
        }

        // =========================
        // FIN DE FILA
        // =========================
        if (
            (char === '\n' || char === '\r') &&
            !insideQuotes
        ) {

            if (
                char === '\r' &&
                next === '\n'
            ) {

                i++;
            }

            row.push(current);

            rows.push(row);

            row = [];

            current = '';

            continue;
        }

        current += char;
    }

    // =========================
    // ÚLTIMA CELDA
    // =========================
    row.push(current);

    rows.push(row);

    // =========================
    // LIMPIAR FILAS VACÍAS
    // =========================
    const cleanRows = rows.filter(row =>

        row.some(col =>
            String(col).trim()
        )
    );

    if (!cleanRows.length) {

        return [];
    }

    const headers =
        cleanRows[0].map(h =>
            String(h).trim()
        );

    return cleanRows

        .slice(1)

        .map(cols => {

            const obj = {};

            headers.forEach((header, i) => {

                obj[header] =
                    cols[i]?.trim() || '';
            });

            if (obj.order) {

                obj.order =
                    Number(obj.order) || 0;
            }

            return obj;
        });
}

window.getBasePath = function () {
    const path = location.pathname;
    const baseFolder = '/servicios/';

    if (path.startsWith(baseFolder)) {
        return baseFolder;
    }

    return '/';
};

function buildAssetImageUrl(fileName) {

    if (!fileName) return '';

    return `assets/imagenes/ui/${fileName}`;
}

function buildImageUrl(source) {

    if (!source) return '';

    const value = String(source).trim();

    if (!value) return '';

    // Conservar URLs completas y recursos servidos desde otra ubicación.
    if (/^(https?:)?\/\//i.test(value) || /^(data|blob):/i.test(value)) {
        return value;
    }

    // Las rutas locales se guardan relativas a la raíz del proyecto.
    const localPath = value
        .replace(/\\/g, '/')
        .replace(/^\.\/+/, '');

    if (
        localPath.startsWith('/') ||
        localPath.includes('/') ||
        /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(localPath)
    ) {

        // Evitar duplicar "servicios/" cuando ya viene en el valor guardado.
        const basePath = window.getBasePath();
        const normalizedBase = basePath.endsWith('/')
            ? basePath
            : basePath + '/';

        const projectFolder = normalizedBase
            .split('/')
            .filter(Boolean)
            .pop();

        const relativePath = projectFolder &&
            localPath.startsWith(projectFolder + '/')
                ? localPath.slice(projectFolder.length + 1)
                : localPath;

        // Las rutas que comienzan en "/" ya son absolutas desde el dominio.
        if (relativePath.startsWith('/')) {
            return relativePath;
        }

        return normalizedBase + relativePath;
    }

    // Si no es una ruta, se interpreta como ID de archivo de Google Drive.
    return `https://lh3.googleusercontent.com/d/${encodeURIComponent(value)}`;
}
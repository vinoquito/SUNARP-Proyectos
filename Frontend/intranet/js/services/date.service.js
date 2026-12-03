/**
 * Utilidades de fechas reutilizables en la intranet.
 * Los cálculos se realizan en UTC para evitar cambios de día por zona horaria.
 */
const dateService = Object.freeze({
    getMonthName(month, locale = 'es-PE') {
        const value = Number(month);

        if (!Number.isInteger(value) || value < 1 || value > 12) {
            return '';
        }

        const date = new Date(Date.UTC(2024, value - 1, 1));

        return new Intl.DateTimeFormat(locale, {
            month: 'long',
            timeZone: 'UTC'
        }).format(date).toLocaleLowerCase(locale);
    },

    getWeekdayName(day, month, year, locale = 'es-PE') {
        const d = Number(day);
        const m = Number(month);
        const y = Number(year);

        if (
            !Number.isInteger(d) ||
            !Number.isInteger(m) ||
            !Number.isInteger(y) ||
            d < 1 ||
            d > 31 ||
            m < 1 ||
            m > 12 ||
            y < 1
        ) {
            return '';
        }

        const date = new Date(Date.UTC(y, m - 1, d));

        if (
            date.getUTCFullYear() !== y ||
            date.getUTCMonth() + 1 !== m ||
            date.getUTCDate() !== d
        ) {
            return '';
        }

        return new Intl.DateTimeFormat(locale, {
            weekday: 'long',
            timeZone: 'UTC'
        }).format(date).toLocaleLowerCase(locale);
    },

    formatLongDate(day, month, year, locale = 'es-PE') {
        const d = Number(day);
        const monthName = this.getMonthName(month, locale);
        const weekdayName = this.getWeekdayName(day, month, year, locale);

        if (!monthName || !weekdayName || !Number.isInteger(d)) {
            return '';
        }

        return `El ${weekdayName} ${d} de ${monthName}`;
    }
});

const CardPersona = {
    props: {
        title: {
            type: String,
            default: ''
        },
        items: {
            type: Array,
            default: () => []
        }
    },

    methods: {
        getGroupTitle() {
            const labels = {
                hoy: 'Hoy',
                'próximos': 'Próximos',
                recientes: 'Recientes'
            };

            const key = String(this.title || '').trim().toLowerCase();

            return labels[key] || (
                key
                    ? key.charAt(0).toUpperCase() + key.slice(1)
                    : ''
            );
        },

        getFullName(item) {
            const names = [
                item.firstName,
                item.lastName
            ]
                .map(value => String(value || '').trim())
                .filter(Boolean);

            return names.join(' ') || item.text || 'Sin nombre';
        },

        getInitials(item) {
            const parts = this.getFullName(item)
                .split(/\s+/)
                .filter(Boolean);

            return parts
                .slice(0, 2)
                .map(part => part.charAt(0).toUpperCase())
                .join('');
        },

        formatEventDate(item) {
            const day = Number(item.day);
            const month = Number(item.month);

            if (
                !Number.isInteger(day) ||
                !Number.isInteger(month) ||
                day < 1 ||
                day > 31 ||
                month < 1 ||
                month > 12
            ) {
                return '';
            }

            return String(day).padStart(2, '0') + '/' +
                String(month).padStart(2, '0');
        },

        hasServiceYears(item) {
            return (
                item.serviceYears !== '' &&
                item.serviceYears !== null &&
                item.serviceYears !== undefined &&
                Number.isFinite(Number(item.serviceYears))
            );
        },

        formatServiceYears(item) {
            const years = Number(item.serviceYears);

            return years + (years === 1
                ? ' año de servicio'
                : ' años de servicio');
        },

        onImageError(event) {
            event.target.style.display = 'none';
        }
    },

    template: `
        <section class="w-full space-y-4">

            <div
                v-if="title"
                class="flex flex-wrap items-center justify-between gap-2"
            >
                <h2 class="text-xl font-bold text-gray-800">
                    {{ getGroupTitle() }}
                </h2>

                <span class="text-sm text-gray-500">
                    {{ items.length }}
                    {{ items.length === 1 ? 'persona' : 'personas' }}
                </span>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">

                <article
                    v-for="(item, index) in items"
                    :key="item.raw?.id || item.imageId || index"
                    class="flex min-w-0 items-center gap-4 rounded-lg border border-gray-200 bg-white p-4 shadow-sm"
                >
                    <div
                        class="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100 text-lg font-semibold text-gray-500"
                        aria-hidden="true"
                    >
                        <span>{{ getInitials(item) }}</span>

                        <img
                            v-if="item.image"
                            :src="item.image"
                            :alt="'Fotografía de ' + getFullName(item)"
                            width="80"
                            height="80"
                            loading="lazy"
                            decoding="async"
                            class="absolute inset-0 h-full w-full object-cover"
                            @error="onImageError"
                        >
                    </div>

                    <div class="min-w-0 flex-1">
                        <h3 class="break-words text-base font-semibold leading-snug text-gray-800">
                            {{ getFullName(item) }}
                        </h3>

                        <p
                            v-if="formatEventDate(item)"
                            class="mt-1 text-sm text-gray-500"
                        >
                            {{ hasServiceYears(item) ? 'Aniversario:' : 'Cumpleaños:' }}
                            <span class="font-medium text-gray-700">
                                {{ formatEventDate(item) }}
                            </span>
                        </p>

                        <p
                            v-if="hasServiceYears(item)"
                            class="mt-2 text-sm font-semibold text-gray-700"
                        >
                            {{ formatServiceYears(item) }}
                        </p>
                    </div>
                </article>

            </div>

        </section>
    `
};

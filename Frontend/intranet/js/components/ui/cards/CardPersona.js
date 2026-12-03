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

        formatEventLabel(item) {
            const year = Number(item.eventYear) || new Date().getFullYear();
            const date = dateService.formatLongDate(
                item.day,
                item.month,
                year
            );

            if (!date) return '';

            return this.hasServiceYears(item)
                ? date + ' cumple ' + this.formatServiceYears(item) + ':'
                : date + ' cumpleaños:';
        },

        hasEmploymentDetails(item) {
            return Boolean(
                String(item.cargo || '').trim() ||
                String(item.sede || '').trim() ||
                String(item.organizationalUnit || '').trim()
            );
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

            <div class="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

                <article
                    v-for="(item, index) in items"
                    :key="item.raw?.id || item.imageId || index"
                    class="flex min-w-0 min-h-[190px] items-start gap-5 rounded-lg border border-gray-200 bg-white p-5 shadow-sm"
                >
                    <div
                        class="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-100 text-xl font-semibold text-gray-500"
                        aria-hidden="true"
                    >
                        <span>{{ getInitials(item) }}</span>

                        <img
                            v-if="item.image"
                            :src="item.image"
                            :alt="'Fotografía de ' + getFullName(item)"
                            width="112"
                            height="112"
                            loading="lazy"
                            decoding="async"
                            class="absolute inset-0 h-full w-full object-cover"
                            @error="onImageError"
                        >
                    </div>

                    <div class="min-w-0 flex-1">
                        <p
                            v-if="formatEventLabel(item)"
                            class="text-sm leading-snug text-gray-600"
                        >
                            {{ formatEventLabel(item) }}
                        </p>

                        <h3 class="mt-2 break-words text-base font-semibold leading-snug text-gray-800">
                            {{ getFullName(item) }}
                        </h3>

                        <p
                            v-if="item.cargo"
                            class="mt-2 break-words text-sm font-medium leading-snug text-gray-700"
                        >
                            {{ item.cargo }}
                        </p>

                        <p
                            v-if="item.organizationalUnit"
                            class="mt-1 break-words text-xs leading-snug text-gray-600"
                        >
                            {{ item.organizationalUnit }}
                        </p>

                        <p
                            v-if="item.sede"
                            class="mt-1 break-words text-sm text-gray-500"
                        >
                            {{ item.sede }}
                        </p>
                    </div>
                </article>

            </div>
        </section>
    `
};

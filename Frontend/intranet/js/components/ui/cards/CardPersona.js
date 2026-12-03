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

    computed: {
        isTodayGroup() {
            return String(this.title || '').trim().toLocaleLowerCase('es-PE') === 'hoy';
        }
    },

    methods: {
        getGroupTitle() {
            const labels = {
                hoy: 'Hoy',
                'próximos': 'Próximos',
                recientes: 'Recientes'
            };

            const key = String(this.title || '').trim().toLocaleLowerCase('es-PE');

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

        getEventDate(item) {
            const year = Number(item.eventYear) || new Date().getFullYear();

            return dateService.formatLongDate(
                item.day,
                item.month,
                year
            );
        },

        getEventIntro(item) {
            const date = this.getEventDate(item);
            if (!date) return '';

            return this.hasServiceYears(item)
                ? date + ' cumple'
                : date;
        },

        getEventDetail(item) {
            return this.hasServiceYears(item)
                ? this.formatServiceYears(item) + ':'
                : 'cumpleaños:';
        },

        onImageError(event, item) {
            console.error(
                '[CardPersona] No se pudo cargar la fotografía.',
                {
                    personaId: item?.raw?.id || '',
                    imageId: item?.imageId || '',
                    url: event?.target?.src || ''
                }
            );

            event.target.style.display = 'none';
        }
    },

    template: `
        <section class="card-persona-section w-full space-y-5">

            <div
                v-if="title"
                class="card-persona-heading"
            >
                <h2 class="text-xl font-bold text-gray-800">
                    {{ getGroupTitle() }}
                </h2>

                <span class="card-persona-count">
                    {{ items.length }}
                    {{ items.length === 1 ? 'persona' : 'personas' }}
                </span>
            </div>

            <div
                class="card-persona-grid"
                :class="{ 'card-persona-grid--today': isTodayGroup }"
            >
                <article
                    v-for="(item, index) in items"
                    :key="item.raw?.id || item.imageId || index"
                    class="card-persona-card"
                    :class="{ 'card-persona-card--today': isTodayGroup }"
                >
                    <div class="card-persona-photo" aria-hidden="true">
                        <span>{{ getInitials(item) }}</span>

                        <img
                            v-if="item.image"
                            :src="item.image"
                            :alt="'Fotografía de ' + getFullName(item)"
                            width="168"
                            height="168"
                            loading="lazy"
                            decoding="async"
                            @error="onImageError($event, item)"
                        >
                    </div>

                    <div class="card-persona-content">
                        <p
                            v-if="getEventIntro(item)"
                            class="card-persona-event"
                        >
                            {{ getEventIntro(item) }}
                        </p>

                        <p
                            v-if="getEventDetail(item)"
                            class="card-persona-event-detail"
                        >
                            {{ getEventDetail(item) }}
                        </p>

                        <h3 class="card-persona-name">
                            {{ getFullName(item) }}
                        </h3>

                        <p
                            v-if="item.cargo"
                            class="card-persona-role"
                        >
                            {{ item.cargo }}
                        </p>

                        <p
                            v-if="item.organizationalUnit"
                            class="card-persona-unit"
                        >
                            {{ item.organizationalUnit }}
                        </p>

                        <p
                            v-if="item.sede"
                            class="card-persona-location"
                        >
                            {{ item.sede }}
                        </p>
                    </div>
                </article>
            </div>
        </section>
    `
};

const CardPersona = {
    props: {
        title: {
            type: String,
            default: ''
        },
        items: {
            type: Array,
            default: () => []
        },
        type: {
            type: String,
            default: 'card-persona'
        },
        carouselItem: {
            type: Boolean,
            default: false
        }
    },

    computed: {
        isTodayGroup() {
            return String(this.title || '').trim().toLocaleLowerCase('es-PE') === 'hoy';
        },
        isBirthdayCard() {
            return this.type === 'card-persona-cumpleanios';
        },
        isServiceAnniversaryCard() {
            return this.type === 'card-persona-anios-servicio';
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

        getEventWeekday(item) {
            const year = Number(item.eventYear) || new Date().getFullYear();
            const weekday = dateService.getWeekdayName(
                item.day,
                item.month,
                year
            );

            return weekday ? 'El ' + weekday : '';
        },

        getEventDayMonth(item) {
            const day = Number(item.day);
            const month = dateService.getMonthName(item.month);

            if (!Number.isInteger(day) || day < 1 || !month) {
                return '';
            }

            return day + ' de ' + month;
        },

        getEventSuffix(item) {
            if (this.isServiceAnniversaryCard) {
                return 'cumple ' + this.formatServiceYears(item) + ':';
            }

            return 'cumpleaños:';
        },

        getGmailComposeUrl(item) {
            const email = String(item.email || '').trim();

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return '';
            }

            return 'https://mail.google.com/mail/?view=cm&fs=1&to=' +
                encodeURIComponent(email);
        },

        getCardStyle() {
            const backgroundImage = this.isServiceAnniversaryCard
                ? "url('imagenes/upload/fondos/fondo-anios-servicio.jpg')"
                : 'var(--card-persona-background-image)';

            return {
                paddingTop: this.isTodayGroup ? '5rem' : '4.5rem',
                ...(this.isBirthdayCard ? {} : {
                    backgroundImage: `linear-gradient(105deg, rgba(255, 255, 255, 0.44) 0%, rgba(255, 255, 255, 0.40) 100%), ${backgroundImage}`
                })
            };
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
                :class="{ 'card-persona-grid--today': isTodayGroup, 'card-persona-grid--carousel': carouselItem }"
            >
                <article
                    v-for="(item, index) in items"
                    :key="item.raw?.id || item.imageId || index"
                    class="card-persona-card sunarp-card-surface"
                    :class="{ 'card-persona-card--today': isTodayGroup, 'card-persona-card--birthday': isBirthdayCard }"
                    :style="getCardStyle()"
                >
                    <header
                        v-if="getEventWeekday(item) && getEventDayMonth(item)"
                        class="card-persona-header"
                    >
                        <p
                            class="card-persona-event"
                            :style="{ color: 'var(--sunarp-turquoise)' }"
                        >
                            {{ getEventWeekday(item) }} <span>{{ getEventDayMonth(item) }}</span> {{ getEventSuffix(item) }}
                        </p>
                    </header>

                    <div class="card-persona-body">
                        <div class="card-persona-photo" aria-hidden="true">
                            <span>{{ getInitials(item) }}</span>

                            <img
                                v-if="item.image"
                                :src="item.image"
                                :alt="'Fotografía de ' + getFullName(item)"
                                :width="isTodayGroup ? 168 : 80"
                                :height="isTodayGroup ? 168 : 80"
                                loading="lazy"
                                decoding="async"
                                @error="onImageError($event, item)"
                            >
                        </div>

                        <div class="card-persona-content">
                            <h3 class="card-persona-name">
                                {{ getFullName(item) }}
                            </h3>

                            <p
                                v-if="item.cargo"
                                class="card-persona-role"
                            >
                                {{ item.cargo }}
                            </p>

                            <div class="card-persona-details">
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
                        </div>
                    </div>

                    <footer
                        v-if="getGmailComposeUrl(item)"
                        class="card-persona-footer"
                    >
                        <a
                            :href="getGmailComposeUrl(item)"
                            class="card-persona-greeting-link text-sm font-semibold text-teal-700 underline underline-offset-4 hover:text-teal-900"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Escríbele un saludo
                        </a>
                    </footer>
                </article>
            </div>
        </section>
    `
};

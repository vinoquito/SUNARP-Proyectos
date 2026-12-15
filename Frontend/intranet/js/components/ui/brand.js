const Brand = {
    props: {
        brand: {
            type: Object,
            default: () => ({})
        }
    },

    methods: {
        getImageUrl() {
            if (!this.brand?.image_id) {
                return '';
            }

            return typeof buildImageUrl === 'function'
                ? buildImageUrl(this.brand.image_id)
                : '';
        }
    },

    template: `
        <a
            :href="brand.url_destination || '/intranet/'"
            :target="brand.target || '_self'"
            :rel="brand.target === '_blank' ? 'noopener noreferrer' : null"
            class="flex min-w-0 items-center gap-3 ms-2 md:me-24"
        >
            <img
                v-if="getImageUrl()"
                :src="getImageUrl()"
                :alt="brand.image_name || brand.text || 'Logo de intranet'"
                class="h-12 w-auto max-w-24 shrink-0 object-contain"
            />

            <span class="flex min-w-0 flex-col">
                <span
                    v-if="brand.text"
                    class="text-xl font-semibold whitespace-nowrap text-sunarp-gray"
                >
                    {{ brand.text }}
                </span>

                <span
                    v-if="brand.description"
                    class="mt-0.5 text-lg font-bold leading-tight whitespace-normal sm:whitespace-nowrap text-sunarp-turquoise"
                >
                    {{ brand.description }}
                </span>
            </span>
        </a>
    `
};
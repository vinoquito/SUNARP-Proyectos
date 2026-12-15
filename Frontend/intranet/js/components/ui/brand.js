const Brand = {
    props: {
        brand: {
            type: Object,
            default: () => ({})
        }
    },

    template: `
        <a
            :href="brand.url_destination || '/intranet/'"
            :target="brand.target || '_self'"
            :rel="brand.target === '_blank' ? 'noopener noreferrer' : null"
            class="flex flex-col ms-2 md:me-24"
        >
            <span class="text-xl font-semibold whitespace-nowrap text-sunarp-gray">
                Intranet Sunarp
            </span>

            <span
                
                class="mt-0.5 text-lg leading-tight whitespace-normal sm:whitespace-nowrap text-sunarp-turquoise"
            >
                para la gestión del conocimiento
            </span>
        </a>
    `
};
// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  ssr: false,
  compatibilityDate: '2025-07-15',
  devtools: { enabled: process.env.NUXT_DEVTOOLS === 'true' },
  modules: ['@nuxtjs/tailwindcss'],
  css: ['driver.js/dist/driver.css', '~/assets/css/main.css'],
  postcss: {
    plugins: {
      'tailwindcss/nesting': false,
    },
  },
  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://localhost:5000/api/v1',
    },
  },
  app: {
    pageTransition: false,
    layoutTransition: false,
    head: {
      link: [
        { rel: 'icon', type: 'image/png', href: '/images/kms-icon.png' },
        {
          rel: 'preload',
          href: '/fonts/Geist-Variable.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: '',
        },
        {
          rel: 'preload',
          href: '/fonts/GeistMono-Variable.woff2',
          as: 'font',
          type: 'font/woff2',
          crossorigin: '',
        },
      ],
    },
  },
})

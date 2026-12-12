import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const NOITE = '#17110E'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // PWA com service worker próprio (src/sw.ts): precache, cache do mapa e das RPCs, e o push.
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // O SW novo assume sozinho (skipWaiting + clientsClaim no sw.ts) e a página recarrega.
      registerType: 'autoUpdate',
      // O registro fica no main.tsx, pelo módulo virtual:pwa-register.
      injectRegister: false,
      // Os ícones já entram pelo globPatterns abaixo; sem isto eles iam em dobro e o de 1024 junto.
      includeManifestIcons: false,
      injectManifest: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,woff2}'],
        // O ícone de 1024 só serve para a loja; fica fora do precache.
        globIgnores: ['**/icone-1024.png'],
      },
      manifest: {
        id: '/',
        name: 'Mapere',
        short_name: 'Mapere',
        description:
          'Saiba se o posto de recarga está livre e funcionando agora, com o status confirmado por quem está lá.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: NOITE,
        background_color: NOITE,
        categories: ['navigation', 'travel', 'utilities'],
        icons: [
          { src: '/icons/icone-48.png', sizes: '48x48', type: 'image/png', purpose: 'any' },
          { src: '/icons/icone-72.png', sizes: '72x72', type: 'image/png', purpose: 'any' },
          { src: '/icons/icone-96.png', sizes: '96x96', type: 'image/png', purpose: 'any' },
          { src: '/icons/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icone-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})

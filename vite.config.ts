import path from "path"
import react from "@vitejs/plugin-react-swc"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // autoUpdate + skipWaiting no SW: evita ficar preso a um precache antigo
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      manifest: {
        name: 'Zelote - Sistema de Controle de Empréstimos',
        short_name: 'Zelote',
        description: 'Sistema de controle de empréstimos e devoluções de Chromebooks',
        theme_color: '#0a84ff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      devOptions: {
        enabled: false,
        type: 'module',
      },
      injectManifest: {
        maximumFileSizeToCacheInBytes: 4000000,
        // index.html NUNCA vai para o precache: navegações (incluindo "/") devem
        // sempre buscar o HTML atual na rede, senão um HTML antigo em cache
        // aponta para assets que não existem mais e deixa a tela branca.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff2}'],
        globIgnores: ['**/index.html', '**/sw.js', '**/sw.mjs'],
      }
    })
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ['react', 'react-dom'],
  },
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-pdf': ['jspdf'],
          'vendor-charts': ['recharts'],
        }
      }
    }
  },
  server: {
    host: true,   // Permite acesso pela rede
    // Removendo https: true
    hmr: {
      protocol: 'ws',
      host: 'localhost',
    }
  }
})
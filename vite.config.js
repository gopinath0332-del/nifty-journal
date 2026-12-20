import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  if (!demo && !loadEnv(mode, process.cwd(), 'FIREBASE_').FIREBASE_API_KEY) {
    throw new Error('FIREBASE_API_KEY is missing. Copy .env.example to .env and fill it in, or use "npm run demo".')
  }
  return {
    base: './', // relative, so it works on localhost and in a GitHub Pages subfolder
    plugins: [vue()],
    // Each name is listed in full so a private FIREBASE_* key added later can never reach the browser.
    envPrefix: [
      'VITE_',
      'FIREBASE_API_KEY',
      'FIREBASE_AUTH_DOMAIN',
      'FIREBASE_PROJECT_ID',
      'FIREBASE_STORAGE_BUCKET',
      'FIREBASE_MESSAGING_SENDER_ID',
      'FIREBASE_APP_ID',
    ],
    resolve: {
      alias: {
        '@backend': fileURLToPath(new URL(`./src/backend/${demo ? 'demo' : 'firebase'}.js`, import.meta.url)),
      },
    },
    build: {
      chunkSizeWarningLimit: 700, // Firebase alone is over the 500 kB default
      rollupOptions: {
        output: { manualChunks: (id) => (/node_modules\/@?firebase\//.test(id) ? 'firebase' : undefined) },
      },
    },
  }
})

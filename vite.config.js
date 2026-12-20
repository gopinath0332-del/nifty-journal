import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

// Listed in full so a private FIREBASE_* key added later can never reach the browser.
const FIREBASE_SETTINGS = [
  'FIREBASE_API_KEY',
  'FIREBASE_AUTH_DOMAIN',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_MESSAGING_SENDER_ID',
  'FIREBASE_APP_ID',
]

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  const env = loadEnv(mode, process.cwd(), 'FIREBASE_')
  const missing = FIREBASE_SETTINGS.filter((name) => !env[name])
  if (!demo && missing.length) {
    throw new Error(`Missing ${missing.join(', ')}. Set them in .env (see .env.example) or, on GitHub, as Actions secrets. Or use "npm run demo".`)
  }
  return {
    base: './', // relative, so it works on localhost and in a GitHub Pages subfolder
    plugins: [vue()],
    envPrefix: ['VITE_', ...FIREBASE_SETTINGS],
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

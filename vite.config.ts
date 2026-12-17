import react from '@vitejs/plugin-react'
import tailwindcss from "@tailwindcss/vite"
import {defineConfig, loadEnv} from 'vite'

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: {
      proxy: {
        '/api': {
          target: env.BACKEND_URL || 'http://127.0.0.1:3001',
          rewrite: (path: string) => path.replace(/^\/api/, ''),
        },
        '/uploads': {
          target: env.BACKEND_URL || 'http://127.0.0.1:3001',
        },
      },
    },
  }
})

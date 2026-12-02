import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_PROXY_')
  const apiProxy = {
    target: env.API_PROXY_TARGET || 'http://127.0.0.1:3000',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  }
  const proxy = {
    '/api/sensor-data': apiProxy,
    '/api/analytics': apiProxy,
  }

  return { plugins: [react()], server: { proxy }, preview: { proxy } }
})

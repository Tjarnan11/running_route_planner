import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { routeMiddleware } from './server/routeProxy.ts'

export default defineConfig(({ mode }) => {
  const { ORS_API_KEY } = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [
      react(),
      {
        name: 'local-route-proxy',
        configureServer(server) {
          server.middlewares.use(routeMiddleware(ORS_API_KEY))
        },
        configurePreviewServer(server) {
          server.middlewares.use(routeMiddleware(ORS_API_KEY))
        },
      },
    ],
  }
})

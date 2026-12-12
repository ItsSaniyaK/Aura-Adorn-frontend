import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Vite configuration.
 *
 * Two things matter for this project:
 *
 * 1. NO PROXY. The browser talks to each Spring Boot service directly,
 *    using the absolute URLs in VITE_*_URL. Those are different origins
 *    from the Vite dev server, so the request is cross-origin. That is
 *    fine -- CORS is configured on the backend with
 *    allowCredentials(true) precisely so the HTTP-only JWT cookie travels
 *    with it. A proxy would hide the real deployment topology and make
 *    cookies behave differently in dev than in production.
 *
 * 2. The dev server port is fixed at 5173 because that is the origin
 *    listed in each service's CORS_ALLOWED_ORIGINS default.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})

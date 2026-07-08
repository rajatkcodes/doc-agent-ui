import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// All API paths proxy to the FastAPI backend, so the UI needs no CORS setup
// and download links work as plain hrefs.
const backend = process.env.BACKEND_URL || 'http://localhost:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/agent': backend,
      '/history': backend,
      '/documents': backend,
      '/health': backend,
      '/ready': backend,
    },
  },
})

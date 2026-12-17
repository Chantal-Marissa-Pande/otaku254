import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In local development, /api/chat goes to the Express server (npm run dev:backend).
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})

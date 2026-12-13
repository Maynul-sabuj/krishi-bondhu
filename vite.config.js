import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// base './' so the static build works on GitHub Pages, Netlify or Vercel
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // In dev, forward /api calls to the Express backend (npm run server)
  server: { proxy: { '/api': 'http://localhost:3001' } },
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,        // Bind to 0.0.0.0 — required for GitHub Codespaces and StackBlitz
    port: 5173,
    strictPort: false, // Fall back to next available port if 5173 is taken
  },
})

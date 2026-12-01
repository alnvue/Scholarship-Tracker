import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Requests to /api go to the Flask server, so the app and the server share one address.
// Flask must be running (python app.py) for these to work.
const api = { '/api': 'http://127.0.0.1:5000' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: api },
  preview: { proxy: api },
})

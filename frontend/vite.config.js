import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The backend's default CORS_ORIGIN is http://localhost:5173, so keep this port fixed.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, host: true },
});

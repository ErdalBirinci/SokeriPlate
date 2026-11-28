import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, isPreview }) => ({
  // Project Pages: https://<user>.github.io/SokeriPlate/. The preview server
  // must use the built base path too, otherwise its hashed assets 404.
  base: command === 'build' || isPreview ? '/SokeriPlate/' : '/',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
}));

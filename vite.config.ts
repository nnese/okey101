import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { mimFilesPlugin } from './plugins/mimFilesPlugin';

export default defineConfig({
  plugins: [react(), mimFilesPlugin()],
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});

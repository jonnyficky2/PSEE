import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'frontend/react',
  plugins: [react()],
  build: {
    outDir: '../../dist/frontend-react',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
  },
});

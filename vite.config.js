import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site at https://<user>.github.io/<repo>/,
// so production builds need the repo name as the base path.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
  base: command === 'build' ? process.env.BASE_PATH || '/Calendar/' : '/',
}));

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Relative URLs, so the build works at /lego-pictures-web/, on a custom domain or from any folder.
  base: './',
  worker: { format: 'es' },
});

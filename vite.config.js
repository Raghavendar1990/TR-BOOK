import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // GitHub Pages project sites live under /<repository>/; Android/web root builds stay at /.
  base: process.env.VITE_BASE_PATH || '/',
});

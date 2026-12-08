import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A relative base lets the build run under any GitHub Pages repo path.
export default defineConfig({
  base: './',
  plugins: [react()],
});

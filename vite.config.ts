import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base: './' — одинаково работает на GitHub Pages (/fitme-app/) и Netlify (/)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});

// vite.config.js
import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        // Define as duas páginas como pontos de entrada
        main: resolve(__dirname, 'index.html'), // sua página de login
        app: resolve(__dirname, 'ipriced.html'), // sua página principal
      },
    },
  },
});
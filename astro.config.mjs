// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  integrations: [react()],

  adapter: node({
    mode: 'standalone'
  }),

  vite: {
    server: {
      watch: {
        // Los archivos de datos se escriben en tiempo de ejecución. Si Vite los
        // vigila, cada asignación recarga la página y se pierde el estado de React.
        // La interfaz se actualiza de forma reactiva con las respuestas de la API.
        ignored: ['**/src/data/*.json']
      }
    }
  }
});
// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

// Vercel define `VERCEL=1` durante el build. En ese entorno se usa el adaptador
// oficial de Vercel; en local se conserva el adaptador de Node para `dev`/`preview`.
const enVercel = Boolean(process.env.VERCEL);

// https://astro.build/config
export default defineConfig({
  integrations: [react()],

  // El proyecto tiene rutas y endpoints que se renderizan en el servidor
  // (login, dashboards, APIs). `server` garantiza que Vercel cree las funciones
  // necesarias en lugar de publicar solo los archivos estáticos.
  output: 'server',

  adapter: enVercel ? vercel() : node({ mode: 'standalone' }),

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

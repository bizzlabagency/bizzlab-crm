import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Tanpa prefix VITE_, jadi tidak ikut ke bundle publik.
  const { API_PROXY_TARGET = 'http://127.0.0.1:4000' } = loadEnv(mode, process.cwd(), 'API_');

  return {
    plugins: [react(), tailwindcss()],

    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },

    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router)/ },
              { name: 'vendor-query', test: /node_modules[\\/]@tanstack/ },
              { name: 'vendor-zod', test: /node_modules[\\/]zod/ },
              { name: 'vendor-icons', test: /node_modules[\\/]lucide-react/ },
              { name: 'vendor-motion', test: /node_modules[\\/](gsap|lenis)/ },
            ],
          },
        },
      },
    },

    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': API_PROXY_TARGET,
      },
    },

    preview: {
      port: 4173,
      strictPort: true,
    },
  };
});

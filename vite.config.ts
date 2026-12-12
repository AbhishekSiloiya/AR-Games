import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    sourcemap: true,
    rolldownOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        tabletennis: resolve(__dirname, 'table-tennis-proof.html'),
        characterProof: resolve(__dirname, 'tools/character-proof.html'),
        swayArt: resolve(__dirname, 'tools/sway-art.html'),
      },
    },
  },
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
});

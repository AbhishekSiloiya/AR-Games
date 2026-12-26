import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  build: {
    target: 'es2022',
    outDir: mode === 'racket-games' ? 'dist-racket-games' : 'dist',
    sourcemap: true,
    rolldownOptions: {
      input: mode === 'racket-games' ? {
        catalog: resolve(__dirname, 'racket-games/index.html'),
        tabletennis: resolve(__dirname, 'racket-games/table-tennis.html'),
        tennis: resolve(__dirname, 'racket-games/tennis.html'),
      } : {
        main: resolve(__dirname, 'index.html'),
        tabletennis: resolve(__dirname, 'table-tennis-proof.html'),
        characterProof: resolve(__dirname, 'tools/character-proof.html'),
        swayArt: resolve(__dirname, 'tools/sway-art.html'),
      },
    },
  },
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
}));

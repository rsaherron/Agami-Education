import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

export default defineConfig({
  // Required for itch.io HTML5 iframe subdirectory hosting
  base: './',
  resolve: {
    alias: {
      '@agami/audio': path.resolve(repoRoot, 'packages/audio/src/index.ts'),
      '@agami/storage': path.resolve(repoRoot, 'packages/storage/src/index.ts'),
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});

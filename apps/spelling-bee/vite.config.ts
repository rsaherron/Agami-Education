import { defineConfig } from 'vite';

export default defineConfig({
  // Required for itch.io HTML5 iframe subdirectory hosting
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});

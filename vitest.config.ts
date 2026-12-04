import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const repoRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@agami/audio': path.resolve(repoRoot, 'packages/audio/src/index.ts'),
      '@agami/storage': path.resolve(repoRoot, 'packages/storage/src/index.ts'),
    },
  },
});

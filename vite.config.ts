import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative paths, so the build works in a subfolder such as github.io/espresso-lab/.
  base: './',
  plugins: [react(), tailwindcss()],
  // The 3D chunk (three.js) is legitimately large, and it is lazy-loaded.
  build: { chunkSizeWarningLimit: 1100 },
  test: { environment: 'node', include: ['src/**/*.test.ts'], testTimeout: 30_000 },
});

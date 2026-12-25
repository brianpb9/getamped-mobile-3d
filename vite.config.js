import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'vendor-three';
          }
          if (id.includes('src/audio.js')) {
            return 'engine-audio';
          }
          if (id.includes('src/scene3d.js') || id.includes('src/arenas.js') || id.includes('src/textures.js')) {
            return 'engine-3d';
          }
        },
      },
    },
  },
});

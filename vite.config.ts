import { defineConfig } from 'vite';

export default defineConfig({
  // Relative addresses, so the page also works in a folder such as name.github.io/twinroot/.
  base: './',
  // Two devices only play together when they run the same build.
  define: { __BUILD__: JSON.stringify(process.env.BUILD_ID ?? String(Date.now())) },
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 2500 },
});

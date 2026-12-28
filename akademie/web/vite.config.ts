import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import mdx from '@mdx-js/rollup';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // MDX must run before the React plugin so JSX in lessons gets compiled.
  plugins: [{ enforce: 'pre', ...mdx() }, react({ include: /\.(mdx|tsx|ts)$/ })],
  resolve: { alias: { '@content': fileURLToPath(new URL('../content', import.meta.url)) } },
  server: { port: 5174, proxy: { '/api': 'http://localhost:4000' }, fs: { allow: ['..'] } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});

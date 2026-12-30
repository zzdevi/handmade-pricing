import { defineConfig } from 'vite';
import { localizedPages } from './scripts/localize.ts';

export default defineConfig(() => {
  const base = process.env.VITE_BASE_PATH || '/';
  return {
    root: '.',
    base,
    publicDir: 'public',
    plugins: [localizedPages(base)],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
    server: {
      host: '127.0.0.1',
      port: 5174,
    },
    preview: {
      host: '127.0.0.1',
      port: 4174,
    },
  };
});

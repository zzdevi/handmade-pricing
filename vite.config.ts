import { defineConfig } from 'vite';

export default defineConfig(() => {
  const base = process.env.VITE_BASE_PATH || '/';
  return {
    root: '.',
    base,
    publicDir: 'public',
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

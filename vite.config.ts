import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    // Relative asset paths so the build also works from a subfolder,
    // e.g. GitHub Pages, or opened straight off a USB stick in a classroom.
    base: './',
    plugins: [tailwindcss()],
    server: { port: 3000, host: '0.0.0.0' },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY ?? ''),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY ?? '')
    },
    resolve: { alias: { '@': path.resolve(__dirname, '.') } }
  };
});

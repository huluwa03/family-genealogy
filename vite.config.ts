import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { genealogyFsPlugin } from './vite-plugin-genealogy-fs';

export default defineConfig({
  plugins: [react(), tailwindcss(), genealogyFsPlugin()],
  server: {
    port: 5173,
  },
});

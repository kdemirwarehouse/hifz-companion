import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react()],
  // The Quran text is one large chunk by design; it is loaded lazily.
  build: { chunkSizeWarningLimit: 1500 },
});

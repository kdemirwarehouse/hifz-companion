import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Adds sw.js, which saves every file of the build for use without a connection. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const files = [...Object.keys(bundle).filter((f) => f !== 'index.html'), ...readdirSync('public')];
        const source = readFileSync('src/sw.js', 'utf8');
        const hash = createHash('sha256').update(source);
        for (const [name, file] of Object.entries(bundle).sort(([a], [b]) => (a < b ? -1 : 1))) {
          hash.update(name).update(file.type === 'chunk' ? file.code : file.source);
        }
        for (const name of readdirSync('public')) hash.update(readFileSync(`public/${name}`));
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: source
            .replace('[/* files */]', JSON.stringify(files))
            .replace('/* version */', hash.digest('hex').slice(0, 12)),
        });
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), offline()],
  // The Quran text is one large chunk by design; it is loaded lazily.
  build: { chunkSizeWarningLimit: 1500 },
});

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Writes sw.js with the list of built files, so the installed app opens quickly and without a blank page. */
function appShell(): Plugin {
  return {
    name: 'app-shell',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = ['/', '/manifest.webmanifest', '/icon.svg', '/icons/icon-192.png',
        ...Object.keys(bundle).filter((f) => /\.(js|css|woff2)$/.test(f) && !/devanagari|vietnamese|latin-ext/.test(f)).map((f) => '/' + f)];
      const source = readFileSync(new URL('./client/sw.js', import.meta.url), 'utf8');
      const version = createHash('sha256').update(source + files.join()).digest('hex').slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace('__VERSION__', version).replace("'__FILES__'", files.map((f) => JSON.stringify(f)).join(', ')) });
    },
  };
}

export default defineConfig({
  root: 'client',
  plugins: [react(), appShell()],
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  server: {
    host: true,
    proxy: {
      '/socket.io': { target: 'http://localhost:3000', ws: true },
      '/info': 'http://localhost:3000',
    },
  },
});

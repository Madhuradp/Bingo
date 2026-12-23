import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Lets the opening screen show before the styles arrive, and leaves a small Brotli copy of each script and style sheet for the server to send. */
function quickStart(): Plugin {
  const out = new URL('./dist/assets/', import.meta.url);
  return {
    name: 'quick-start',
    apply: 'build',
    transformIndexHtml: { order: 'post', handler: (html) => {
      const styles = /\s*<link rel="stylesheet"[^>]*>/.exec(html)![0];
      return html.replace(styles, '').replace('</body>', styles.trim() + '\n  </body>');
    } },
    closeBundle() { for (const f of readdirSync(out)) if (/\.(js|css)$/.test(f)) writeFileSync(new URL(f + '.br', out), brotliCompressSync(readFileSync(new URL(f, out)))); },
  };
}

/** Writes sw.js with the list of built files, so the installed app opens quickly and without a blank page. */
function appShell(): Plugin {
  return {
    name: 'app-shell',
    apply: 'build',
    generateBundle(_options, bundle) {
      const folder = new URL('./client/public/portraits/', import.meta.url), portraits = readdirSync(folder);
      const files = ['/', '/manifest.webmanifest', '/icon.svg', '/icons/icon-192.png',
        ...portraits.map((f) => '/portraits/' + f),
        ...Object.keys(bundle).filter((f) => /\.(js|css|woff2)$/.test(f) && !/devanagari|vietnamese|latin-ext/.test(f)).map((f) => '/' + f)];
      const source = readFileSync(new URL('./client/sw.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(source + files.join());
      for (const f of portraits) hash.update(readFileSync(new URL(f, folder)));
      const version = hash.digest('hex').slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace('__VERSION__', version).replace("'__FILES__'", files.map((f) => JSON.stringify(f)).join(', ')) });
    },
  };
}

export default defineConfig({
  root: 'client',
  plugins: [react(), quickStart(), appShell()],
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  server: {
    host: true,
    proxy: {
      '/socket.io': { target: 'http://localhost:3000', ws: true },
      '/info': 'http://localhost:3000',
    },
  },
});

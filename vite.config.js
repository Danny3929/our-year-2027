import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Injects the list of built files into dist/sw.js so the web app works offline after one visit.
function swPrecache() {
  return {
    name: 'oy-sw-precache',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const sw = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8')
        .replace('__FILES__', JSON.stringify(['./', ...files.map((f) => `./${f}`)]))
        .replace('__VERSION__', `${pkg.version}-${Date.now().toString(36)}`);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    },
  };
}

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1' },
  build: { outDir: 'dist', target: 'es2020', rollupOptions: { input: 'index.html' } },
  plugins: [swPrecache()],
  test: { environment: 'node' },
});

import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { createReadStream, existsSync, readFileSync } from 'node:fs';

/**
 * Dev-only: serve the real site's /assets directory, which lives two levels up
 * and is therefore outside Vite's root. This lets dev use the exact same
 * styles.css as production instead of a copy that can drift. It adds nothing
 * to the build output.
 */
function siteAssets(): Plugin {
  const dir = resolve(__dirname, '../../assets');
  return {
    name: 'site-assets-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        // Vite rewrites root-relative hrefs in index.html with `base`, so the
        // request arrives as /projects/uk-electricity-map/site-assets/... —
        // match anywhere in the path rather than only at the start.
        const marker = '/site-assets/';
        const at = url.indexOf(marker);
        if (at === -1) return next();
        const file = resolve(dir, url.slice(at + marker.length));
        if (!file.startsWith(dir) || !existsSync(file)) return next();
        res.setHeader(
          'Content-Type',
          file.endsWith('.css') ? 'text/css' : 'application/javascript',
        );
        createReadStream(file).pipe(res);
      });
    },
  };
}

/**
 * At build time the dev shell in index.html is thrown away and the real page
 * — wrapper.html, which carries the site's own nav, footer, meta tags and
 * assets/main.js — is used instead. Vite's generated <script>/<link> tags are
 * lifted out of its own output and spliced into the wrapper, so hashed asset
 * names keep working without anything being hand-maintained.
 */
function siteWrapper(): Plugin {
  return {
    name: 'site-wrapper',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const wrapper = readFileSync(resolve(__dirname, 'wrapper.html'), 'utf8');

        const headTags =
          html.match(
            /<(script|link)\b[^>]*(?:>\s*<\/script>|\/?>)/g,
          )?.filter(
            (t) =>
              // Only Vite's own emitted bundle tags. The dev shell's font link
              // and its /site-assets/ stylesheet are already in wrapper.html
              // (pointing at the real /assets/), so they must not come across.
              t.includes('/projects/uk-electricity-map/assets/') &&
              (t.includes('type="module"') ||
                t.includes('rel="stylesheet"') ||
                t.includes('rel="modulepreload"')),
          ) ?? [];

        if (headTags.length === 0) {
          throw new Error(
            'site-wrapper: found no built asset tags to inject — check the Vite HTML output.',
          );
        }

        return wrapper.replace('</head>', `  ${headTags.join('\n  ')}\n</head>`);
      },
    },
  };
}

/**
 * The rest of timcmaxwell.com is hand-written static HTML with no build step.
 * This app is the exception: it builds into /projects/uk-electricity-map/ at
 * the repo root, and nothing else on the site needs rebuilding when it changes.
 *
 * `base` must match that path or the hashed asset URLs will 404 on GitHub Pages.
 */
export default defineConfig({
  base: '/projects/uk-electricity-map/',
  plugins: [react(), siteAssets(), siteWrapper()],
  // react-three-fiber breaks loudly if more than one copy of React or three
  // ends up in the graph, which is easy to do once drei pulls in three-stdlib.
  resolve: {
    dedupe: ['react', 'react-dom', 'three'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'three', '@react-three/fiber', '@react-three/drei'],
  },
  build: {
    outDir: resolve(__dirname, '../../projects/uk-electricity-map'),
    emptyOutDir: true,
    /**
     * No manualChunks here, deliberately.
     *
     * Hand-written chunk grouping kept breaking the lazy-loading this page
     * depends on: grouping @react-three together pulled React in with it, and
     * grouping it separately stranded Vite's __vitePreload helper in the 3D
     * chunk — which made the entry import that chunk (and three.js with it) on
     * first paint. Rollup's default splitting already keeps everything reachable
     * only through the dynamic `import('./scene/Scene')` out of the entry.
     * There is a test for this: see `npm run check:lazy`.
     */
    chunkSizeWarningLimit: 1200,
  },
});

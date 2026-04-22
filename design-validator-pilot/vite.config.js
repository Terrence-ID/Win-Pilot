import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite config.
 *
 * Notes:
 *   - `base: './'` uses relative asset paths so the build works equally well
 *     when served from the root (`/`) or a subpath (e.g. a Cloudflare Workers
 *     sub-URL). Without this, some hosts serve `/assets/*.js` as 404 and you
 *     get a white screen on first load.
 *   - `worker.format: 'es'` forces the analysis worker to be emitted as an ES
 *     module so it can import three-mesh-bvh et al. without bundling a second
 *     full copy of three.js.
 *   - sourcemaps on in production to make the deployed version debuggable in
 *     DevTools. Turn this off if bundle size matters more than diagnosability.
 */
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2020',
    sourcemap: true,
  },
});

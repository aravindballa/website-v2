import { handle } from '@astrojs/cloudflare/handler';
import { syncReadwiseLibrary } from './utils/readwise';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/og/bookshelf/') && url.pathname.endsWith('.png')) {
      const fallback = await env.ASSETS.fetch(new Request(new URL('/og/bookshelf.png', url), { method: request.method }));
      if (fallback.ok) {
        const headers = new Headers(fallback.headers);
        headers.set('Cache-Control', 'public, max-age=3600');
        return new Response(fallback.body, { status: fallback.status, headers });
      }
    }
    return handle(request, env, ctx);
  },
  async scheduled(_controller, env) {
    await syncReadwiseLibrary(env);
  },
} satisfies ExportedHandler<Env>;

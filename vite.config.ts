import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * En dev, sert /api/wca/token avec la même fonction que sur Vercel,
 * pour tester la connexion WCA sans `vercel dev`.
 */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), 'WCA_'));
      server.middlewares.use('/api/wca/token', async (req, res) => {
        const { POST } = (await server.ssrLoadModule('/api/wca/token.ts')) as typeof import('./api/wca/token');
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const response = await POST(
          new Request('http://localhost/api/wca/token', {
            method: req.method,
            headers: { 'Content-Type': 'application/json' },
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
          }),
        );
        res.statusCode = response.status;
        response.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(await response.text());
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
  server: { port: 5173, strictPort: true },
  test: {
    // Les stats calendaires dépendent du fuseau : on fige celui des tests.
    env: { TZ: 'Europe/Paris' },
    include: ['tests/**/*.test.ts'],
  },
});

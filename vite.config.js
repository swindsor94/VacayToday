import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev middleware: route /api/claude to the serverless handler so `npm run dev` works
// without `vercel dev`. In production, Vercel auto-routes /api/* to api/*.js.
function apiDevPlugin() {
  return {
    name: 'api-dev',
    configureServer(server) {
      server.middlewares.use('/api/claude', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/claude.js');
          // Buffer the body
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const raw = Buffer.concat(chunks).toString('utf8');
          const body = raw ? JSON.parse(raw) : {};

          const fakeReq = { method: req.method, body, headers: req.headers };
          const fakeRes = {
            statusCode: 200,
            _headers: {},
            setHeader(k, v) { this._headers[k] = v; res.setHeader(k, v); },
            status(c) { this.statusCode = c; res.statusCode = c; return this; },
            json(obj) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(obj));
            },
            end(s) { res.end(s); },
          };
          await mod.default(fakeReq, fakeRes);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiDevPlugin()],
  server: { port: 5173 },
});

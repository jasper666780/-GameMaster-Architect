// Run the gateway locally under Node (same code as the Worker).
//   GATEWAY_TOKEN=... OPENAI_API_KEY=... OPENAI_MODEL=... node scripts/local.mjs [port]
// The connector URL is then http://127.0.0.1:<port>/mcp/<GATEWAY_TOKEN>.
import { createServer } from 'node:http';
import { handle } from '../src/worker.js';

export function startGateway({ port = 8787, env = process.env, fetchImpl, log = () => {} } = {}) {
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const request = new Request(`http://127.0.0.1:${port}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
    try {
      const out = await handle(request, env, { fetch: fetchImpl, log });
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(Buffer.from(await out.arrayBuffer()));
    } catch (e) {
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end('gateway error');
    }
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port, close: () => new Promise(r => server.close(r)) })));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2]) || 8787;
  const g = await startGateway({ port, log: x => console.log(JSON.stringify(x)) });
  console.log(`Ready to Go AI gateway on http://127.0.0.1:${g.port}/mcp/<GATEWAY_TOKEN>`);
}

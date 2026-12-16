import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';

const files = new Map([
  ['/', 'demo/index.html'],
  ['/simple', 'examples/collapsible.html'],
  ['/style.css', 'demo/style.css'],
  ...['app', 'camera', 'plates', 'search', 'specimens'].map(name => [`/${name}.js`, `.demo/${name}.js`]),
  ...['index', 'visibility', 'layout'].map(name => [`/dist/${name}.js`, `dist/${name}.js`]),
]);
const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript' };

// Serve only the assets used by this example. Tests reserve an ephemeral loopback port.
export async function serve(port = 0) {
  const server = createServer(async (request, response) => {
    const file = files.get(request.url);
    if (!file) return response.writeHead(404).end();
    try {
      const body = await readFile(new URL('../' + file, import.meta.url));
      response.writeHead(200, {
        'Content-Type': mime[file.split('.').at(-1)] + '; charset=utf-8',
        'Cache-Control': 'no-store',
      }).end(body);
    } catch {
      response.writeHead(500).end('Build the demo with pnpm build:demo.');
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => server[Symbol.asyncDispose](),
  };
}

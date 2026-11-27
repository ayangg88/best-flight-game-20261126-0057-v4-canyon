// Canyon Dawn Run — tiny static server for local play and screenshots.
// Serves the game/ directory (and screenshots/) with no build step:
//   node serve.ts            -> http://localhost:8080/
//   node serve.ts 8123       -> http://localhost:8123/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('./game/', import.meta.url).pathname;
const PORT = parseInt(process.argv[2] || '8080', 10);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };

const server = createServer(async (req, res) => {
  try {
    const path = normalize(join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'));
    if (!path.startsWith(ROOT)) { res.writeHead(403); return res.end('forbidden'); }
    const data = await readFile(path);
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
server.listen(PORT, () => console.log(`Canyon Dawn Run at http://localhost:${PORT}/`));

// Serve only the files that make up the static site.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const port = Number(process.env.PORT || 4390);
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const path = pathname === '/' ? '/index.html' : pathname;
  try {
    if (!/^\/(index\.html|tools\/social-preview\.html|(?:assets|src|vendor)\/[\w.-]+)$/.test(path)) throw Error();
    const data = await readFile(new URL('..' + path, import.meta.url));
    res.writeHead(200, { 'Content-Type': mime[extname(path)], 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log('Cell Explorer at http://127.0.0.1:' + port));

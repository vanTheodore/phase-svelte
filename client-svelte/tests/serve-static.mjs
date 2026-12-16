// Test-only static host that emulates the 200.html SPA fallback.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.env.PHASE_TEST_ROOT ?? 'build');
const fallback = process.env.PHASE_TEST_FALLBACK ?? '200.html';
const port = Number(process.env.PHASE_TEST_PORT ?? '4178');
/** @type {Record<string, string>} */
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    // Test-only stand-in for an externally hosted immutable engine asset.
    if (pathname === '/test-external-engine.wasm' && process.env.PHASE_TEST_EXTERNAL_WASM) {
      response.writeHead(200, { 'content-type': 'application/wasm' });
      createReadStream(process.env.PHASE_TEST_EXTERNAL_WASM).on('error', () => response.destroy()).pipe(response);
      return;
    }
    const file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) throw new Error('Invalid path');
    let target = file;
    let body;
    try { body = await readFile(target); }
    catch { target = path.join(root, fallback); body = await readFile(target); }
    response.writeHead(200, { 'content-type': types[path.extname(target)] ?? 'application/octet-stream' });
    response.end(body);
  } catch { response.writeHead(400).end(); }
}).listen(port, '127.0.0.1');

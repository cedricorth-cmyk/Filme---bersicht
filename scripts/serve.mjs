import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const wurzel = fileURLToPath(new URL('../site', import.meta.url));
const typen = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const port = Number(process.env.PORT) || 8080;

createServer(async (anfrage, antwort) => {
  try {
    const pfad = decodeURIComponent(new URL(anfrage.url, 'http://x').pathname);
    const datei = join(wurzel, normalize(pfad === '/' ? '/index.html' : pfad));
    if (!datei.startsWith(wurzel + sep)) throw new Error('außerhalb');
    const inhalt = await readFile(datei);
    antwort.writeHead(200, { 'Content-Type': `${typen[extname(datei)] ?? 'text/plain'}; charset=utf-8` });
    antwort.end(inhalt);
  } catch {
    antwort.writeHead(404).end('Nicht gefunden');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));

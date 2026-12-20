#!/usr/bin/env node
/**
 * bibliovalor: serves the BiblioVALOR app from this package on your own computer.
 *
 * The app is a set of static files (HTML, CSS and JavaScript modules). Browsers
 * do not load JavaScript modules from file:// addresses, so this command starts
 * a small web server on 127.0.0.1 (your computer only) and prints the address.
 * Nothing is sent anywhere: the server only reads the files of this package, and
 * the analyses run in the browser. It works without an internet connection.
 *
 * Usage:
 *   bibliovalor [--port 8080] [--open] [--host 127.0.0.1]
 *   npx bibliovalor --open
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
import { spawn } from 'node:child_process';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

// Content types for the files the app uses.
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.csv': 'text/csv; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon',
};

/** Reads the command-line options: --port, --host, --open, --help. */
export function parseArgs(argv) {
  const opts = { port: 8080, host: '127.0.0.1', open: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--open' || a === '-o') opts.open = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--port' || a === '-p') opts.port = Number(argv[++i]);
    else if (a.startsWith('--port=')) opts.port = Number(a.slice(7));
    else if (a === '--host') opts.host = argv[++i];
    else if (a.startsWith('--host=')) opts.host = a.slice(7);
  }
  if (!Number.isInteger(opts.port) || opts.port < 0 || opts.port > 65535) throw new Error('The port must be a whole number from 0 to 65535.');
  return opts;
}

/**
 * Maps a request path to a file inside the package, or null when the path would
 * leave the package folder. "/" serves index.html.
 */
export function resolvePath(urlPath, root = ROOT) {
  let p = decodeURIComponent(String(urlPath).split('?')[0].split('#')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(root, p));
  return file === root || file.startsWith(root + sep) ? file : null;
}

/** Creates the HTTP server that answers GET and HEAD requests with package files. */
export function makeServer(root = ROOT) {
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const file = resolvePath(req.url, root);
    try {
      if (!file || !(await stat(file)).isFile()) throw new Error('not found');
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    }
  });
}

/** Opens an address in the default browser of the operating system. */
function openBrowser(url) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).unref(); } catch { /* the address is printed anyway */ }
}

// Run the server only when this file is the program itself, not when a test imports it.
// npm installs the command as a symbolic link (node_modules/.bin/bibliovalor), so both
// paths are resolved to the real file before they are compared.
const realOrSelf = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
const isMain = Boolean(process.argv[1]) && realOrSelf(process.argv[1]) === realOrSelf(fileURLToPath(import.meta.url));
if (isMain) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
  if (opts.help) {
    console.log('Usage: bibliovalor [--port 8080] [--host 127.0.0.1] [--open]\nServes the BiblioVALOR app on your computer. Press Ctrl+C to stop.');
    process.exit(0);
  }
  const server = makeServer();
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${opts.port} is in use. Try another, for example: bibliovalor --port 8081` : e.message);
    process.exit(1);
  });
  server.listen(opts.port, opts.host, () => {
    const url = `http://${opts.host === '0.0.0.0' ? 'localhost' : opts.host}:${server.address().port}/`;
    console.log(`BiblioVALOR is running at ${url}\nPress Ctrl+C to stop.`);
    if (opts.open) openBrowser(url);
  });
}

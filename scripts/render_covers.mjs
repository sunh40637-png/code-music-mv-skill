#!/usr/bin/env node
// =========================================================================
// Zero-dependency Douyin Cover Exporter (16:9 + 3:4 PNGs via Headless Chrome)
// Expects the HTML page to expose: window.renderCover(index, width, height) -> dataURL
//
// Usage:
//   node scripts/render_covers.mjs --dir=mv --html=covers.html --count=4 --out=out/covers
// =========================================================================
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';

function getArg(name, fallback = null) {
  const prefix = `--${name}=`;
  const hit = process.argv.find(a => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

const CWD = process.cwd();
const MV_DIR = path.resolve(CWD, getArg('dir', 'mv'));
const HTML_FILE = getArg('html', 'covers.html');
const OUT_DIR = path.resolve(CWD, getArg('out', 'out/covers'));
const COUNT = Number(getArg('count', '4'));
const CHROME = getArg('chrome', process.env.CHROME_PATH || (
  process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : 'google-chrome'
));

fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8' };
const server = http.createServer((req, res) => {
  const rel = (req.url || '/').split('?')[0].replace(/^\/+/, '') || HTML_FILE;
  const full = path.resolve(MV_DIR, rel);
  if (!full.startsWith(MV_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404); res.end(); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  res.end(fs.readFileSync(full));
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const debugPort = 9500 + Math.floor(Math.random() * 300);
const userDataDir = path.join(os.tmpdir(), `code-mv-covers-${Date.now()}`);
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${userDataDir}`,
  '--window-size=1280,1200', `http://127.0.0.1:${port}/${HTML_FILE}`
], { stdio: 'ignore' });

let wsUrl;
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
    const p = list.find(x => x.type === 'page' && x.webSocketDebuggerUrl);
    if (p) { wsUrl = p.webSocketDebuggerUrl; break; }
  } catch {}
  await new Promise(r => setTimeout(r, 120));
}
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pend = new Map();
ws.onmessage = e => {
  const d = JSON.parse(e.data);
  if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result); pend.delete(d.id); }
};
const send = (method, params = {}) => new Promise(res => { pend.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });

await send('Page.navigate', { url: `http://127.0.0.1:${port}/${HTML_FILE}` });
for (let i = 0; i < 40; i++) {
  const r = await send('Runtime.evaluate', { expression: 'typeof window.renderCover === "function"', returnByValue: true });
  if (r.result?.value) break;
  await new Promise(r => setTimeout(r, 100));
}

try {
  for (let i = 0; i < COUNT; i++) {
    const tag = String(i + 1).padStart(2, '0');
    const r16 = await send('Runtime.evaluate', { expression: `window.renderCover(${i}, 1280, 720)`, returnByValue: true });
    if (r16.exceptionDetails) throw new Error(JSON.stringify(r16.exceptionDetails));
    fs.writeFileSync(path.join(OUT_DIR, `cover_${tag}_16x9.png`), Buffer.from(r16.result.value.replace(/^data:image\/png;base64,/, ''), 'base64'));

    const r34 = await send('Runtime.evaluate', { expression: `window.renderCover(${i}, 900, 1200)`, returnByValue: true });
    if (r34.exceptionDetails) throw new Error(JSON.stringify(r34.exceptionDetails));
    fs.writeFileSync(path.join(OUT_DIR, `cover_${tag}_3x4.png`), Buffer.from(r34.result.value.replace(/^data:image\/png;base64,/, ''), 'base64'));
    console.log(`Exported cover_${tag}: 16x9 + 3x4`);
  }
} finally {
  ws.close();
  chrome.kill('SIGKILL');
  server.close();
  await new Promise(r => setTimeout(r, 180));
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}

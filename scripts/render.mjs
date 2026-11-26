#!/usr/bin/env node
// =========================================================================
// Zero-dependency Headless Chrome + FFmpeg frame renderer for code-music-mv
// Requires: Node 22+, Google Chrome, FFmpeg.
//
// Usage:
//   node scripts/render.mjs --contact --dir=mv --duration=118.2
//   node scripts/render.mjs --contact --dir=mv --times=12.5,58.2,91.5
//   node scripts/render.mjs --mp4 --dir=mv --audio=assets/song.m4a --duration=118.2 --out=out/mv.mp4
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
const HTML_FILE = getArg('html', 'index.html');
const AUDIO_PATH = getArg('audio') ? path.resolve(CWD, getArg('audio')) : null;
const OUT_MP4 = path.resolve(CWD, getArg('out', 'out/mv_full.mp4'));
const QA_DIR = path.resolve(CWD, getArg('qa-dir', 'out/qa'));
const WIDTH = Number(getArg('width', '1280'));
const HEIGHT = Number(getArg('height', '720'));
const FPS = Number(getArg('fps', '24'));
const DURATION = Number(getArg('duration', '60'));
const MODE = process.argv.includes('--mp4') ? 'mp4' : 'contact';
const CHROME = getArg('chrome', process.env.CHROME_PATH || (
  process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : 'google-chrome'
));

if (MODE === 'mp4') fs.mkdirSync(path.dirname(OUT_MP4), { recursive: true });
else fs.mkdirSync(QA_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? HTML_FILE : urlPath.replace(/^\/+/, '');
  const full = path.resolve(MV_DIR, rel);
  if (!full.startsWith(MV_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  res.end(fs.readFileSync(full));
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const debugPort = 9300 + Math.floor(Math.random() * 500);
const userDataDir = path.join(os.tmpdir(), `code-mv-chrome-${Date.now()}`);
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${userDataDir}`,
  `--window-size=${WIDTH},${HEIGHT}`,
  `http://127.0.0.1:${port}/`
], { stdio: 'ignore' });

async function waitForWsUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
      const page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('Chrome DevTools failed to start');
}

const wsUrl = await waitForWsUrl();
const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let msgId = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const data = JSON.parse(ev.data);
  if (data.id && pending.has(data.id)) {
    const { res, rej } = pending.get(data.id);
    pending.delete(data.id);
    if (data.error) rej(new Error(data.error.message));
    else res(data.result);
  }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++msgId;
  pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:${port}/` });

for (let i = 0; i < 50; i++) {
  const r = await send('Runtime.evaluate', { expression: 'typeof window.renderAt === "function"', returnByValue: true });
  if (r.result?.value) break;
  await new Promise(r => setTimeout(r, 100));
}
await send('Runtime.evaluate', { expression: 'window.__HEADLESS_RENDER__ = true;' });

async function captureFrame(t) {
  const r = await send('Runtime.evaluate', {
    expression: `(() => { window.renderAt(${t.toFixed(4)}); return document.getElementById('stage').toDataURL('image/png'); })()`,
    returnByValue: true
  });
  if (r.exceptionDetails) throw new Error(`Render error at t=${t}: ${JSON.stringify(r.exceptionDetails)}`);
  return Buffer.from(r.result.value.replace(/^data:image\/png;base64,/, ''), 'base64');
}

try {
  if (MODE === 'contact') {
    const customTimes = getArg('times');
    const count = Number(getArg('count', '24'));
    const times = customTimes
      ? customTimes.split(',').map(Number)
      : Array.from({ length: count }, (_, i) => ((i + 0.5) / count) * DURATION);

    for (let i = 0; i < times.length; i++) {
      const buf = await captureFrame(times[i]);
      fs.writeFileSync(path.join(QA_DIR, `qa_${String(i).padStart(2, '0')}.png`), buf);
    }
    console.log(`Captured ${times.length} QA keyframes in ${QA_DIR}`);
  } else {
    const TOTAL = Math.round(DURATION * FPS);
    const ffArgs = [
      '-y', '-v', 'error',
      '-f', 'image2pipe', '-vcodec', 'png', '-r', String(FPS), '-i', '-'
    ];
    if (AUDIO_PATH) ffArgs.push('-i', AUDIO_PATH);
    ffArgs.push(
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'fast'
    );
    if (AUDIO_PATH) ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
    ffArgs.push(OUT_MP4);

    const ff = spawn('ffmpeg', ffArgs);
    let ffErr = '';
    ff.stderr.on('data', d => (ffErr += d.toString()));

    const t0 = Date.now();
    for (let f = 0; f < TOTAL; f++) {
      const t = f / FPS;
      const buf = await captureFrame(t);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (f % (FPS * 10) === 0 || f === TOTAL - 1) {
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`Rendered ${f + 1}/${TOTAL} (${t.toFixed(1)}s / ${DURATION}s) [${sec}s elapsed]`);
      }
    }
    ff.stdin.end();
    const code = await new Promise(r => ff.on('close', r));
    if (code !== 0) throw new Error(`ffmpeg failed (${code}): ${ffErr}`);
    console.log(`SUCCESS! Exported: ${OUT_MP4}`);
  }
} finally {
  ws.close();
  chrome.kill('SIGKILL');
  server.close();
  await new Promise(r => setTimeout(r, 200));
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}

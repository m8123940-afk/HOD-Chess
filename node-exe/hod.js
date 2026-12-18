// ХОД для Windows: единый HOD.exe. Сайт вшит внутрь, открывается в отдельном окне
// (Edge/Chrome в режиме «приложение», без адресной строки), чёрного окна нет.
// Когда окно ХОД закрыто, программа сама завершается.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { spawn, exec } = require('child_process');
const ROOT = path.join(__dirname, 'site');
const BASE_PORT = 47123;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const LOG = path.join(os.tmpdir(), 'HOD-log.txt');
const log = (m) => { try { fs.appendFileSync(LOG, new Date().toISOString() + ' ' + m + '\n'); } catch {} };
const say = (t) => { // сообщение пользователю без консоли
  log(t);
  const s = String(t).replace(/'/g, "''").replace(/\r?\n/g, '`n');
  exec(`powershell -NoProfile -WindowStyle Hidden -Command "Add-Type -AssemblyName PresentationFramework; [void][System.Windows.MessageBox]::Show('${s}','ХОД')"`, { windowsHide: true }, () => process.exit(1));
};
process.on('uncaughtException', (e) => say('Ошибка: ' + (e && e.message) + '\nПодробности: ' + LOG));

let lastBeat = 0, beatSeen = false, port = BASE_PORT;
const HB = '<script>setInterval(function(){fetch("/__hb",{cache:"no-store"}).catch(function(){})},3000);fetch("/__hb").catch(function(){})</script>';

const server = http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (p === '/__hb') { lastBeat = Date.now(); beatSeen = true; res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); return res.end('HOD'); }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Не найдено: ' + p); }
    const ext = path.extname(file).toLowerCase();
    if (path.basename(file) === 'index.html' && p === '/index.html') data = Buffer.from(String(data).replace('</body>', HB + '</body>'));
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

function findBrowser() {
  const e = process.env, c = [];
  for (const b of [e['ProgramFiles(x86)'], e.ProgramFiles, e.LOCALAPPDATA]) if (b) {
    c.push(path.join(b, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  }
  return c.find((f) => { try { return fs.existsSync(f); } catch { return false; } });
}
function openWindow(url) {
  const b = findBrowser();
  try {
    if (b) { spawn(b, ['--app=' + url, '--window-size=1180,860'], { detached: true, stdio: 'ignore', windowsHide: false }).unref(); return; }
  } catch (e) { log('browser: ' + e.message); }
  exec('start "" "' + url + '"', { windowsHide: true });
}

// Если ХОД уже запущен (повторный клик по значку) — просто открываем ещё одно окно.
function probe(pt, cb) {
  const r = http.get({ host: '127.0.0.1', port: pt, path: '/__hb', timeout: 800 }, (res) => { let d = ''; res.on('data', (x) => d += x); res.on('end', () => cb(d === 'HOD')); });
  r.on('error', () => cb(false)); r.on('timeout', () => { r.destroy(); cb(false); });
}
function start() {
  server.once('error', (e) => {
    if (e.code === 'EADDRINUSE' && port < BASE_PORT + 20) { port++; probe(port, (isHod) => isHod ? (openWindow('http://localhost:' + port + '/'), setTimeout(() => process.exit(0), 500)) : start()); }
    else say('Не удалось запустить ХОД: ' + e.message);
  });
  server.once('listening', () => {
    log('listening ' + port);
    openWindow('http://localhost:' + port + '/');
    lastBeat = Date.now();
    setInterval(() => { // окно закрыто — выходим (в свёрнутом окне браузер шлёт сигнал реже, поэтому запас большой)
      if (Date.now() - lastBeat > (beatSeen ? 180000 : 90000)) process.exit(0);
    }, 5000);
  });
  server.listen(port, '127.0.0.1');
}
if (!fs.existsSync(path.join(ROOT, 'index.html'))) say('Внутри программы не найден сайт. Скачайте HOD-Windows.zip заново.');
else probe(port, (isHod) => isHod ? (openWindow('http://localhost:' + port + '/'), setTimeout(() => process.exit(0), 500)) : start());

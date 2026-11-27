// 常驻引擎：一次起进程，之后每次调用只走 HTTP，省掉 node 启动的那 176 ms。
// 起法：node server.cjs [port]       默认 127.0.0.1:17799
// 接口（全 GET，回 JSON）：
//   /shot?q=80            截图 → {w,h,bytes,file}
//   /windows              窗口列表
//   /click?x=1&y=2&b=left 点击
//   /move?x=1&y=2
//   /key?k=ctrl+s&hold=0
//   /scroll?n=-3          负数往下滚
//   /focus?t=标题片段     切前台
//   /ping
const http = require('http');
const path = require('path');
const fs = require('fs');
const core = require('./core.cjs');

const PORT = Number(process.argv[2]) || 17799;
const TMP = path.join(__dirname, 'shots');
fs.mkdirSync(TMP, { recursive: true });

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const q = (k, d) => (u.searchParams.has(k) ? u.searchParams.get(k) : d);
  let out;
  const t0 = Date.now();
  try {
    switch (u.pathname) {
      case '/ping': out = { ok: true, pid: process.pid }; break;
      case '/shot': {
        const file = path.join(TMP, `shot-${Date.now()}.jpg`);
        out = core.shot(file, Number(q('q', 80)));
        break;
      }
      case '/windows': out = core.windows(); break;
      case '/click': out = core.click(Number(q('x', 0)), Number(q('y', 0)), q('b', 'left')); break;
      case '/move': core.moveTo(Number(q('x', 0)), Number(q('y', 0))); out = { x: Number(q('x', 0)), y: Number(q('y', 0)) }; break;
      case '/key': out = core.keyPress(q('k', ''), Number(q('hold', 0))); break;
      case '/scroll': out = core.scroll(Number(q('n', 0))); break;
      case '/focus': out = core.focusWindow(q('t', '')); break;
      default: res.writeHead(404, { 'content-type': 'application/json' }); res.end('{"error":"未知接口"}'); return;
    }
    out.ms = Date.now() - t0;
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(out));
  } catch (e) {
    res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: e.message, ms: Date.now() - t0 }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(JSON.stringify({ ok: true, listening: `http://127.0.0.1:${PORT}`, pid: process.pid }));
});

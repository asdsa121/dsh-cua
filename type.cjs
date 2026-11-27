const core = require('C:/Users/Administrator/.dsh/plugins/dsh-cua/core.cjs');
const text = process.argv[2] || 'hello world';
const gap = Number(process.argv[3] || 8);
const t0 = Date.now();
for (const ch of text) {
  core.keyPress(ch === ' ' ? 'space' : ch, 0);
  if (gap > 0) { const t = Date.now(); while (Date.now() - t < gap); }
}
const ms = Date.now() - t0;
console.log(JSON.stringify({ chars: text.length, ms, cps: +(text.length / (ms / 1000)).toFixed(1) }));
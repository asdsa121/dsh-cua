import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir, tmpdir } from 'node:os';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
const core = require('./core.cjs');
const HERE = dirname(fileURLToPath(import.meta.url));

// 每个工具动手时顶部横条上说的一句话。说人话，不报坐标。
const HUD_LABELS = {
  cua_shot: '正在截图看屏幕',
  cua_windows: '正在看窗口列表',
  cua_focus: '正在切窗口',
  cua_click: '正在点击鼠标',
  cua_move: '正在移动指针',
  cua_drag: '正在拖动',
  cua_key: '正在按键',
  cua_scroll: '正在滚动',
  cua_type: '正在输入文字',
  cua_paste: '正在粘贴文字',
  cua_zoom: '正在放大看细节',
};

export const name = 'dsh-cua';
export const inject = ['tools'];

/**
 * 把 Win32 直调的那双手接成 DSH 工具：截图、点击、按键、切前台、列窗口、滚轮。
 * 全部同步执行（一次几十到两百毫秒），不经过子进程。
 */
export function apply(ctx, config = {}) {
  const shotDir = (config && config.shotDir) || process.env.DSH_CUA_SHOTS || join(tmpdir(), 'dsh-cua');
  mkdirSync(shotDir, { recursive: true });
  const cite = (obj) => obj;

  // ── 悬浮条：动手时说一句「正在……」，5 秒没动作自己淡出 ──────────────
  const hudOn = !(config && config.hud === false);
  const hudPort = Number(config && config.hudPort) || 17802;
  const hudAlpha = Math.max(0, Math.min(255, Number(config && config.hudAlpha != null ? config.hudAlpha : 200)));
  let hudChild = null;

  function startHud() {
    if (!hudOn) return;
    if (hudChild && !hudChild.killed) return;
    try {
      hudChild = spawn(process.execPath, [join(HERE, 'hud.cjs')], {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_CUA_HUD_PORT: String(hudPort), DSH_CUA_HUD_ALPHA: String(hudAlpha) },
        stdio: 'ignore',
        windowsHide: true,
      });
      hudChild.on('exit', () => { hudChild = null; });
      hudChild.on('error', () => { hudChild = null; });
    } catch { hudChild = null; }
  }

  function hudSay(text) {
    if (!hudOn) return;
    startHud();
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 400);
      if (typeof t.unref === 'function') t.unref();
      fetch(`http://127.0.0.1:${hudPort}/say`, {
        method: 'POST',
        body: JSON.stringify({ text }),
        signal: ac.signal,
      }).catch(() => {}).finally(() => clearTimeout(t));
    } catch { /* 悬浮条坏了不影响动手 */ }
  }

  // 只要顶部横条，不框窗口。

  if (hudOn) startHud();

  const tool = (def) => {
    const orig = def.execute;
    const wrapped = hudOn
      ? async (args, ctx2) => {
        hudSay(HUD_LABELS[def.name] || '正在操作');
        return orig(args, ctx2);
      }
      : orig;
    return ctx.tools.register({
      ...def,
      execute: wrapped,
      output: { schema: { type: 'object' }, render: (_args, res) => [{ type: 'text', text: JSON.stringify(res) }] },
    });
  };

  tool({
    name: 'cua_shot',
    description: '截当前整块屏幕（1920×1080）。回执给宽高、字节数和文件路径；要看画面就按路径去读那张图。',
    parameters: {
      quality: { type: 'number', description: 'jpeg 质量 1-100，默认 80' },
    },
    execute: async (args) => {
      const q = Math.max(1, Math.min(100, Number(args?.quality) || 80));
      const file = join(shotDir, `cua-${Date.now()}.jpg`);
      return cite(core.shot(file, q));
    },
  });

  tool({
    name: 'cua_windows',
    description: '列出当前可见的顶层窗口：句柄、标题、类名、是否最小化、真实边框（含阴影外的外框）。',
    parameters: {},
    execute: async () => ({ windows: core.windows() }),
  });

  tool({
    name: 'cua_focus',
    description: '把某个窗口切到前台。给标题片段或句柄。切不动时先看 cua_windows 里的标题。',
    parameters: {
      target: { type: 'string', description: '窗口标题片段，或十进制句柄' },
    },
    execute: async (args) => cite(core.focusWindow(String(args?.target || ''))),
  });

  tool({
    name: 'cua_click',
    description: '把指针移到 (x,y) 并点一下。坐标按 cua_shot 那张图的像素算（DPI 已按每显示器感知处理）。',
    parameters: {
      x: { type: 'number', description: '屏幕 x' },
      y: { type: 'number', description: '屏幕 y' },
      button: { type: 'string', description: 'left / right / middle，默认 left' },
      window: { type: 'string', description: '可选：先把这个窗口切前台再点' },
    },
    execute: async (args) => {
      if (args?.window) core.focusWindow(String(args.window));
      return cite(core.click(Number(args?.x) || 0, Number(args?.y) || 0, String(args?.button || 'left')));
    },
  });

  tool({
    name: 'cua_move',
    description: '只移动指针到 (x,y)，不点。',
    parameters: {
      x: { type: 'number', description: '屏幕 x' },
      y: { type: 'number', description: '屏幕 y' },
    },
    execute: async (args) => {
      core.moveTo(Number(args?.x) || 0, Number(args?.y) || 0);
      return cite({ x: Number(args?.x) || 0, y: Number(args?.y) || 0 });
    },
  });

  tool({
    name: 'cua_drag',
    description: '按住拖：从 (x,y) 拖到 (x2,y2)，中间分步移动。用来拖窗口、拖文件、拖滑块。',
    parameters: {
      x: { type: 'number', description: '起点 x' },
      y: { type: 'number', description: '起点 y' },
      x2: { type: 'number', description: '终点 x' },
      y2: { type: 'number', description: '终点 y' },
      steps: { type: 'number', description: '中间分几步，默认 24' },
      window: { type: 'string', description: '可选：先把这个窗口切前台' },
    },
    execute: async (args) => {
      if (args?.window) core.focusWindow(String(args.window));
      return cite(core.drag(Number(args?.x) || 0, Number(args?.y) || 0, Number(args?.x2) || 0, Number(args?.y2) || 0, { steps: Number(args?.steps) || 24 }));
    },
  });

  tool({
    name: 'cua_key',
    description: '按一个键或组合键。用扫描码发事件，字母/数字/方向键/功能键都认；组合用 + 连，如 ctrl+s。',
    parameters: {
      combo: { type: 'string', description: '如 enter、esc、tab、f5、ctrl+shift+t、w' },
      holdMs: { type: 'number', description: '按住多少毫秒再松，默认 0（游戏里走路要按住时用）' },
      window: { type: 'string', description: '可选：先把这个窗口切前台再按' },
    },
    execute: async (args) => {
      if (args?.window) core.focusWindow(String(args.window));
      return cite(core.keyPress(String(args?.combo || ''), Number(args?.holdMs) || 0));
    },
  });

  tool({
    name: 'cua_scroll',
    description: '滚轮。正数往上，负数往下，一格算 1。',
    parameters: {
      amount: { type: 'number', description: '格数，比如 -3 往下三格' },
    },
    execute: async (args) => cite(core.scroll(Number(args?.amount) || 0)),
  });

  tool({
    name: 'cua_type',
    description: '打一段文字（中文、大小写、空格都对）。走剪贴板粘贴，所以慢一点点但不会丢字；只打 ASCII 短串时用 cua_key 更快。',
    parameters: {
      text: { type: 'string', description: '要打的文字，可以含中文和换行' },
      window: { type: 'string', description: '可选：先把这个窗口切前台再打' },
    },
    execute: async (args) => {
      if (args?.window) core.focusWindow(String(args.window));
      return cite(core.pasteText(String(args?.text ?? '')));
    },
  });

  tool({
    name: 'cua_paste',
    description: 'cua_type 的别名，语义明确：把这段文字粘进当前焦点处。',
    parameters: {
      text: { type: 'string', description: '要粘的文字' },
      window: { type: 'string', description: '可选：先把这个窗口切前台' },
    },
    execute: async (args) => {
      if (args?.window) core.focusWindow(String(args.window));
      return cite(core.pasteText(String(args?.text ?? '')));
    },
  });

  tool({
    name: 'cua_zoom',
    description: '把屏幕上一小块放大（2-8 倍，默认 4），每 10 个原始像素画一条网格，方便数格子定位。回执给 rect 和换算：屏幕坐标 = rect.x + 图内x/倍数。',
    parameters: {
      x: { type: 'number', description: '区域左上 x' },
      y: { type: 'number', description: '区域左上 y' },
      w: { type: 'number', description: '区域宽' },
      h: { type: 'number', description: '区域高' },
      scale: { type: 'number', description: '放大倍数 2-8，默认 4' },
    },
    execute: async (args) => {
      const file = join(shotDir, `cua-zoom-${Date.now()}.jpg`);
      return cite(core.zoom(Number(args?.x) || 0, Number(args?.y) || 0, Number(args?.w) || 100, Number(args?.h) || 100, Number(args?.scale) || 4, file, 90));
    },
  });
}

// CLI 外壳
// node engine.cjs <命令> [参数...]
//   shot [路径] [质量]        截图（带红十字）
//   windows                   可见窗口
//   winall                    全部窗口（含最小化）
//   click x y [left|right]    点击
//   move x y                  移动指针
//   key 组合键 [按住毫秒]      如 enter / ctrl+shift+t / ?
//   scroll 格数               正数向上
//   focus 标题片段|hwnd        抢前台
//   drag x1 y1 x2 y2          按住拖
//   type 文本                 打字（内部走剪贴板，中文/大小写/输入法都稳）
//   paste 文本                同上，显式版
//   size                      屏幕尺寸
//   rect hwnd                 窗口真实边框
//   find 标题片段              找窗口
//   max hwnd                  最大化
//   zoom x y w h [倍数] [出图路径]  放大一块（每 10 原始像素一条网格）
const core = require('./core.cjs');
const argv = process.argv.slice(2);
const cmd = argv[0];
try {
  let out;
  if (cmd === 'shot') out = core.shot(argv[1], Number(argv[2]) || 80);
  else if (cmd === 'windows') out = core.windows();
  else if (cmd === 'winall') out = core.windowsAll();
  else if (cmd === 'click') out = core.click(Number(argv[1]), Number(argv[2]), argv[3] || 'left');
  else if (cmd === 'move') { core.moveTo(Number(argv[1]), Number(argv[2])); out = { x: Number(argv[1]), y: Number(argv[2]) }; }
  else if (cmd === 'key') out = core.keyPress(argv[1], Number(argv[2]) || 0);
  else if (cmd === 'scroll') out = core.scroll(Number(argv[1]));
  else if (cmd === 'focus') out = core.focusWindow(argv[1]);
  else if (cmd === 'drag') out = core.drag(Number(argv[1]), Number(argv[2]), Number(argv[3]), Number(argv[4]), {});
  else if (cmd === 'type' || cmd === 'paste') out = core.pasteText(argv.slice(1).join(' '));
  else if (cmd === 'size') out = core.screenSize();
  else if (cmd === 'cursor') out = core.cursorPos();
  else if (cmd === 'rect') out = core.windowRect(Number(argv[1]));
  else if (cmd === 'find') out = core.findWindow(argv[1]);
  else if (cmd === 'max') out = core.maximizeWindow(Number(argv[1]));
  else if (cmd === 'zoom') {
    out = core.zoom(Number(argv[1]), Number(argv[2]), Number(argv[3]), Number(argv[4]),
                    Number(argv[5]) || 4, argv[6], 85);
  }
  else {
    console.error('用法见文件头注释；常用: shot|windows|click|move|key|scroll|focus|drag|type|paste|size|rect|find|max|zoom');
    process.exit(2);
  }
  console.log(JSON.stringify(out));
} catch (e) {
  console.log(JSON.stringify({ error: e.message }));
  process.exit(1);
}

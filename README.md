# 🖐️ dsh-cua

让 DSH 里的大肥鱼**直接操作你的 Windows 桌面**——截屏、点鼠标、拖窗口、敲键盘，全部走 Win32 原生 API，不依赖 Playwright、不装浏览器驱动。

> 名字里的 CUA 是 Computer Use Agent 的意思。

## ✨ 它能干什么

一句「帮我打开记事本打个字」「把这个窗口拖到右上角」「看看屏幕上第一个字是什么」，它就能真的做到——**你能用鼠标做的事，它基本都能做**。

## 📥 安装

```bash
# 1. 拿到插件目录（解压或 git clone），放到
#    %USERPROFILE%\.dsh\plugins\dsh-cua

# 2. 装依赖（只有两个）
cd %USERPROFILE%\.dsh\plugins\dsh-cua
npm install

# 3. 让 DSH 认它
#    注意：npm 上没有这个包，别直接写 add dsh-cua
#    a) 界面：设置 → 插件 → 添加插件，选这个目录
#    b) 命令行给目录（个别版本要 file: 前缀，两种都试一下）
dsh plugin --profile desktop add "%USERPROFILE%\.dsh\plugins\dsh-cua"

# 4. 重启 DSH
```

重启后设置页插件列表里能看到 **dsh-cua**，工具表里多出 11 个 `cua_*` 工具。

### 📦 依赖说明

只有两个，其中一个是原生模块：

| 包 | 用途 | 注意 |
|---|---|---|
| `koffi` 2.16.4 | 调 Win32 API 的 FFI | **原生模块**，安装时要有预编译包或编译环境 |
| `jpeg-js` 0.4.4 | 截图编码 | 纯 JS，无坑 |

**`koffi` 装不上怎么办**：它从 `registry.npmjs.org` 拉预编译二进制。国内网络下常见超时，可以：

1. 换镜像：`npm install --registry=https://registry.npmmirror.com`
2. 或者从另一台装好的机器把 `node_modules\koffi` 整个目录拷过来（注意 pnpm 的软链要用 `tar -c --dereference` 打包才能带走实体）

## 🧰 11 个工具

| 工具 | 干什么 | 关键参数 |
|---|---|---|
| `cua_shot` | 截整屏（1920×1080），回执给宽高、字节数、文件路径；图上在光标位置画红十字 | `quality` 1–100，默认 80 |
| `cua_windows` | 列所有顶层窗口：句柄、标题、类名、是否最小化、真实边框 | 无 |
| `cua_click` | 移到坐标并点击 | `x` `y` `button`（left/right/middle）`window` |
| `cua_move` | 只移动不点 | `x` `y` |
| `cua_drag` | 按住拖（拖窗口、拖文件、拖滑块） | `x` `y` `x2` `y2` `steps`（默认 24）`window` |
| `cua_key` | 按一个键或组合键，用扫描码发事件 | `combo`（`enter`/`ctrl+s`/`alt+F4`/`win+d`）`holdMs` `window` |
| `cua_scroll` | 滚轮 | `amount`（正数上、负数下） |
| `cua_focus` | 把窗口切前台 | `target`（标题片段或句柄） |
| `cua_type` | 打一段文字（中文、大小写、空格、换行都对） | `text` `window` |
| `cua_paste` | `cua_type` 的别名，语义更明确 | `text` `window` |
| `cua_zoom` | 把屏幕一小块放大 2–8 倍，每 10 像素画网格，方便数格子定位 | `x` `y` `w` `h` `scale` |

### 📐 坐标怎么算

**所有坐标都按 `cua_shot` 那张图的像素算**（1920×1080）。DPI 已按每显示器感知处理，125% / 150% 缩放下不用自己换算。

`cua_zoom` 回执里有换算提示：

```
屏幕坐标 = rect.x + 图中x/倍数
```

## 💻 命令行（不开 DSH 也能用）

`engine.cjs` 是独立 CLI，每次都是新进程，改完代码立即生效，适合调试：

```bash
node engine.cjs shot out.jpg 80
node engine.cjs windows
node engine.cjs click 640 400
node engine.cjs drag 800 400 1000 400
node engine.cjs key "ctrl+s"
node engine.cjs key space 500        # 按住 500ms
node engine.cjs type "你好 abc"
node engine.cjs paste "多行文本"
node engine.cjs scroll -3
node engine.cjs focus "记事本"
node engine.cjs zoom 100 100 300 200 4 out.jpg
```

## 💬 悬浮条

插件自带一条屏幕顶部的横条，在它动手的时候显示「正在截图看屏幕」「正在点击鼠标」这类状态，**装完默认是开的**。不想看就改 `cordis.patch.yml` 关掉：

```yaml
config:
  hud: false
  hudPort: 17802   # 本机回环端口，被占用就换一个
  hudAlpha: 200    # 0 全透明，255 不透明
```

改完重启 DSH。它只是个提示，关着不影响任何工具。

## ⚠️ 已知限制

- **只支持 Windows**。底层是 `user32` / `gdi32`，没有跨平台实现。
- **只截主屏**。多显示器下坐标基准可能不对，没测过。
- **UAC 提权窗口、登录界面、独占全屏游戏**操作不到——这是 Windows 的会话隔离，所有同类工具都一样。
- **`cua_type` / `cua_paste` 走剪贴板**，所以：①会覆盖你当前的剪贴板内容 ②如果目标程序不允许粘贴就不行。
- **`cua_key` 的 `type` 类输入别用**（会被输入法拦截），要打文字一律用 `cua_type`。
- **游戏内拖拽**别用 `cua_drag`（分步移动），用 `cua_move` 配合 `holdMs` 或直接发扫描码。
- **浏览器网页里点不动**（Chrome / Edge / Electron 页面都算）：注进去的鼠标事件页面不认，点完再打字也进不了输入框，键会跑进地址栏。要操作网页别用坐标点击，走 CDP（`--remote-debugging-port`）直接对 DOM 操作。另外 Chrome 136 起，远程调试端口必须配一个**非默认**的 `--user-data-dir` 才生效，不然端口静默不开。

## 🔧 排错

### 🚫 插件装了但「启用失败」

先看 DSH 控制台的报错。两个历史上踩过的坑：

**1. `Unexpected token '', "{"name"... is not valid JSON`**

`package.json` 带了 UTF-8 BOM。用 PowerShell 5.1 的 `Set-Content -Encoding UTF8` 保存会自动加 BOM，DSH 的 `JSON.parse` 直接崩。

修：用 VSCode 或记事本「另存为 UTF-8（无 BOM）」，或者 `[IO.File]::WriteAllText($p, $s, (New-Object System.Text.UTF8Encoding($false)))`。

**2. `ReferenceError: tmpdir is not defined`**

`index.js` 里 import 漏了。检查第一行附近：

```js
import { homedir, tmpdir } from 'node:os';
```

### 🧩 工具调不动

1. `cua_windows` 先看目标窗口在不在、是不是最小化
2. 最小化的窗口要先 `cua_focus` 再操作
3. 窗口被别的窗口盖住时，点击会打到上层——先 `cua_focus`

### 🖱️ 点了没反应 / 位置偏

- 用 `cua_move` 到目标点，再 `cua_shot`，看红十字是不是落在你要的位置
- 偏了就用 `cua_zoom` 放大量坐标，别用眼睛估
- 点完键盘输入还在往地址栏跑，说明页面根本没拿到焦点，不是坐标偏——换 CDP，别再调坐标

## 🛡️ 安全说明

**这个插件能完全控制你的鼠标和键盘。** 装上它等于把桌面交给模型，请自行判断：

- 不要在装了敏感程序的机器上随手授权
- 模型看不到的窗口它也能点（只要坐标对）
- 建议先在虚拟机或测试账户里试

## 📄 协议

MIT

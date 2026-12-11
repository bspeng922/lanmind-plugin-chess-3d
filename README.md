# 弈境 · 3D 国际象棋

弈境是 LanMind 的 3D 国际象棋插件。可以和局域网里的棋友对战，也可以在浏览器里独立试玩。

![局域网对战棋盘和氛围特效设置](docs/chess-lan-preview.png)

## 玩法

- 选择五级电脑对手，或邀请同一局域网的棋友。
- 在「复盘与分析」查看着法和胜率，保存棋谱或复盘经典棋局。
- 切换五套棋盘主题，调整视角、画质和音效。

## 安装到 LanMind

需要 **LanMind 0.2.5 或更新版本**。从 [GitHub Releases](https://github.com/bspeng922/lanmind-plugin-chess-3d/releases) 下载 `chess-3d-<版本>-unsigned.zip`，也可以从 Windows 部署包的 `plugins/` 目录取出安装包。[生成插件安装包](#生成插件安装包)

1. 在 LanMind 中打开 **系统设置 → 功能与插件 → 导入插件包**。
2. 选择 `chess-3d-<版本>-unsigned.zip`，阅读未签名提示并确认。
3. 启用插件，从左侧导航栏打开弈境。

## 局域网对战

双方在同一局域网运行已解锁的 LanMind，并安装、启用弈境。打开「局域网对战」，从在线棋友列表发出邀请。对方即使关着棋窗，也可在 LanMind 的桌面通知中接受或拒绝。接受后自动打开棋盘，发起方执白。可在同一工作区私聊时，对方也会收到一条邀请消息，点击「接受对战」即可开局。邀请两分钟内有效。

关掉棋盘窗口后可重新打开继续对局。对方短暂断网时，棋盘会提示连接状态并同步恢复后的着法。已结束的对局可以在「棋谱」中打开。

## 氛围特效

棋盘底部的「氛围特效」提供经典暗影、星云幻境、极光苍穹、鎏金晚霞和霓虹星海。可调节背景亮度和星光粒子的密度、速度、颜色。动态漂移和星光粒子默认关闭，可分别开启。

支持上传 PNG、JPEG 和 WebP 作为背景，文件最大 700 KB，宽高均不超过 4096 像素。

## 本地试玩与验证

需要 Node.js 20.19 或更高的 20.x 版本，或 Node.js 22.12 及以上。浏览器需要支持 WebGL 2。

```sh
npm ci
npm run dev
```

打开开发服务器在终端显示的本地地址。浏览器试玩使用当前站点的 `localStorage`。在 LanMind 中，棋谱和氛围设置通过 `window.LanMind.storage` 按插件、工作区和用户隔离保存。

```sh
npm test
npm run lint
npm run build
```

构建结果位于 `dist/`。

## 生成插件安装包

```sh
npm run package:unsigned
```

产物为 `release/chess-3d-<版本>-unsigned.zip`，包含可运行的静态文件和带资源 SHA-256 哈希的 `manifest.json`。

## 目录

```text
chess-3d/
├── docs/           # 游戏截图
├── public/         # 插件图标
├── scripts/        # 安装包生成脚本
├── src/
│   ├── chess/      # 对局、AI 和棋谱
│   ├── components/ # 对局界面、控制栏和复盘
│   └── scene/      # 3D 棋盘、动态背景和粒子
└── manifest.json   # 插件清单和局域网邀请文案
```

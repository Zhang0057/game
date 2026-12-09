# 致我们的 8 月 4 日

小涛与小杨的 2D 恋爱像素物语。使用 Vite + TypeScript + Canvas 2D + Web Audio，无重型游戏引擎、无外链图片或 MP3。

## 已完成内容

- 四场景、五章节：校园青春 → 同频心跳 → 0804 站台重逢 → 海滨旅行 → 8 月 4 日星空告白。
- 三个小游戏：耳机节拍、旅行抓拍、许愿流星；失误也能继续剧情。
- True / Sweet / Hidden 三种结局，以及 750×1050 PNG 纪念拍立得导出。
- 双服装行走图、六种表情、自然眨眼、真人照片像素滤镜、四首合成 BGM 与音效。
- 键盘、鼠标 A* 寻路、触控方向键、Pointer Capture 防卡键、小杨路径历史跟随。
- 本地存档、章节选择、存档码复制/导入、回忆相册、手绘/照片头像切换。
- 本地中文像素字体、PWA 离线缓存、苹果三端安装图标、GitHub Pages 自动部署。

## 本地运行

要求 Node.js 22 或兼容的 LTS 版本。

```bash
npm install
npm run dev
```

终端显示的本地地址通常是 `http://localhost:5173`。

### Mac + iPhone / iPad 同一 Wi-Fi 试玩

```bash
npm run dev:mobile
```

终端会打印：

- Mac 地址：`http://localhost:5173`。
- 局域网地址：`http://192.168.x.x:5173`。
- 可供 iPhone / iPad 系统相机扫描的终端二维码。

设备必须连接同一 Wi-Fi，并允许系统防火墙接收入站连接。不要开启会隔离设备的“访客网络”。

### 当前工作目录的隔离 Node 环境

如果系统没有全局 Node.js，本项目已在 `.tools/node` 准备隔离环境。先执行：

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
```

再运行上述 npm 命令。`.tools/` 已加入 `.gitignore`，不会上传。

## 操作方式

| 操作 | Mac / 外接键盘 | iPhone / iPad |
| --- | --- | --- |
| 移动 | WASD / 方向键 / 点击地图 | 十字键 / 点击地图 |
| 互动、确认、补全对话 | Space / Enter / Z | A / 点击继续 |
| 菜单与存档码 | Esc / X | B / 顶部设置 |
| 回忆相册 | P / 顶部相册按钮 | 顶部相册按钮 |
| 静音 | M / 顶部音符 | 顶部音符 |

### 不卡关路线与彩蛋

1. 校园可先买汽水、连续摸橘猫三次，再去林荫道找小杨。
2. 完成耳机节拍后进入双城过场和 0804 站台；重逢后小杨会自动跟随。
3. 海滨完成咖啡、贝壳、明信片，再去木栈桥拍照。
4. 星空露台接满五颗流星后进入结局。
5. 好感度达到 80 可进入 True End；低评价路线进入 Sweet End；好感度满值并收集汽水、橘猫和三份旅行记忆可进入 Hidden End。

## 修改两人的专属回忆

- `src/config/coupleConfig.ts`：姓名、纪念日、人物色板、头像模式。
- `src/story/storyData.ts`：全部台词、选项、章节跳转、三封结局告白信。
- `src/scenes/definitions.ts`：地图尺寸、出生点、碰撞区域和交互位置。
- `scripts/generate_art.py`：程序化人物、行走图、立绘和照片滤镜。

修改剧情或地图后，务必运行：

```bash
npm run validate
npm run build
```

人物资产改动后运行：

```bash
python3 scripts/generate_art.py
python3 scripts/generate_pwa_icons.py
```

## 自动验证

```bash
npm run validate
npm run build
npx playwright install chromium
npm run smoke
npm run qa
npm run qa:subpath
```

`validate` 检查地图边界、出生点、NPC、交互点、可达性、剧情断链、死循环和结局。`smoke` 使用生产构建，在以下视口实际通关并导出纪念卡：

- iPhone：390×844，deviceScaleFactor 3，触控。
- iPad：1024×768，deviceScaleFactor 2，触控。
- Mac：1280×800，deviceScaleFactor 2，键鼠。

测试还覆盖 Hidden / True / Sweet 三种结局、控制台零错误和首次加载后的离线启动。截图保存在被 Git 忽略的 `preview/smoke/`。

`npm run qa` 使用真实地图点击、按钮、键盘与触摸完成全流程，不直接跳过关卡，并检查跟随碰撞、小游戏成功/失败、刷新续档、恶意存档输入、隐私模式和后台音频。截图保存在 `preview/qa_screenshots/`。`npm run qa:subpath` 额外模拟 GitHub Pages 的 `/our-0804-story/` 子路径并验证断网重开。

## 免费 HTTPS 部署

### 方案 A：GitHub Pages（公开仓库）

1. 新建名为 `our-0804-story` 的 Public 仓库并推送 `main` 分支。
2. 在仓库 **Settings → Pages → Build and deployment** 中，Source 选择 **GitHub Actions**。
3. `.github/workflows/deploy.yml` 会自动校验、构建并发布 `dist`。
4. 部署完成后访问 `https://你的用户名.github.io/our-0804-story/`。

Vite 已设置 `base: './'`，字体、脚本、图标和离线资源均使用相对路径，支持仓库子路径。

### 方案 B：Private 仓库 + Vercel / Cloudflare Pages

1. 将代码推送到 Private GitHub 仓库。
2. 在 Vercel 或 Cloudflare Pages 导入仓库。
3. Framework 选择 Vite，Build Command 为 `npm run build`，Output Directory 为 `dist`。
4. 部署后使用平台提供的免费 HTTPS 域名。

私有仓库能隐藏源码，但任何获得游戏链接的人都能访问已发布的网页，请把链接只发给信任的人。

## 发给异地的对方：iPhone 离线游玩步骤

`localhost` 和 `192.168.x.x` 只能用于本地或同一 Wi-Fi 调试，不能发给异地使用。请先按上文部署 HTTPS，再把部署后的链接发给对方。

1. 对方在 iPhone 上用 Safari 打开 HTTPS 链接，首次保持联网。
2. 等待标题页出现 **“离线资源已就绪，可添加到主屏幕后随时游玩”**。不要刚看到标题就立即断网。
3. 通过 Safari 分享菜单“添加到主屏幕”。之后从桌面图标打开，即使没有 Wi-Fi、蜂窝网络或处于飞行模式，也能进入完整游戏。
4. 后续更新剧情时，先联网打开一次并确认更新提示，再恢复离线使用。

## 苹果三端安装为独立 App

务必使用系统 Safari 打开 HTTPS 链接。

- **iPhone**：分享 → 添加到主屏幕 → 添加。之后从桌面图标全屏打开。
- **iPad**：分享 → 添加到主屏幕 → 添加。支持横竖屏、触控与外接键盘。
- **Mac**：Safari 菜单栏 → 文件 → 添加到程序坞 → 添加。之后可从 Dock 或启动台打开独立窗口。

首次联网打开并等待资源加载后，即可离线游玩。iPhone 若没有声音，请检查侧边静音键。

## 内容更新与缓存

`public/sw.js` 使用版本化缓存。每次发布内容更新时，将 `CACHE_NAME` 的版本号递增，例如：

```js
const CACHE_NAME = 'love-pixel-0804-v4';
```

Service Worker 会预缓存构建后的 JS/CSS，清理旧缓存；检测到新版本时页面显示更新提示，点击后获取最新版。

## 隐私

- 根目录的 `.jpg/.jpeg/.png/.webp/.heic`、`assets/source_photos/` 与 `preview/` 均已写入 `.gitignore`，不要手动强制添加。
- 桌面原图不会被修改，也不会进入 `dist`。
- 运行时照片素材仅为 64×64、40 色抖动像素图；设置中可始终使用手绘立绘。
- 存档码只包含剧情进度和设置，不包含真人原图。

中文像素字体来自 TakWolf/fusion-pixel-font，许可证见 `public/fonts/OFL.txt`。

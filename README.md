# 致我们的 8 月 4 日

小涛与小杨的 2D 恋爱像素物语。使用 Vite + TypeScript + Canvas 2D + Web Audio，无重型游戏引擎、无外链图片或 MP3。

## 完整版内容

- 七场景七篇章、111 个剧情节点：高中毕业 → 北京 → 天津 → 青岛 → 西安 → 毕业后奋斗与 0804 重逢 → 8 月 4 日星空。
- 七个剧情分支、三个小游戏、六颗许愿流星，以及 True / Sweet / Hidden 三种结局。
- 七张城市拍立得特写与大图相册；750×1050 手绘像素版、真人像素照版纪念卡均可导出 PNG。
- 双服装行走图与动作图、双服装六表情立绘、Canvas 眨眼与口型动画、真人照片像素滤镜。
- 七套本地地图与瓦片、七首带分解和弦和低音的 Web Audio 配乐、人物差异化语音音高与城市音效。
- 键盘、鼠标 A* 寻路、点击涟漪、触控方向键、Pointer Capture 防卡键、小杨路径队列跟随与点击贴贴。
- iPhone 近景跟随镜头、iPad 触控/键盘双支持、Mac 整数缩放和纯净键鼠界面。
- v2 本地存档与存档码、旧版 v1 存档迁移、七章快捷选择、隐私模式容错。
- 本地中文像素字体、PWA 离线缓存、苹果三端安装图标、GitHub Pages 自动部署。

## 本地运行

要求 Node.js 22 或兼容的 LTS 版本。

```bash
npm install
npm run dev
```

当前工作目录已有隔离 Node 环境时，先执行：

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
```

### Mac + iPhone / iPad 同一 Wi-Fi 试玩

```bash
npm run dev:mobile
```

终端会打印 Mac 地址、局域网地址和二维码。设备必须连接同一 Wi-Fi，并允许系统防火墙接收入站连接。局域网地址只能用于同 Wi-Fi 调试，不能发给异地使用。

## 操作方式

| 操作 | Mac / 外接键盘 | iPhone / iPad |
| --- | --- | --- |
| 移动 | WASD / 方向键 / 点击地图 | 十字键 / 点击地图 |
| 互动、确认、补全对话 | Space / Enter / Z | A / 点击继续或对话空白处 |
| 与随行的小杨聊天 | 点击她的完整人物热区 / 靠近按 Space | 点击她 / 靠近按 A |
| 菜单与存档码 | Esc / X | B / 顶部设置 |
| 回忆相册 | P / 顶部相册按钮 | 顶部相册按钮 |
| 静音 | M / 顶部音符 | 顶部音符 |

对话第一次点击会立即显示整句，第二次点击进入下一句。出现选项后，直接选择回答即可。

### 不卡关路线与彩蛋

1. 校园可买汽水、连续摸橘猫三次、查看毕业黑板报，再去林荫道找小杨。
2. 北京开始小杨自动跟随；每座城市完成地标与美食互动后即可推进。
3. 青岛收齐咖啡、贝壳、08·04 明信片后，前往栈桥完成双人抓拍。
4. 毕业后观看双城奋斗与日历翻页，前往站台迎接 0804 次列车。
5. 星空露台接满六颗流星，完成最后的选择并进入结局。
6. 认真游玩可进入 True End；低评价路线进入 Sweet End；高好感、全部城市回忆、汽水与橘猫彩蛋可进入 Hidden End。

## 修改两人的专属回忆

- `src/config/coupleConfig.ts`：姓名、纪念日、人物色板、七张拍立得文案、城市随行闲聊、六颗流星字幕。
- `src/story/storyData.ts`：全部 111 个节点、七个分支、章节跳转和三封结局告白信。
- `src/scenes/definitions.ts`：七张地图的尺寸、出生点、碰撞区域和交互位置。
- `src/scenes/backgrounds.ts`：校园、四座城市、站台与星空的程序化美术。
- `scripts/generate_art.py`：人物行走、动作、双服装立绘、照片滤镜与瓦片图集。

修改后运行：

```bash
python3 scripts/generate_art.py
python3 scripts/generate_pwa_icons.py
npm run validate
npm run build
```

仅在人物或图集改动时需要运行两个 Python 生成脚本；它们不会修改桌面高清原图。

## 自动验证

```bash
npm run validate
npm run build
npx playwright install chromium
npm run smoke
npm run qa
npm run qa:subpath
```

- `validate` 检查七张地图边界与可达性、111 个剧情节点、七个分支、三种结局、资源清单、存档键、隐私与部署规则。
- `smoke` 在生产产物上覆盖七站、三种结局、七张相册、海报导出与断网启动。
- `qa` 使用真实地图点击、按钮、键盘和触摸完成全流程，不跳关；覆盖跟随碰撞与闲聊、小游戏成功/失败、双版本 PNG、七张大图、存档迁移、恶意输入、隐私模式和后台音频。
- `qa:subpath` 模拟 `/our-0804-story/` 子路径，显式检查字体响应 200 与真实生效、动作图、校园立绘、七套瓦片、图标、manifest、SW 和断网重开。

测试使用以下视口：

- iPhone：390×844，deviceScaleFactor 3，触控。
- iPad：1024×768，deviceScaleFactor 2，触控。
- Mac：1280×800，deviceScaleFactor 2，键鼠。

截图与导出的纪念卡保存在已被 Git 忽略的 `preview/` 中。

## HTTPS 部署

当前 GitHub 仓库为 Private：`https://github.com/Zhang0057/game.git`。代码推送到 `main` 后，`.github/workflows/deploy.yml` 自动校验、构建并发布到 GitHub Pages。

游戏地址：

```text
https://zhang0057.github.io/game/
```

仓库的 **Settings → Pages → Build and deployment → Source** 必须选择 **GitHub Actions**。Custom domain 留空，Enforce HTTPS 保持开启。

**Private 仓库只代表源码私有，GitHub Pages 网页仍能被拿到链接的人访问。** 请只把游戏链接发给信任的人，不要把高清原图放入 `public/` 或强制加入 Git。

Vite 使用 `base: './'`，字体、脚本、图标和离线资源均按部署基路径加载，支持仓库子路径。

## 发给异地的对方：iPhone 离线游玩

必须使用 HTTPS，HTTP 或局域网地址无法完成跨地区 PWA 安装与可靠离线运行。

1. 对方在 iPhone 上用 Safari 打开上面的 HTTPS 链接，首次保持联网。
2. 等待标题页出现 **“离线资源已就绪，可添加到主屏幕后随时游玩”**。不要刚看到标题就立即断网。
3. Safari 分享 → **添加到主屏幕** → 添加。之后从桌面图标打开，即使没有 Wi-Fi、蜂窝网络或处于飞行模式，也能进入完整游戏。
4. 后续剧情更新后，先联网打开一次并确认更新提示，再恢复离线使用。

## 苹果三端安装为独立 App

- **iPhone**：Safari 分享 → 添加到主屏幕 → 添加。
- **iPad**：Safari 分享 → 添加到主屏幕 → 添加；支持横竖屏、触控与外接键盘。
- **Mac**：Safari 菜单栏 → 文件 → 添加到程序坞 → 添加；之后从 Dock 或启动台打开独立窗口。

首次联网打开并等待资源加载后即可离线游玩。iPhone 若没有声音，请检查侧边静音键。

## 内容更新与缓存

`public/sw.js` 使用版本化缓存。每次发布内容更新时递增 `CACHE_NAME`，当前为 `love-pixel-0804-v4`。Service Worker 会预缓存构建后的 JS/CSS、字体、人物动作、双服装立绘、照片卡与七套瓦片，清理旧缓存并提示更新。

## 隐私

- 根目录的 `.jpg/.jpeg/.png/.webp/.heic`、`assets/source_photos/` 与 `preview/` 均已写入 `.gitignore`，不要手动强制添加。
- 桌面原图不会被修改，也不会进入 `dist`。
- 运行时照片素材仅为 64×64、40 色抖动像素图与低分辨率照片卡；设置中可始终使用手绘立绘。
- 存档码只包含剧情进度和设置，不包含真人原图；相册元数据由受信任配置生成，导入内容不会作为 HTML 执行。

中文像素字体来自 TakWolf/fusion-pixel-font，许可证见 `public/fonts/OFL.txt`。

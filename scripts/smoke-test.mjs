import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const port = 4173;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port)], { stdio: 'pipe' });
const output = fileURLToPath(new URL('../preview/smoke/', import.meta.url));
await mkdir(output, { recursive: true });
async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try { if ((await fetch(origin)).ok) return; } catch { /* 预览服务正在启动。 */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('生产预览服务器启动失败');
}
const devices = [
  { name: 'iphone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  { name: 'ipad', viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'mac', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: false, isMobile: false },
];
const sceneInteractions = {
  beijing: ['beijing_snack', 'beijing_tree', 'beijing_wall'],
  tianjin: ['tianjin_food', 'tianjin_music', 'tianjin_wheel'],
  qingdao: ['qingdao_cafe', 'qingdao_shell', 'qingdao_mail', 'photo'],
  xian: ['xian_food', 'xian_lantern', 'xian_wall'],
};
let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  async function run(device, options = {}) {
    const context = await browser.newContext({ ...device, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    const missing = [];
    const visited = new Set();
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => { if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`); });
    const state = () => page.evaluate(() => window.__0804.getState());
    const interact = (id) => page.evaluate((target) => window.__0804.interact(target), id);
    const shot = (name) => options.screenshots === false ? Promise.resolve() : page.screenshot({ path: `${output}${device.name}-${name}.png` });
    try {
      await page.goto(`${origin}/?smoke=1`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => Boolean(window.__0804));
      if (!await page.evaluate(() => document.fonts.check('12px FusionPixel'))) errors.push('中文像素字体未就绪');
      await shot('01-title');
      await page.locator('#start-button').click();
      await page.waitForFunction(() => window.__0804.getState().mode === 'explore');
      if (device.name === 'mac' && await page.locator('#touch-panel').isVisible()) errors.push('Mac 虚拟按键未隐藏');
      if (device.hasTouch && !await page.locator('#touch-panel').isVisible()) errors.push(`${device.name} 虚拟按键未显示`);
      visited.add('campus');
      await shot('02-campus');
      if (options.hidden) { await interact('vending'); await interact('cat'); await interact('cat'); await interact('cat'); }
      let dialogueShot = false;
      let finalState;
      for (let step = 0; step < 280; step += 1) {
        const current = await state();
        if (current.mode === 'ending') { finalState = current; break; }
        if (current.mode === 'dialogue') {
          if (!dialogueShot) {
            await page.evaluate(() => window.__0804.advance());
            if (device.hasTouch && await page.locator('#touch-panel').evaluate((element) => getComputedStyle(element).visibility) !== 'hidden') errors.push(`${device.name} 对话转场仍露出虚拟按键`);
            await shot('03-campus-dialogue');
            dialogueShot = true;
          }
          if (await page.locator('[data-choice]').count()) await page.evaluate((index) => window.__0804.choose(index), options.choice ?? 0);
          else await page.evaluate(() => window.__0804.advance());
        } else if (current.mode === 'cutscene') await page.evaluate(() => window.__0804.skipCutscene());
        else if (current.mode === 'minigame') await page.evaluate((success) => window.__0804.completeMiniGame(success), options.miniSuccess ?? true);
        else if (current.mode === 'explore') {
          if (!visited.has(current.scene)) { visited.add(current.scene); await shot(`scene-${current.scene}`); }
          if (current.scene === 'campus') await interact('xiaoyang');
          else if (current.scene === 'station') await interact('arrival');
          else if (current.scene === 'starlight') await interact('wish');
          else {
            const next = sceneInteractions[current.scene].find((id) => id === 'photo' || !current.flags.includes(id));
            if (!next) throw new Error(`${current.scene} 探索没有后续入口`);
            await interact(next);
          }
        }
        await page.waitForTimeout(22);
        if (step === 279) throw new Error(`流程超过步数上限: ${JSON.stringify(current)}`);
      }
      if (!finalState) throw new Error('未进入结局');
      const expected = options.hidden ? 'hidden' : options.miniSuccess === false ? 'sweet' : 'true';
      if (finalState.ending !== expected) errors.push(`结局错误: ${finalState.ending} != ${expected}`);
      if (visited.size !== 7) errors.push(`七站未全部到达: ${[...visited]}`);
      await shot('ending');
      const size = await page.locator('#ending-polaroid').evaluate((image) => [image.naturalWidth, image.naturalHeight]);
      if (size[0] !== 750 || size[1] !== 1050) errors.push(`纪念卡尺寸错误: ${size}`);
      const downloadPromise = page.waitForEvent('download');
      await page.locator('a[download]').click();
      const download = await downloadPromise;
      if (!download.suggestedFilename().endsWith('.png')) errors.push('纪念卡下载不是 PNG');
      await page.locator('#ending-gallery').click();
      if (await page.locator('.memory-card').count() !== 7) errors.push('相册拍立得数量不是 7');
      if (errors.length || missing.length) throw new Error([...errors, ...missing].join('\n'));
      console.log(`PASS ${device.name}/${expected}: 七站 smoke、3 个小游戏、7 张相册、纪念卡导出、console.error=0、pageerror=0、404=0`);
    } finally { await context.close(); }
  }
  for (const device of devices) await run(device, { hidden: device.name === 'iphone', miniSuccess: true });
  await run(devices[0], { miniSuccess: false, choice: 1, screenshots: false });

  const offlineContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const offlinePage = await offlineContext.newPage();
  const offlineErrors = [];
  offlinePage.on('pageerror', (error) => offlineErrors.push(error.message));
  offlinePage.on('console', (message) => { if (message.type() === 'error') offlineErrors.push(message.text()); });
  await offlinePage.goto(`${origin}/?smoke=1`, { waitUntil: 'networkidle' });
  await offlinePage.waitForFunction(() => Boolean(window.__0804));
  await offlinePage.evaluate(() => navigator.serviceWorker.ready);
  await offlinePage.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await offlineContext.setOffline(true);
  await offlinePage.reload({ waitUntil: 'domcontentloaded' });
  await offlinePage.waitForFunction(() => Boolean(window.__0804));
  await offlinePage.waitForFunction(() => document.querySelector('#offline-status').classList.contains('ready'));
  await offlinePage.locator('#start-button').click();
  await offlinePage.waitForFunction(() => window.__0804.getState().mode === 'explore');
  if (offlineErrors.length) throw new Error(`离线启动异常: ${offlineErrors}`);
  await offlineContext.close();
  console.log('PASS 离线启动: 首次联网准备后，断网仍可进入完整七篇章游戏');
} finally { await browser?.close(); server.kill('SIGTERM'); }

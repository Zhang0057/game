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
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(origin);
      if (response.ok) return;
    } catch { /* Server is still starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('Preview server did not start');
}

const devices = [
  { name: 'iphone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  { name: 'ipad', viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'mac', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: false, isMobile: false },
];

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  for (const device of devices) {
    const context = await browser.newContext({ ...device, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`console.error: ${message.text()}`); });
    page.on('pageerror', (error) => {
      errors.push(`pageerror: ${error.message}`);
      console.error(`${device.name} pageerror: ${error.message}`);
    });
    await page.goto(`${origin}/?smoke=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__0804));
    await page.screenshot({ path: `${output}${device.name}-title.png` });
    await page.locator('#start-button').click();
    await page.waitForFunction(() => window.__0804.getState().mode === 'explore');
    if (device.name === 'iphone') {
      const touchDisplay = await page.locator('#touch-panel').evaluate((element) => getComputedStyle(element).display);
      if (touchDisplay === 'none') errors.push('iPhone 虚拟按键被隐藏');
    }
    if (device.name === 'mac') {
      const touchDisplay = await page.locator('#touch-panel').evaluate((element) => getComputedStyle(element).display);
      if (touchDisplay !== 'none') errors.push('Mac 虚拟按键未自动隐藏');
    }
    await page.screenshot({ path: `${output}${device.name}-campus.png` });

    const state = () => page.evaluate(() => window.__0804.getState());
    const interact = (id) => page.evaluate((target) => window.__0804.interact(target), id);
    const advance = () => page.evaluate(() => window.__0804.advance());
    const drive = async (predicate, options = {}) => {
      for (let step = 0; step < 140; step += 1) {
        const current = await state();
        if (predicate(current)) return current;
        if (current.mode === 'dialogue') {
          if (current.node === 'campus_choice') {
            await advance();
            await page.evaluate((index) => window.__0804.choose(index), options.choice ?? 0);
          } else await advance();
        } else if (current.mode === 'cutscene') {
          await page.evaluate(() => window.__0804.skipCutscene());
        } else if (current.mode === 'minigame') {
          await page.evaluate((success) => window.__0804.completeMiniGame(success), options.miniSuccess ?? true);
        } else {
          throw new Error(`${device.name} 流程停滞: ${JSON.stringify(current)}`);
        }
        await page.waitForTimeout(25);
      }
      throw new Error(`${device.name} 超过流程步数上限: ${JSON.stringify(await state())}`);
    };

    if (device.name === 'iphone') {
      await interact('vending');
      await interact('cat');
      await interact('cat');
      await interact('cat');
    }
    await interact('xiaoyang');
    await page.locator('#dialogue').waitFor({ state: 'visible' });
    await advance();
    await page.screenshot({ path: `${output}${device.name}-dialogue.png` });
    await drive((current) => current.scene === 'station' && current.mode === 'explore');
    await interact('arrival');
    await drive((current) => current.scene === 'coast' && current.mode === 'explore');
    for (const id of ['cafe', 'shell', 'mail']) {
      await interact(id);
      await drive((current) => current.mode === 'explore');
    }
    await interact('photo');
    await drive((current) => current.scene === 'starlight' && current.mode === 'explore');
    await interact('wish');
    const finalState = await drive((current) => current.mode === 'ending');
    if (device.name === 'iphone' && finalState.ending !== 'hidden') errors.push(`iPhone 隐藏结局未触发: ${finalState.ending}`);
    if (device.name !== 'iphone' && finalState.ending !== 'true') errors.push(`${device.name} 真结局未触发: ${finalState.ending}`);
    await page.locator('#ending-polaroid').waitFor();
    const imageSize = await page.locator('#ending-polaroid').evaluate((image) => ({ width: image.naturalWidth, height: image.naturalHeight }));
    if (imageSize.width !== 750 || imageSize.height !== 1050) errors.push(`纪念卡尺寸错误: ${JSON.stringify(imageSize)}`);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('link', { name: '保存纪念拍立得' }).click();
    const download = await downloadPromise;
    if (!download.suggestedFilename().endsWith('.png')) errors.push('纪念卡下载不是 PNG');
    await page.screenshot({ path: `${output}${device.name}-ending.png` });
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(`PASS ${device.name}: 全流程通关、${finalState.ending} 结局、纪念卡导出、console.error=0、pageerror=0`);
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(`${origin}/?smoke=1`, { waitUntil: 'networkidle' });
  await page.locator('#start-button').click();
  await page.evaluate(() => window.__0804.interact('xiaoyang'));
  const state = () => page.evaluate(() => window.__0804.getState());
  for (let step = 0; step < 160; step += 1) {
    const current = await state();
    if (current.mode === 'ending') {
      if (current.ending !== 'sweet') throw new Error(`甜蜜结局未触发: ${current.ending}`);
      console.log('PASS 甜蜜结局: 小游戏低评价路径可达');
      break;
    }
    if (current.mode === 'dialogue') {
      if (current.node === 'campus_choice') {
        await page.evaluate(() => window.__0804.advance());
        await page.evaluate(() => window.__0804.choose(1));
      } else await page.evaluate(() => window.__0804.advance());
    } else if (current.mode === 'cutscene') await page.evaluate(() => window.__0804.skipCutscene());
    else if (current.mode === 'minigame') await page.evaluate(() => window.__0804.completeMiniGame(false));
    else if (current.mode === 'explore') {
      if (current.scene === 'station') await page.evaluate(() => window.__0804.interact('arrival'));
      else if (current.scene === 'coast') {
        const next = ['cafe', 'shell', 'mail'].find((flag) => !current.flags.includes(flag));
        await page.evaluate((id) => window.__0804.interact(id), next ?? 'photo');
      } else if (current.scene === 'starlight') await page.evaluate(() => window.__0804.interact('wish'));
      else throw new Error(`甜蜜结局路径停滞: ${JSON.stringify(current)}`);
    }
    await page.waitForTimeout(20);
    if (step === 159) throw new Error('甜蜜结局测试超过步数上限');
  }
  await context.close();

  const offlineContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const offlinePage = await offlineContext.newPage();
  await offlinePage.goto(origin, { waitUntil: 'networkidle' });
  await offlinePage.evaluate(() => navigator.serviceWorker.ready);
  await offlinePage.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await offlineContext.setOffline(true);
  await offlinePage.reload({ waitUntil: 'domcontentloaded' });
  await offlinePage.locator('#start-button').waitFor({ state: 'visible' });
  await offlinePage.locator('#start-button').click();
  await offlinePage.locator('#game-canvas').waitFor({ state: 'visible' });
  console.log('PASS 离线启动: 首次加载后断网仍可进入校园地图');
  await offlineContext.close();
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}

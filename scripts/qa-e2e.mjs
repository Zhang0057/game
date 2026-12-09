import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import ts from 'typescript';

const output = fileURLToPath(new URL('../preview/qa_screenshots/', import.meta.url));
await mkdir(output, { recursive: true });
const port = 4173;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port)], { stdio: 'pipe' });

async function importTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(output.outputText).toString('base64')}`);
}
const { SCENES, isTileWalkable } = await importTypeScript('../src/scenes/definitions.ts');

const devices = [
  { name: 'iphone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  { name: 'ipad', viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'mac', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: false, isMobile: false },
];

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      if ((await fetch(origin)).ok) return;
    } catch { /* Preview is starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('生产预览服务器启动失败');
}

let browser;
const results = [];
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });

  async function runFlow(device, options = {}) {
    const context = await browser.newContext({ ...device, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    const badResponses = [];
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`console.error: ${message.text()}`); });
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('response', (response) => { if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`); });
    page.on('requestfailed', (request) => badResponses.push(`FAILED ${request.url()} ${request.failure()?.errorText}`));
    const screenshots = options.screenshots !== false;
    const miniSuccess = options.miniSuccess !== false;
    const state = () => page.evaluate(() => window.__0804_QA__.getState());
    const shot = async (name) => { if (screenshots) await page.screenshot({ path: `${output}${device.name}-${name}.png` }); };
    const click = async (selector) => {
      const locator = page.locator(selector);
      if (device.hasTouch) await locator.tap();
      else await locator.click();
    };
    const action = async () => {
      if (device.hasTouch) await click('#button-a');
      else await page.keyboard.press('Space');
    };
    const clickTile = async (x, y) => {
      const box = await page.locator('#game-canvas').boundingBox();
      if (!box) throw new Error('画布不可见');
      const px = box.x + (x * 16 + 8) / 384 * box.width;
      const py = box.y + (y * 16 + 8) / 224 * box.height;
      if (device.hasTouch) await page.touchscreen.tap(px, py);
      else await page.mouse.click(px, py);
    };
    const advance = async (control = {}) => {
      for (let step = 0; step < 150; step += 1) {
        const current = await state();
        if (control.stopAt?.(current)) return current;
        if (current.mode === 'dialogue') {
          if (current.node === 'campus_choice') {
            if (await page.locator('[data-choice]').count()) await click(`[data-choice="${options.choice ?? 0}"]`);
            else await action();
          } else {
            await click('#dialogue-next');
          }
        } else if (current.mode === 'cutscene') {
          await click('#cutscene');
        } else {
          return current;
        }
        await page.waitForTimeout(35);
      }
      throw new Error(`对话/过场步数超限: ${JSON.stringify(await state())}`);
    };
    const untilExplore = async () => {
      const result = await advance({ stopAt: (current) => current.mode === 'explore' });
      if (result.mode !== 'explore') throw new Error(`未进入探索状态: ${JSON.stringify(result)}`);
      return result;
    };
    const moveTo = async (x, y, expectedFlag) => {
      await clickTile(x, y);
      for (let step = 0; step < 120; step += 1) {
        const current = await state();
        for (const actor of [current.player, ...(current.followEnabled ? [current.follower] : [])]) {
          if (!isTileWalkable(SCENES[current.scene], Math.floor(actor.x / 16), Math.floor(actor.y / 16))) {
            throw new Error(`角色进入碰撞墙: ${current.scene} ${JSON.stringify(actor)}`);
          }
        }
        if (expectedFlag?.(current) || current.mode !== 'explore') return current;
        await page.waitForTimeout(45);
      }
      throw new Error(`寻路未到达 ${x},${y}: ${JSON.stringify(await state())}`);
    };
    const playHeadphones = async () => {
      for (let hit = 0; hit < 3; hit += 1) {
        await page.waitForFunction((success) => {
          const marker = document.querySelector('#rhythm-marker')?.getBoundingClientRect();
          const target = document.querySelector('.rhythm-target')?.getBoundingClientRect();
          if (!marker || !target) return false;
          const center = marker.left + marker.width / 2;
          return success ? center > target.left + 8 && center < target.right - 8 : center < target.left - 8 || center > target.right + 8;
        }, miniSuccess, { timeout: 10000 });
        await click('#mini-action');
        await page.waitForTimeout(90);
      }
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'dialogue');
      await advance({ stopAt: (current) => current.cutscene === 'station' });
    };
    const playCamera = async () => {
      await page.waitForFunction((success) => {
        const frame = document.querySelector('#focus-frame')?.getBoundingClientRect();
        const view = document.querySelector('.viewfinder')?.getBoundingClientRect();
        if (!frame || !view) return false;
        const delta = Math.abs((frame.left + frame.width / 2) - (view.left + view.width / 2));
        return success ? delta < 8 : delta > view.width * 0.2;
      }, miniSuccess, { timeout: 10000 });
      await click('#mini-action');
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'dialogue');
      await advance({ stopAt: (current) => current.cutscene === 'starlight' });
    };
    const playStars = async () => {
      for (let hit = 0; hit < 5; hit += 1) {
        const star = page.locator('.meteor');
        await star.waitFor({ state: 'visible', timeout: 6000 });
        const box = await star.boundingBox();
        if (!box) throw new Error('流星没有可点击区域');
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        if (device.hasTouch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await page.waitForTimeout(90);
      }
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'dialogue');
    };

    try {
      await page.goto(`${origin}/?qa=1`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => Boolean(window.__0804_QA__));
      await page.waitForFunction(() => window.__0804_QA__.getState().offlineReady);
      if (!await page.evaluate(() => document.fonts.check('12px FusionPixel'))) throw new Error('中文像素字体未加载');
      await shot('01-title');
      await click('#start-button');
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
      if ((await state()).audio !== 'running') throw new Error(`Web Audio 未解锁: ${(await state()).audio}`);
      if ((await state()).outfit !== 'campus') throw new Error('校园服装不正确');
      if (device.name === 'mac' && await page.locator('#touch-panel').isVisible()) throw new Error('Mac 未隐藏虚拟按键');
      if (device.name === 'iphone' && !await page.locator('#touch-panel').isVisible()) throw new Error('iPhone 未显示虚拟按键');
      await shot('02-campus');

      if (options.hidden) {
        await moveTo(4, 6, (current) => current.flags.includes('soda'));
        await moveTo(19, 10, (current) => current.catPets >= 1);
        while ((await state()).catPets < 3) {
          await action();
          await page.waitForTimeout(120);
        }
        if (!(await state()).flags.includes('cat')) throw new Error('橘猫三次彩蛋未触发');
      }
      await moveTo(14, 9, (current) => current.node === 'campus_start');
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'dialogue');
      await click('#dialogue-next');
      await click('#dialogue-next');
      await page.waitForFunction(() => window.__0804_QA__.getState().node === 'campus_meet');
      await click('#dialogue-next');
      await shot('03-dialogue-portrait');
      await advance();
      await page.waitForFunction(() => window.__0804_QA__.getState().miniKind === 'headphones');
      await playHeadphones();
      await page.waitForFunction(() => window.__0804_QA__.getState().cutscene === 'station');
      await shot('04-dual-city');
      await untilExplore();
      if ((await state()).scene !== 'station' || (await state()).outfit !== 'daily') throw new Error('站台场景或日常服装切换失败');
      await moveTo(13, 7, (current) => current.cutscene === 'train');
      await page.waitForTimeout(1100);
      await shot('05-train');
      await advance({ stopAt: (current) => current.node === 'station_reunion' });
      await page.waitForFunction(() => window.__0804_QA__.getState().node === 'station_reunion');
      await click('#dialogue-next');
      await shot('06-reunion');
      await untilExplore();
      if ((await state()).scene !== 'coast' || !(await state()).followEnabled) throw new Error('重逢后跟随未开启');
      await shot('07-coast');

      await clickTile(16, 11);
      await page.waitForTimeout(1300);
      await clickTile(10, 11);
      await page.waitForTimeout(1500);
      if ((await state()).mode === 'dialogue') await untilExplore();
      const followState = await state();
      if (!isTileWalkable(SCENES.coast, Math.floor(followState.follower.x / 16), Math.floor(followState.follower.y / 16))) throw new Error('小杨跟随穿墙');
      if (Math.hypot(followState.player.x - followState.follower.x, followState.player.y - followState.follower.y) > 110) throw new Error('小杨跟随距离过远');
      for (const [id, x, y] of [['cafe', 7, 7], ['shell', 17, 7], ['mail', 9, 10]]) {
        await moveTo(x, y, (current) => current.flags.includes(id));
        await untilExplore();
        if (!(await state()).flags.includes(id)) throw new Error(`旅行记忆未收集: ${id}`);
      }
      await page.waitForTimeout(1100);
      await shot('08-coast-sunset');
      await moveTo(12, 5, (current) => current.node === 'coast_photo_intro');
      await advance();
      await page.waitForFunction(() => window.__0804_QA__.getState().miniKind === 'camera');
      await playCamera();
      await page.waitForFunction(() => window.__0804_QA__.getState().cutscene === 'starlight');
      await untilExplore();
      if ((await state()).scene !== 'starlight') throw new Error('未进入星空终章');
      await shot('09-starlight');
      await moveTo(12, 5, (current) => current.miniKind === 'stars');
      await playStars();
      await page.waitForTimeout(1350);
      await shot('10-fireworks');
      const finalState = await advance({ stopAt: (current) => current.mode === 'ending' });
      if (finalState.mode !== 'ending') throw new Error(`未进入结局: ${JSON.stringify(finalState)}`);
      const expectedEnding = options.hidden ? 'hidden' : miniSuccess ? 'true' : 'sweet';
      if (finalState.ending !== expectedEnding) throw new Error(`结局错误: 预期 ${expectedEnding}，实际 ${finalState.ending}`);
      await shot('11-ending');
      await page.locator('#ending-polaroid').waitFor();
      const dimensions = await page.locator('#ending-polaroid').evaluate((image) => [image.naturalWidth, image.naturalHeight]);
      if (dimensions[0] !== 750 || dimensions[1] !== 1050) throw new Error(`海报尺寸错误: ${dimensions}`);
      const downloadPromise = page.waitForEvent('download');
      await click('a[download]');
      const download = await downloadPromise;
      const posterPath = `${output}${device.name}${options.hidden ? '-hidden' : miniSuccess ? '-true' : '-sweet'}-polaroid.png`;
      await download.saveAs(posterPath);
      const poster = await readFile(posterPath);
      if (poster.length < 15000 || poster.subarray(1, 4).toString() !== 'PNG') throw new Error('导出 PNG 无效或为空');
      await click('#ending-gallery');
      if (await page.locator('.memory-card').count() !== 3) throw new Error('回忆相册数量不是 3');
      await shot('12-gallery');
      await click('#gallery-close');
      if ((await state()).cacheSize !== 4) throw new Error(`离屏地图缓存数量异常: ${(await state()).cacheSize}`);
      if (errors.length || badResponses.length) throw new Error([...errors, ...badResponses].join('\n'));
      results.push(`${device.name}/${expectedEnding}: 真实 UI 全流程通过，0 console.error，0 pageerror，0 404`);
      console.log(`PASS ${results.at(-1)}`);
    } finally {
      await context.close();
    }
  }

  for (const device of devices) await runFlow(device, { hidden: device.name === 'iphone', miniSuccess: true, choice: 0, screenshots: true });
  await runFlow(devices[0], { hidden: false, miniSuccess: false, choice: 1, screenshots: false });

  const storageContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const storagePage = await storageContext.newPage();
  await storagePage.goto(`${origin}/?qa=1`, { waitUntil: 'networkidle' });
  await storagePage.locator('#start-button').tap();
  const canvas = await storagePage.locator('#game-canvas').boundingBox();
  await storagePage.touchscreen.tap(canvas.x + 72 / 384 * canvas.width, canvas.y + 104 / 224 * canvas.height);
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().flags.includes('soda'));
  await storagePage.locator('#settings-button').tap();
  const saveCode = await storagePage.locator('#save-code').inputValue();
  const decoded = JSON.parse(Buffer.from(saveCode, 'base64').toString('utf8'));
  if (!decoded.flags.includes('soda') || decoded.scene !== 'campus') throw new Error('存档码内容不准确');
  await storagePage.locator('[data-close]').last().tap();
  await storagePage.reload({ waitUntil: 'networkidle' });
  await storagePage.locator('#continue-button').tap();
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
  if (!(await storagePage.evaluate(() => window.__0804_QA__.getState())).flags.includes('soda')) throw new Error('刷新续档失败');
  await storagePage.locator('#settings-button').tap();
  await storagePage.locator('#save-code').fill(saveCode);
  await storagePage.locator('#import-save').tap();
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
  await storagePage.locator('#settings-button').tap();
  const malicious = { ...decoded, memories: [{ id: 'campus', title: '<img src=x onerror=window.__xss=1>', detail: 'bad', color: '#ffffff' }] };
  await storagePage.locator('#save-code').fill(Buffer.from(JSON.stringify(malicious), 'utf8').toString('base64'));
  await storagePage.locator('#import-save').tap();
  if (await storagePage.locator('#modal').isVisible()) await storagePage.locator('[data-close]').last().tap();
  await storagePage.locator('#gallery-button').tap();
  if (await storagePage.evaluate(() => Boolean(window.__xss))) throw new Error('恶意存档码注入未阻断');
  if (await storagePage.locator('.memory-card img[onerror], .memory-card img[src="x"]').count()) throw new Error('恶意相册标签被当作 HTML 渲染');
  const escapedTitle = await storagePage.locator('.memory-card h3').textContent();
  if (!escapedTitle?.includes('<img src=x onerror=window.__xss=1>')) throw new Error('恶意标签没有按纯文本显示');
  await storagePage.locator('#gallery-close').tap();
  await storagePage.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().audio === 'suspended');
  await storagePage.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().audio === 'running');
  await storageContext.close();
  console.log('PASS 存档: 刷新续档、存档码导入导出、恶意注入阻断、后台音频暂停/恢复');

  const privateContext = await browser.newContext();
  await privateContext.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Denied', 'SecurityError'); };
    Storage.prototype.getItem = () => { throw new DOMException('Denied', 'SecurityError'); };
  });
  const privatePage = await privateContext.newPage();
  const privateErrors = [];
  privatePage.on('pageerror', (error) => privateErrors.push(error.message));
  await privatePage.goto(`${origin}/?qa=1`, { waitUntil: 'networkidle' });
  await privatePage.locator('#start-button').click();
  await privatePage.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
  if (privateErrors.length) throw new Error(`隐私模式崩溃: ${privateErrors.join(', ')}`);
  await privateContext.close();
  console.log('PASS 隐私模式: localStorage 抛错时标题与校园均正常');
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}

console.log('\n' + results.join('\n'));

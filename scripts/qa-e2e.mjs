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
  const result = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputText).toString('base64')}`);
}
const { SCENES, isTileWalkable } = await importTypeScript('../src/scenes/definitions.ts');
const devices = [
  { name: 'iphone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  { name: 'ipad', viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { name: 'mac', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: false, isMobile: false },
];
async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try { if ((await fetch(origin)).ok) return; } catch { /* 生产预览正在启动。 */ }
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
    const fontResponses = [];
    const artResponses = new Map();
    page.on('console', (message) => { if (message.type() === 'error') errors.push(`console.error: ${message.text()}`); });
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('response', (response) => {
      if (response.status() >= 400) badResponses.push(`${response.status()} ${response.url()}`);
      if (response.url().includes('/fonts/fusion-pixel-12px-zh-hans.woff2')) fontResponses.push(response.status());
      if (response.url().includes('/assets/art/')) artResponses.set(response.url().split('/').pop(), response.status());
    });
    page.on('requestfailed', (request) => badResponses.push(`FAILED ${request.url()} ${request.failure()?.errorText}`));
    const state = () => page.evaluate(() => window.__0804_QA__.getState());
    const shot = async (name) => { if (options.screenshots !== false) await page.screenshot({ path: `${output}${device.name}-${name}.png` }); };
    const click = async (selector) => { const locator = page.locator(selector); if (device.hasTouch) await locator.tap(); else await locator.click(); };
    const action = async () => { if (device.hasTouch) await click('#button-a'); else await page.keyboard.press('Space'); };
    const clickWorld = async (x, y, follower = false) => {
      const point = await page.evaluate(({ tileX, tileY, useFollower }) => {
        const current = window.__0804_QA__.getState();
        const rect = document.querySelector('#game-canvas').getBoundingClientRect();
        const targetX = useFollower ? current.follower.x : tileX * 16 + 8;
        const worldX = useFollower ? targetX : Math.max(current.viewport.cameraX + 12, Math.min(current.viewport.cameraX + current.viewport.width - 12, targetX));
        const worldY = useFollower ? current.follower.y - 16 : tileY * 16 + 8;
        return { x: rect.left + (worldX - current.viewport.cameraX) / current.viewport.width * rect.width, y: rect.top + worldY / current.viewport.height * rect.height };
      }, { tileX: x, tileY: y, useFollower: follower });
      if (device.hasTouch) await page.touchscreen.tap(point.x, point.y);
      else await page.mouse.click(point.x, point.y);
    };
    const seenCutscenes = new Set();
    const advance = async (stopAt = (current) => current.mode === 'explore') => {
      for (let step = 0; step < 220; step += 1) {
        const current = await state();
        if (stopAt(current)) return current;
        if (current.mode === 'dialogue') {
          if (await page.locator('[data-choice]').count()) await click(`[data-choice="${options.choice ?? 0}"]`);
          else await click('#dialogue-next');
        } else if (current.mode === 'cutscene') {
          if (!seenCutscenes.has(current.cutscene)) {
            seenCutscenes.add(current.cutscene);
            if (current.cutscene === 'station') {
              await page.waitForTimeout(6800);
              if (!await page.locator('.calendar-page').textContent().then((text) => text.includes('8 月 4 日'))) throw new Error('日历没有逐页翻到 8 月 4 日');
              await shot('09-dual-city');
            } else if (current.cutscene === 'train') {
              await page.waitForTimeout(1100);
              await shot('10-train');
              await page.waitForFunction(() => window.__0804_QA__.getState().mode !== 'cutscene');
              continue;
            }
          }
          if ((await state()).mode === 'cutscene') await click('#cutscene');
        } else return current;
        await page.waitForTimeout(40);
      }
      throw new Error(`剧情步数超限: ${JSON.stringify(await state())}`);
    };
    const untilExplore = async () => {
      const current = await advance();
      if (current.mode !== 'explore') throw new Error(`未进入探索状态: ${JSON.stringify(current)}`);
      return current;
    };
    const moveTo = async (x, y, arrived) => {
      await clickWorld(x, y);
      for (let step = 0; step < 230; step += 1) {
        const current = await state();
        for (const actor of [current.player, ...(current.followEnabled ? [current.follower] : [])]) {
          if (!isTileWalkable(SCENES[current.scene], Math.floor(actor.x / 16), Math.floor(actor.y / 16))) throw new Error(`角色进入碰撞墙: ${current.scene} ${JSON.stringify(actor)}`);
        }
        if (arrived(current)) return current;
        if (current.mode !== 'explore') throw new Error(`寻路途中意外进入 ${current.mode}: ${JSON.stringify(current)}`);
        await page.waitForTimeout(40);
        if (step > 0 && step % 20 === 0) await clickWorld(x, y);
      }
      throw new Error(`寻路未到达 ${x},${y}: ${JSON.stringify(await state())}`);
    };
    const interactAt = async (id, x, y, final = false) => {
      await moveTo(x, y, (current) => current.flags.includes(id));
      if (!(await state()).flags.includes(id)) throw new Error(`互动未收集: ${id}`);
      await untilExplore();
      if (final && !(await state()).memories) throw new Error('结局后没有回忆');
    };
    const playHeadphones = async () => {
      for (let hit = 0; hit < 3; hit += 1) {
        await page.waitForFunction((success) => {
          const marker = document.querySelector('#rhythm-marker')?.getBoundingClientRect();
          const target = document.querySelector('.rhythm-target')?.getBoundingClientRect();
          if (!marker || !target) return false;
          const center = marker.left + marker.width / 2;
          return success ? center > target.left + 8 && center < target.right - 8 : center < target.left - 8 || center > target.right + 8;
        }, options.miniSuccess !== false, { timeout: 12000 });
        await click('#mini-action');
        await page.waitForTimeout(90);
      }
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'dialogue');
    };
    const playCamera = async () => {
      await page.waitForFunction((success) => {
        const frame = document.querySelector('#focus-frame')?.getBoundingClientRect();
        const view = document.querySelector('.viewfinder')?.getBoundingClientRect();
        if (!frame || !view) return false;
        const delta = Math.abs(frame.left + frame.width / 2 - (view.left + view.width / 2));
        return success ? delta < 8 : delta > view.width * .2;
      }, options.miniSuccess !== false, { timeout: 12000 });
      await shot('08-camera');
      await click('#mini-action');
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'dialogue');
    };
    const playStars = async () => {
      for (let hit = 0; hit < 6; hit += 1) {
        const star = page.locator('.meteor');
        await star.waitFor({ state: 'visible', timeout: 6000 });
        const box = await star.boundingBox();
        if (!box) throw new Error('流星没有可点击区域');
        if (device.hasTouch) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(90);
      }
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'dialogue');
    };
    const clickFollower = async () => {
      const previous = (await state()).lastChat;
      await clickWorld(0, 0, true);
      await page.waitForFunction((old) => window.__0804_QA__.getState().lastChat !== old, previous, { timeout: 10000 });
    };
    try {
      await page.goto(`${origin}/?qa=1`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => Boolean(window.__0804_QA__));
      await page.waitForFunction(() => window.__0804_QA__.getState().offlineReady);
      if (!(await state()).fontLoaded || !fontResponses.includes(200)) throw new Error(`中文像素字体未真实加载: ${fontResponses}`);
      await shot('01-title');
      await click('#start-button');
      await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
      if ((await state()).audio !== 'running') throw new Error('Web Audio 未解锁');
      if ((await state()).outfit !== 'campus') throw new Error('校园服装不正确');
      if (device.name === 'mac' && await page.locator('#touch-panel').isVisible()) throw new Error('Mac 未隐藏虚拟按键');
      if (device.hasTouch && !await page.locator('#touch-panel').isVisible()) throw new Error(`${device.name} 未显示虚拟按键`);
      if ((await state()).viewport.width >= 384 && device.name === 'iphone') throw new Error('iPhone 没有使用近景摄像机');
      await shot('02-campus');
      if (options.hidden) {
        await moveTo(4, 6, (current) => current.flags.includes('soda'));
        await moveTo(19, 10, (current) => current.catPets >= 1);
        while ((await state()).catPets < 3) { await action(); await page.waitForTimeout(120); }
        if (!(await state()).flags.includes('cat')) throw new Error('橘猫三次彩蛋未触发');
      }
      await moveTo(14, 9, (current) => current.node === 'campus_start');
      await advance((current) => current.node === 'campus_meet');
      await click('#dialogue-next');
      const portrait = await page.locator('#dialogue-portrait').evaluate((canvas) => ({ tag: canvas.tagName, data: canvas.toDataURL().length }));
      if (portrait.tag !== 'CANVAS' || portrait.data < 500) throw new Error('校园立绘 Canvas 未真实绘制');
      if (device.hasTouch && await page.locator('#dialogue-next kbd').isVisible()) throw new Error(`${device.name} 触屏仍显示 Space 键帽`);
      if (device.name === 'ipad' && await page.locator('#touch-panel').evaluate((element) => getComputedStyle(element).opacity) !== '0') throw new Error('iPad 对话仍有触控按钮穿帮');
      await shot('03-campus-dialogue');
      await advance((current) => current.miniKind === 'headphones');
      await playHeadphones();
      await untilExplore();
      if ((await state()).scene !== 'beijing' || !(await state()).followEnabled) throw new Error('北京未开启跟随');
      await shot('04-beijing');
      await moveTo(16, 11, (current) => Math.hypot(current.player.x - 264, current.player.y - 184) < 6);
      await page.waitForTimeout(1000);
      const following = await state();
      if (Math.hypot(following.player.x - following.follower.x, following.player.y - following.follower.y) > 110) throw new Error('小杨跟随距离过远');
      await clickFollower();
      if (!(await state()).lastChat.includes('红墙')) throw new Error('跟随小杨头部热区或专属闲聊失效');
      await interactAt('beijing_snack', 6, 6);
      await interactAt('beijing_tree', 10, 9);
      await interactAt('beijing_wall', 16, 6, true);
      if ((await state()).scene !== 'tianjin') throw new Error('北京到天津跳转失败');
      await shot('05-tianjin');
      await interactAt('tianjin_food', 6, 8);
      await interactAt('tianjin_music', 11, 6);
      await interactAt('tianjin_wheel', 16, 7, true);
      if ((await state()).scene !== 'qingdao') throw new Error('天津到青岛跳转失败');
      await shot('06-qingdao');
      await interactAt('qingdao_cafe', 7, 7);
      await shot('06-qingdao-town');
      await interactAt('qingdao_shell', 17, 7);
      await interactAt('qingdao_mail', 9, 10);
      await page.waitForTimeout(1200);
      await shot('07-qingdao-sunset');
      const frameStats = await page.evaluate(() => new Promise((resolve) => {
        const samples = [];
        let previous = 0;
        const tick = (time) => {
          if (previous) samples.push(time - previous);
          previous = time;
          if (samples.length < 120) requestAnimationFrame(tick);
          else { const sorted = [...samples].sort((a, b) => a - b); resolve({ average: samples.reduce((sum, value) => sum + value, 0) / samples.length, p95: sorted[Math.floor(sorted.length * .95)], maximum: sorted.at(-1) }); }
        };
        requestAnimationFrame(tick);
      }));
      console.log(`PERF ${device.name}: 120 帧，平均 ${frameStats.average.toFixed(2)}ms，P95 ${frameStats.p95.toFixed(2)}ms，最大 ${frameStats.maximum.toFixed(2)}ms`);
      await moveTo(12, 5, (current) => current.node === 'qingdao_photo_intro_1');
      await advance((current) => current.miniKind === 'camera');
      if (!await page.locator('#camera-canvas').evaluate((canvas) => canvas.toDataURL().length > 1000)) throw new Error('拍照游戏没有绘制双人像素形象');
      await playCamera();
      await untilExplore();
      if ((await state()).scene !== 'xian') throw new Error('青岛到西安跳转失败');
      await shot('08-xian');
      await interactAt('xian_food', 6, 8);
      await interactAt('xian_lantern', 11, 7);
      await interactAt('xian_wall', 17, 6, true);
      await untilExplore();
      if ((await state()).scene !== 'station' || (await state()).reunion) throw new Error('毕业奋斗过场或站台状态错误');
      await moveTo(13, 7, (current) => current.cutscene === 'train');
      await advance((current) => current.node === 'station_reunion');
      await page.waitForTimeout(2200);
      await shot('11-reunion');
      if (!(await state()).reunion || (await state()).memories !== 6) throw new Error('0804 重逢与第六张拍立得未解锁');
      await untilExplore();
      if ((await state()).scene !== 'starlight') throw new Error('未进入星空终章');
      await shot('12-starlight');
      await moveTo(12, 6, (current) => current.node === 'starlight_wish_intro');
      await advance((current) => current.miniKind === 'stars');
      await playStars();
      await page.waitForTimeout(1350);
      await shot('13-fireworks');
      const finalState = await advance((current) => current.mode === 'ending');
      const expectedEnding = options.hidden ? 'hidden' : options.miniSuccess !== false ? 'true' : 'sweet';
      if (finalState.ending !== expectedEnding) throw new Error(`结局错误: 预期 ${expectedEnding}，实际 ${finalState.ending}，好感度 ${finalState.affection}`);
      if (device.name === 'mac' && await page.locator('#ending-replay').evaluate((element) => getComputedStyle(element).color) !== 'rgb(205, 185, 180)') throw new Error('Mac 结局重玩按钮对比度不足');
      await shot('14-ending');
      for (const photoMode of [false, true]) {
        if ((await state()).photoCard !== photoMode) await click('#ending-card-mode');
        const dimensions = await page.locator('#ending-polaroid').evaluate((image) => [image.naturalWidth, image.naturalHeight]);
        if (dimensions[0] !== 750 || dimensions[1] !== 1050) throw new Error(`海报尺寸错误: ${dimensions}`);
        const downloadPromise = page.waitForEvent('download');
        await click('a[download]');
        const download = await downloadPromise;
        const posterPath = `${output}${device.name}-${expectedEnding}-${photoMode ? 'photo' : 'drawn'}-polaroid.png`;
        await download.saveAs(posterPath);
        const poster = await readFile(posterPath);
        if (poster.length < 15000 || poster.subarray(1, 4).toString() !== 'PNG') throw new Error(`${photoMode ? '真人' : '手绘'} PNG 无效`);
        if (photoMode) await shot('15-photo-ending');
      }
      await click('#ending-gallery');
      if (await page.locator('.memory-card').count() !== 7) throw new Error('回忆相册数量不是 7');
      await shot('16-gallery');
      for (let index = 0; index < 7; index += 1) {
        await click(`[data-memory] >> nth=${index}`);
        await page.locator('.memory-large').waitFor();
        await click('#memory-back');
      }
      await click('#gallery-close');
      if ((await state()).cacheSize !== 7) throw new Error(`离屏地图缓存数量异常: ${(await state()).cacheSize}`);
      const requiredArt = ['xiaotao_campus_portraits.png', 'xiaoyang_campus_portraits.png', 'xiaotao_daily_actions.png', 'xiaoyang_daily_actions.png', 'xiaotao_photo_polaroid.png', 'xiaoyang_photo_polaroid.png'];
      for (const name of requiredArt) if (artResponses.get(name) !== 200) throw new Error(`新增美术资源未成功加载: ${name}`);
      if (errors.length || badResponses.length) throw new Error([...errors, ...badResponses].join('\n'));
      results.push(`${device.name}/${expectedEnding}: 七站真实 UI 全流程、6 颗流星、7 张相册、双版海报通过，0 console.error，0 pageerror，0 404`);
      console.log(`PASS ${results.at(-1)}`);
    } finally { await context.close(); }
  }
  for (const device of devices) await runFlow(device, { hidden: device.name === 'iphone', miniSuccess: true, choice: 0, screenshots: true });
  await runFlow(devices[0], { hidden: false, miniSuccess: false, choice: 1, screenshots: false });

  const storageContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const storagePage = await storageContext.newPage();
  const storageErrors = [];
  storagePage.on('pageerror', (error) => storageErrors.push(error.message));
  await storagePage.goto(`${origin}/?qa=1`, { waitUntil: 'networkidle' });
  await storagePage.locator('#start-button').tap();
  const point = await storagePage.evaluate(() => {
    const current = window.__0804_QA__.getState(); const rect = document.querySelector('#game-canvas').getBoundingClientRect();
    return { x: rect.left + (72 - current.viewport.cameraX) / current.viewport.width * rect.width, y: rect.top + 104 / 224 * rect.height };
  });
  await storagePage.touchscreen.tap(point.x, point.y);
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().flags.includes('soda'));
  await storagePage.locator('#settings-button').tap();
  const saveCode = await storagePage.locator('#save-code').inputValue();
  const decoded = JSON.parse(Buffer.from(saveCode, 'base64').toString('utf8'));
  if (decoded.version !== 2 || !decoded.flags.includes('soda') || decoded.scene !== 'campus') throw new Error('v2 存档码内容不准确');
  await storagePage.locator('[data-close]').last().tap();
  await storagePage.reload({ waitUntil: 'networkidle' });
  await storagePage.locator('#continue-button').tap();
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
  if (!(await storagePage.evaluate(() => window.__0804_QA__.getState())).flags.includes('soda')) throw new Error('刷新续档失败');
  await storagePage.locator('#settings-button').tap();
  await storagePage.locator('#save-code').fill(saveCode);
  await storagePage.locator('#import-save').tap();
  await storagePage.locator('#settings-button').tap();
  const malicious = { ...decoded, memories: [{ id: 'campus', title: '<img src=x onerror=window.__xss=1>', detail: 'bad', color: '#ffffff' }] };
  await storagePage.locator('#save-code').fill(Buffer.from(JSON.stringify(malicious), 'utf8').toString('base64'));
  await storagePage.locator('#import-save').tap();
  await storagePage.locator('#gallery-button').tap();
  if (await storagePage.evaluate(() => Boolean(window.__xss))) throw new Error('恶意存档码注入未阻断');
  if (await storagePage.locator('.memory-card img[onerror], .memory-card img[src="x"]').count()) throw new Error('恶意相册标签被当作 HTML 渲染');
  if ((await storagePage.locator('.memory-card h3').textContent()) !== '盛夏毕业季') throw new Error('相册元数据未规范化为受信任配置');
  await storagePage.locator('#gallery-close').tap();
  for (const invalid of [{ ...decoded, scene: '__proto__' }, { ...decoded, memories: [{ id: '__proto__' }] }, { ...decoded, checkpoint: '__proto__' }]) {
    await storagePage.locator('#settings-button').tap();
    await storagePage.locator('#save-code').fill(Buffer.from(JSON.stringify(invalid), 'utf8').toString('base64'));
    await storagePage.locator('#import-save').tap();
    if ((await storagePage.evaluate(() => window.__0804_QA__.getState())).scene !== 'campus') throw new Error('特殊键伪造存档被错误接受');
    await storagePage.locator('[data-close]').last().tap();
  }
  if (storageErrors.length) throw new Error(`存档安全校验出现页面异常: ${storageErrors.join(', ')}`);
  await storagePage.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().audio === 'suspended');
  await storagePage.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await storagePage.waitForFunction(() => window.__0804_QA__.getState().audio === 'running');
  await storageContext.close();
  console.log('PASS 存档: v2 刷新续档、导入导出、恶意输入规范化、后台音频暂停/恢复');

  const legacyContext = await browser.newContext();
  await legacyContext.addInitScript(() => {
    if (!localStorage.getItem('love-pixel-0804-save-v2')) localStorage.setItem('love-pixel-0804-save-v1', JSON.stringify({ version: 1, scene: 'coast', affection: 82, flags: ['campusMet', 'cafe'], memories: [{ id: 'campus' }, { id: 'coast' }], photoMode: false, reunion: true }));
  });
  const legacyPage = await legacyContext.newPage();
  await legacyPage.goto(`${origin}/?qa=1`, { waitUntil: 'networkidle' });
  await legacyPage.locator('#continue-button').click();
  const migrated = await legacyPage.evaluate(() => window.__0804_QA__.getState());
  if (migrated.scene !== 'qingdao' || !migrated.flags.includes('qingdao_cafe') || migrated.memories !== 2) throw new Error('v1 存档迁移失败');
  if (await legacyPage.evaluate(() => JSON.parse(localStorage.getItem('love-pixel-0804-save-v2')).version) !== 2) throw new Error('旧存档未升级写入 v2');
  await legacyContext.close();
  console.log('PASS 存档兼容: v1 coast/cafe 自动迁移到 v2 qingdao 格式');

  const privateContext = await browser.newContext();
  await privateContext.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('Denied', 'SecurityError'); }; Storage.prototype.getItem = () => { throw new DOMException('Denied', 'SecurityError'); }; });
  const privatePage = await privateContext.newPage();
  const privateErrors = [];
  privatePage.on('pageerror', (error) => privateErrors.push(error.message));
  await privatePage.goto(`${origin}/?qa=1`, { waitUntil: 'networkidle' });
  await privatePage.locator('#start-button').click();
  await privatePage.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
  if (privateErrors.length) throw new Error(`隐私模式崩溃: ${privateErrors.join(', ')}`);
  await privateContext.close();
  console.log('PASS 隐私模式: localStorage 抛错时标题与校园均正常');
} finally { await browser?.close(); server.kill('SIGTERM'); }
console.log('\n' + results.join('\n'));

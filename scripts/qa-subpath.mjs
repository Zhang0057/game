import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const prefix = '/our-0804-story/';
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (!pathname.startsWith(prefix)) { response.writeHead(404); response.end('Not found'); return; }
    let relative = decodeURIComponent(pathname.slice(prefix.length));
    if (!relative || relative.endsWith('/')) relative += 'index.html';
    const file = normalize(join(dist, relative));
    if (!file.startsWith(dist)) throw new Error('Invalid path');
    const info = await stat(file);
    const target = info.isDirectory() ? join(file, 'index.html') : file;
    response.writeHead(200, { 'Content-Type': mime[extname(target)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    response.end(await readFile(target));
  } catch { response.writeHead(404); response.end('Not found'); }
});
await new Promise((resolve) => server.listen(4174, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:4174${prefix}`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  const missing = [];
  const fontResponses = [];
  const assets = new Map();
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) missing.push(`${response.status()} ${response.url()}`);
    if (response.url().includes('/fonts/fusion-pixel-12px-zh-hans.woff2')) fontResponses.push(response.status());
    if (response.url().includes('/assets/art/')) assets.set(response.url().split('/').pop(), response.status());
  });
  await page.goto(`${origin}?qa=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__0804_QA__?.getState().offlineReady);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  if (!fontResponses.includes(200) || !await page.evaluate(() => document.fonts.check('12px FusionPixel') && window.__0804_QA__.getState().fontLoaded)) throw new Error(`子路径像素字体加载失败: ${fontResponses}`);
  const scope = await page.evaluate(() => navigator.serviceWorker.controller.scriptURL);
  if (!scope.includes(prefix)) throw new Error(`Service Worker 作用域错误: ${scope}`);
  for (const character of ['xiaotao', 'xiaoyang']) {
    for (const suffix of ['campus_actions', 'daily_actions', 'campus_portraits', 'photo_polaroid']) {
      if (assets.get(`${character}_${suffix}.png`) !== 200) throw new Error(`子路径新增资产请求失败: ${character}_${suffix}.png`);
    }
  }
  for (const scene of ['campus', 'beijing', 'tianjin', 'qingdao', 'xian', 'station', 'starlight']) {
    if (assets.get(`tiles_${scene}.png`) !== 200) throw new Error(`子路径瓦片图集请求失败: ${scene}`);
  }
  await page.locator('#start-button').tap();
  await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
  if (errors.length || missing.length) throw new Error([...errors, ...missing].join('\n'));
  console.log('PASS GitHub Pages 子路径: 字体响应 200 且真实生效，图标、manifest、SW、校园立绘、动作图、照片卡均 0 404');

  await context.setOffline(true);
  await page.goto(`${origin}?qa=1`, { waitUntil: 'domcontentloaded' });
  await page.locator('#start-button').waitFor({ state: 'visible' });
  await page.locator('#start-button').tap();
  await page.waitForFunction(() => window.__0804_QA__.getState().mode === 'explore');
  if (errors.length || missing.length) throw new Error(`离线重开异常: ${[...errors, ...missing].join('\n')}`);
  console.log('PASS 异地离线重开: 子路径首次联网准备后，断网可重新进入校园');
  await context.close();
} finally { await browser?.close(); await new Promise((resolve) => server.close(resolve)); }

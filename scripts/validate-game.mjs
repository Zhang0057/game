import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';

async function importTypeScript(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
    reportDiagnostics: true,
  });
  const errors = output.diagnostics?.filter((item) => item.category === ts.DiagnosticCategory.Error) ?? [];
  if (errors.length) throw new Error(`${path}: ${errors.map((item) => item.messageText).join(', ')}`);
  return import(`data:text/javascript;base64,${Buffer.from(output.outputText).toString('base64')}`);
}

const { STORY_NODES, STORY_BY_ID, ENDINGS } = await importTypeScript('../src/story/storyData.ts');
const { SCENES, isTileWalkable } = await importTypeScript('../src/scenes/definitions.ts');
const { coupleConfig } = await importTypeScript('../src/config/coupleConfig.ts');
const errors = [];
const ids = new Set();

for (const node of STORY_NODES) {
  if (ids.has(node.id)) errors.push(`剧情节点重复: ${node.id}`);
  ids.add(node.id);
  for (const target of [node.next, ...(node.dynamicNext ?? []), ...(node.choices ?? []).map((choice) => choice.next)].filter(Boolean)) {
    if (!STORY_BY_ID[target]) errors.push(`${node.id} 跳转到不存在的节点 ${target}`);
  }
  if (node.minigame && !node.next) errors.push(`小游戏 ${node.id} 缺少完成后的跳转`);
}

const entries = ['campus_start', 'station_train', 'coast_cafe', 'coast_shell', 'coast_mail', 'coast_photo_intro', 'starlight_wish'];
const reachable = new Set();
const queue = [...entries];
while (queue.length) {
  const id = queue.shift();
  if (reachable.has(id)) continue;
  reachable.add(id);
  const node = STORY_BY_ID[id];
  if (!node) continue;
  queue.push(...[node.next, ...(node.dynamicNext ?? []), ...(node.choices ?? []).map((choice) => choice.next)].filter(Boolean));
}
for (const node of STORY_NODES) if (!reachable.has(node.id)) errors.push(`剧情节点不可达: ${node.id}`);

const visiting = new Set();
const visited = new Set();
function visit(id) {
  if (visiting.has(id)) {
    errors.push(`剧情存在死循环: ${id}`);
    return;
  }
  if (visited.has(id)) return;
  visiting.add(id);
  const node = STORY_BY_ID[id];
  for (const target of [node.next, ...(node.dynamicNext ?? []), ...(node.choices ?? []).map((choice) => choice.next)].filter(Boolean)) visit(target);
  visiting.delete(id);
  visited.add(id);
}
visit('campus_start');
for (const ending of ['true', 'sweet', 'hidden']) {
  if (!ENDINGS[ending] || !STORY_BY_ID[`ending_${ending}`]) errors.push(`结局缺失: ${ending}`);
}

for (const scene of Object.values(SCENES)) {
  for (let x = 0; x < scene.width; x += 1) {
    if (isTileWalkable(scene, x, 0) || isTileWalkable(scene, x, scene.height - 1)) errors.push(`${scene.id} 上下边界未封闭`);
  }
  for (let y = 0; y < scene.height; y += 1) {
    if (isTileWalkable(scene, 0, y) || isTileWalkable(scene, scene.width - 1, y)) errors.push(`${scene.id} 左右边界未封闭`);
  }
  const points = [['出生点', scene.spawn], ['NPC', scene.npc], ...scene.objects.map((object) => [object.id, object])];
  for (const [name, point] of points) {
    if (!isTileWalkable(scene, point.x, point.y)) errors.push(`${scene.id}/${name} 位于墙体 (${point.x},${point.y})`);
    const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isTileWalkable(scene, point.x + dx, point.y + dy));
    if (!adjacent) errors.push(`${scene.id}/${name} 四周没有可行走格`);
  }
  const startKey = `${scene.spawn.x},${scene.spawn.y}`;
  const reached = new Set([startKey]);
  const open = [scene.spawn];
  while (open.length) {
    const point = open.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: point.x + dx, y: point.y + dy };
      const key = `${next.x},${next.y}`;
      if (!reached.has(key) && isTileWalkable(scene, next.x, next.y)) {
        reached.add(key);
        open.push(next);
      }
    }
  }
  for (const [name, point] of points) {
    const accessible = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reached.has(`${point.x + dx},${point.y + dy}`));
    if (!accessible) errors.push(`${scene.id}/${name} 从出生点不可达`);
  }
}

if (coupleConfig.characters.xiaotao.name !== '小涛' || coupleConfig.characters.xiaoyang.name !== '小杨') errors.push('人物姓名配置不一致');
if (coupleConfig.anniversary.month !== 8 || coupleConfig.anniversary.day !== 4) errors.push('纪念日必须为 8 月 4 日');
const textSources = ['../src/main.ts', '../src/ui/layout.ts', '../src/story/storyData.ts'].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n');
for (const forbidden of ['TODO', 'FIXME', '张三', '李四', '小明', '小红', 'placeholder', 'lorem']) {
  if (textSources.toLowerCase().includes(forbidden.toLowerCase())) errors.push(`文案存在残留占位内容: ${forbidden}`);
}
const ignore = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
for (const required of ['assets/source_photos/', 'preview/', '/*.jpg', '/*.jpeg', '/*.png', '/*.webp', '/*.heic']) {
  if (!ignore.includes(required)) errors.push(`.gitignore 缺少隐私规则: ${required}`);
}
const rootPhotos = readdirSync(new URL('..', import.meta.url)).filter((name) => /\.(jpe?g|png|webp|heic)$/i.test(name));
if (rootPhotos.length && !ignore.includes('/*.jpg')) errors.push('根目录真人照片未屏蔽');
const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8');
if (!viteConfig.includes("base: './'")) errors.push('Vite base 不是相对路径');
const serviceWorker = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
if (!/CACHE_NAME\s*=\s*'love-pixel-0804-v\d+'/.test(serviceWorker)) errors.push('Service Worker 缓存版本格式无效');
if (!serviceWorker.includes('ignoreVary: true')) errors.push('离线缓存缺少 Vary 兼容处理');

if (errors.length) {
  console.error(errors.map((error) => `FAIL ${error}`).join('\n'));
  process.exit(1);
}
console.log(`PASS 剧情: ${STORY_NODES.length} 个节点闭合、无死循环，3 个结局均可达`);
console.log(`PASS 地图: ${Object.keys(SCENES).length} 张地图边界封闭，出生点/NPC/交互物合法且可达`);
console.log('PASS 配置: 小游戏后续跳转完整，人物姓名与 8 月 4 日纪念日一致');
console.log('PASS 隐私与部署: 根目录原图/工作副本/预览均屏蔽，相对路径与版本化离线缓存有效');

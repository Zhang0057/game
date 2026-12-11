import { existsSync, readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';

async function importTypeScript(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }, reportDiagnostics: true });
  const errors = output.diagnostics?.filter((item) => item.category === ts.DiagnosticCategory.Error) ?? [];
  if (errors.length) throw new Error(`${path}: ${errors.map((item) => item.messageText).join(', ')}`);
  return import(`data:text/javascript;base64,${Buffer.from(output.outputText).toString('base64')}`);
}
const { STORY_NODES, STORY_BY_ID, ENDINGS } = await importTypeScript('../src/story/storyData.ts');
const { SCENES, SCENE_ORDER, CITY_FLAGS, SAVE_FLAGS, isTileWalkable } = await importTypeScript('../src/scenes/definitions.ts');
const { coupleConfig, MEMORIES, FOLLOW_CHATS, STAR_MEMORIES } = await importTypeScript('../src/config/coupleConfig.ts');
const errors = [];
const ids = new Set();
for (const node of STORY_NODES) {
  if (ids.has(node.id)) errors.push(`剧情节点重复: ${node.id}`);
  ids.add(node.id);
  if (!SCENES[node.scene] || SCENES[node.scene].chapter !== node.chapter) errors.push(`${node.id} 场景或章节不匹配`);
  if (!node.text.trim() || !['小涛', '小杨', '08 · 04'].includes(node.speaker === 'narrator' ? '08 · 04' : coupleConfig.characters[node.speaker].name)) errors.push(`${node.id} 文案或说话人无效`);
  for (const target of [node.next, ...(node.dynamicNext ?? []), ...(node.choices ?? []).map((choice) => choice.next)].filter(Boolean)) {
    if (!STORY_BY_ID[target]) errors.push(`${node.id} 跳转到不存在的节点 ${target}`);
  }
  if (node.minigame && !node.next) errors.push(`小游戏 ${node.id} 缺少完成后的跳转`);
}
const entries = ['campus_start', 'beijing_snack_1', 'beijing_tree_1', 'beijing_wall_1', 'tianjin_food_1', 'tianjin_music_1', 'tianjin_wheel_1', 'qingdao_cafe_start', 'qingdao_shell_1', 'qingdao_mail_1', 'qingdao_photo_intro_1', 'xian_food_1', 'xian_lantern_1', 'xian_wall_1', 'station_train_1', 'starlight_wish_intro', ...SCENE_ORDER.map((id) => `${id}_start`)];
const reachable = new Set();
const queue = [...entries];
while (queue.length) {
  const id = queue.shift();
  if (reachable.has(id)) continue;
  reachable.add(id);
  const node = STORY_BY_ID[id];
  if (!node) { errors.push(`探索入口不存在: ${id}`); continue; }
  queue.push(...[node.next, ...(node.dynamicNext ?? []), ...(node.choices ?? []).map((choice) => choice.next)].filter(Boolean));
}
for (const node of STORY_NODES) if (!reachable.has(node.id)) errors.push(`剧情节点不可达: ${node.id}`);
const visiting = new Set();
const visited = new Set();
function visit(id) {
  if (visiting.has(id)) { errors.push(`剧情存在死循环: ${id}`); return; }
  if (visited.has(id)) return;
  visiting.add(id);
  const node = STORY_BY_ID[id];
  if (!node) return;
  for (const target of [node.next, ...(node.dynamicNext ?? []), ...(node.choices ?? []).map((choice) => choice.next)].filter(Boolean)) visit(target);
  visiting.delete(id); visited.add(id);
}
visit('campus_start');
for (const ending of ['true', 'sweet', 'hidden']) if (!ENDINGS[ending] || !STORY_BY_ID[`ending_${ending}`]) errors.push(`结局缺失: ${ending}`);
if (STORY_NODES.length < 90) errors.push(`剧情节点不足 90: ${STORY_NODES.length}`);
const branchCount = STORY_NODES.filter((node) => node.choices).length;
if (branchCount !== 7) errors.push(`分支数量应为 7，实际为 ${branchCount}`);
if (STORY_NODES.filter((node) => node.minigame).length !== 3) errors.push('小游戏数量不是 3');
if (Object.keys(MEMORIES).length !== 7 || STAR_MEMORIES.length !== 6) errors.push('拍立得或流星回忆数量不正确');

for (const scene of Object.values(SCENES)) {
  for (let x = 0; x < scene.width; x += 1) if (isTileWalkable(scene, x, 0) || isTileWalkable(scene, x, scene.height - 1)) errors.push(`${scene.id} 上下边界未封闭`);
  for (let y = 0; y < scene.height; y += 1) if (isTileWalkable(scene, 0, y) || isTileWalkable(scene, scene.width - 1, y)) errors.push(`${scene.id} 左右边界未封闭`);
  const objectIds = new Set();
  const points = [['出生点', scene.spawn], ['NPC', scene.npc], ...scene.objects.map((object) => [object.id, object])];
  for (const [name, point] of points) {
    if (objectIds.has(name)) errors.push(`${scene.id}/${name} 交互点 ID 重复`);
    objectIds.add(name);
    if (!isTileWalkable(scene, point.x, point.y)) errors.push(`${scene.id}/${name} 位于墙体 (${point.x},${point.y})`);
    const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isTileWalkable(scene, point.x + dx, point.y + dy));
    if (!adjacent) errors.push(`${scene.id}/${name} 四周没有可行走格`);
  }
  const reached = new Set([`${scene.spawn.x},${scene.spawn.y}`]);
  const open = [scene.spawn];
  while (open.length) {
    const point = open.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: point.x + dx, y: point.y + dy }; const key = `${next.x},${next.y}`;
      if (!reached.has(key) && isTileWalkable(scene, next.x, next.y)) { reached.add(key); open.push(next); }
    }
  }
  for (const [name, point] of points) if (![0, 0, 1, 0, -1, 0, 0, 1, 0, -1].some((_, index, values) => index % 2 === 0 && reached.has(`${point.x + values[index]},${point.y + values[index + 1]}`))) errors.push(`${scene.id}/${name} 从出生点不可达`);
}
for (const scene of SCENE_ORDER.filter((id) => id !== 'campus')) if ((FOLLOW_CHATS[scene] ?? []).length < 3) errors.push(`${scene} 随行闲聊不足 3 句`);
if (coupleConfig.characters.xiaotao.name !== '小涛' || coupleConfig.characters.xiaoyang.name !== '小杨') errors.push('人物姓名配置不一致');
if (coupleConfig.anniversary.month !== 8 || coupleConfig.anniversary.day !== 4) errors.push('纪念日必须为 8 月 4 日');
const textSources = ['../src/main.ts', '../src/ui/layout.ts', '../src/story/storyData.ts', '../src/config/coupleConfig.ts'].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n');
for (const forbidden of ['TODO', 'FIXME', '张三', '李四', '小明', '小红', 'placeholder', 'lorem', ' duplicate ']) if (textSources.toLowerCase().includes(forbidden.toLowerCase())) errors.push(`文案存在残留占位内容: ${forbidden}`);
if (/toDataURL\(\)[\s\S]{0,80}dialogue-portrait/.test(textSources)) errors.push('对话立绘仍在使用 PNG 编码');
if (!textSources.includes('love-pixel-0804-save-v2')) errors.push('存档键尚未升级到 v2');
const ignore = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8');
for (const required of ['assets/source_photos/', 'preview/', '/*.jpg', '/*.jpeg', '/*.png', '/*.webp', '/*.heic']) if (!ignore.includes(required)) errors.push(`.gitignore 缺少隐私规则: ${required}`);
const rootPhotos = readdirSync(new URL('..', import.meta.url)).filter((name) => /\.(jpe?g|png|webp|heic)$/i.test(name));
if (rootPhotos.length && !ignore.includes('/*.jpg')) errors.push('根目录真人照片未屏蔽');
if (!readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8').includes("base: './'")) errors.push('Vite base 不是相对路径');
if (!readFileSync(new URL('../src/ui/font.ts', import.meta.url), 'utf8').includes('import.meta.env.BASE_URL')) errors.push('像素字体未使用部署相对路径');
const serviceWorker = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
if (!/CACHE_NAME\s*=\s*'love-pixel-0804-v4'/.test(serviceWorker)) errors.push('Service Worker 缓存版本不是 v4');
if (!serviceWorker.includes('ignoreVary: true')) errors.push('离线缓存缺少 Vary 兼容处理');
for (const character of ['xiaotao', 'xiaoyang']) {
  for (const suffix of ['portraits', 'campus_portraits', 'campus_walk', 'daily_walk', 'campus_actions', 'daily_actions', 'photo_avatar', 'photo_polaroid']) {
    const asset = `${character}_${suffix}.png`;
    if (!existsSync(new URL(`../public/assets/art/${asset}`, import.meta.url))) errors.push(`人物资产缺失: ${asset}`);
  }
}
if (!serviceWorker.includes('campus_portraits') || !serviceWorker.includes('campus_actions') || !serviceWorker.includes('daily_actions') || !serviceWorker.includes('photo_polaroid')) errors.push('新增人物资产未进入离线缓存');
for (const scene of SCENE_ORDER) if (!existsSync(new URL(`../public/assets/art/tiles_${scene}.png`, import.meta.url))) errors.push(`${scene} 瓦片图集缺失`);
if (errors.length) { console.error(errors.map((error) => `FAIL ${error}`).join('\n')); process.exit(1); }
console.log(`PASS 剧情: ${STORY_NODES.length} 个节点闭合、无死循环，7 个分支、3 个小游戏与 3 个结局均可达`);
console.log(`PASS 地图: ${Object.keys(SCENES).length} 张地图边界封闭，出生点/NPC/交互物合法且可达`);
console.log(`PASS 内容: ${Object.keys(MEMORIES).length} 张拍立得、6 颗流星、城市闲聊、人物姓名与 8 月 4 日配置一致`);
console.log('PASS 存档与资源: v2 校验、Canvas 立绘、校园表情、动作图、七套瓦片与离线缓存清单完整');
console.log('PASS 隐私与部署: 原图/预览均屏蔽，字体与静态资源使用相对路径，离线缓存已升级 v4');

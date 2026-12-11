import './ui/style.css';
import { SpriteLibrary, type SpriteAction } from './art/spriteLoader';
import type { Direction, Expression } from './art/characterArt';
import { AudioEngine } from './audio/audioEngine';
import { coupleConfig, FOLLOW_CHATS, MEMORIES, STAR_MEMORIES, type CharacterId, type MemoryId, type OutfitId } from './config/coupleConfig';
import { InputController } from './engine/input';
import { findPath, nearestWalkable } from './engine/pathfinding';
import { backgroundCacheSize, sceneBackground } from './scenes/backgrounds';
import { CITY_FLAGS, SAVE_FLAGS, SCENE_ORDER, SCENES, isTileWalkable, objectById, type InteractionId, type Point, type SceneId } from './scenes/definitions';
import { ENDINGS, STORY_BY_ID, type StoryNode } from './story/storyData';
import { loadPixelFont } from './ui/font';
import { gameLayout } from './ui/layout';

type GameMode = 'title' | 'explore' | 'dialogue' | 'cutscene' | 'minigame' | 'ending';
type EndingId = keyof typeof ENDINGS;
type MiniKind = 'headphones' | 'camera' | 'stars';
interface Actor extends Point { direction: Direction; walking: boolean }
interface Memory { id: MemoryId }
interface SaveData {
  version: 2;
  scene: SceneId;
  affection: number;
  flags: string[];
  memories: Memory[];
  photoMode: boolean;
  following: boolean;
  reunion: boolean;
  checkpoint?: string;
}
interface MiniState {
  kind: MiniKind;
  node: StoryNode;
  time: number;
  hits: number;
  misses: number;
  finished: boolean;
  star?: HTMLButtonElement;
  starTimer?: number;
  finishTimer?: number;
}
interface CutsceneState { kind: string; next: string; time: number; duration: number; stage: number }
interface SmokeApi {
  getState: () => { mode: GameMode; scene: SceneId; node?: string; typed?: number; affection: number; flags: string[]; ending?: EndingId };
  interact: (id: InteractionId) => void;
  advance: () => void;
  choose: (index: number) => void;
  completeMiniGame: (success?: boolean) => void;
  skipCutscene: () => void;
  startChapter: (scene: SceneId) => void;
}
interface QaApi {
  getState: () => {
    mode: GameMode; scene: SceneId; node?: string; typed: number; affection: number; flags: string[]; ending?: EndingId;
    player: Point; follower: Point; followEnabled: boolean; reunion: boolean; memories: number; catPets: number;
    miniKind?: MiniKind; miniHits: number; cutscene?: string; outfit: OutfitId; audio: AudioContextState | 'uninitialized';
    fontLoaded: boolean; offlineReady: boolean; cacheSize: number; viewport: { width: number; height: number; cameraX: number };
    lastChat: string; photoCard: boolean;
  };
}
declare global { interface Window { __0804?: SmokeApi; __0804_QA__?: QaApi } }

const TILE = 16;
const SAVE_KEY = 'love-pixel-0804-save-v2';
const LEGACY_SAVE_KEY = 'love-pixel-0804-save-v1';
const CHAPTER_NUMERALS = ['一', '二', '三', '四', '五', '六', '七'];
const FIREWORK_SHAPES = [
  ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  ['0', '0', '1', '0', '0', '0', '0'],
  ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  ['00', '00', '00', '00', '00', '00', '00'],
  ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000', '0000000'],
];
const PHOTO_CROPS: Record<MemoryId, Point> = { campus: { x: 126, y: 48 }, beijing: { x: 100, y: 0 }, tianjin: { x: 80, y: 0 }, qingdao: { x: 92, y: 0 }, xian: { x: 96, y: 0 }, station: { x: 90, y: 40 }, starlight: { x: 96, y: 20 } };
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}
function wrapCanvasText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const character of paragraph) {
      if (line && context.measureText(line + character).width > maxWidth) { lines.push(line); line = character; }
      else line += character;
    }
    lines.push(line);
  }
  return lines;
}
function parseSaveData(value: unknown): SaveData | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const data = value as Record<string, unknown>;
  if (data.version !== 1 && data.version !== 2) return undefined;
  const migratedScene = data.scene === 'coast' ? 'qingdao' : data.scene;
  if (typeof migratedScene !== 'string' || !Object.hasOwn(SCENES, migratedScene)) return undefined;
  const scene = migratedScene as SceneId;
  if (!Array.isArray(data.flags) || !data.flags.every((flag) => typeof flag === 'string')) return undefined;
  const oldFlags: Record<string, string> = { cafe: 'qingdao_cafe', shell: 'qingdao_shell', mail: 'qingdao_mail' };
  const flags = data.flags.map((flag) => oldFlags[flag] ?? flag);
  if (!flags.every((flag) => (SAVE_FLAGS as readonly string[]).includes(flag))) return undefined;
  if (!Array.isArray(data.memories) || data.memories.length > 7) return undefined;
  const memories: Memory[] = [];
  for (const memory of data.memories) {
    if (!memory || typeof memory !== 'object') return undefined;
    const oldId = (memory as { id?: unknown }).id;
    const id = oldId === 'coast' ? 'qingdao' : oldId;
    if (typeof id !== 'string' || !Object.hasOwn(MEMORIES, id) || memories.some((item) => item.id === id)) return undefined;
    memories.push({ id: id as MemoryId });
  }
  const rawAffection = Number(data.affection);
  const following = data.version === 2 && typeof data.following === 'boolean' ? data.following : Boolean(data.reunion) || ['beijing', 'tianjin', 'qingdao', 'xian', 'station', 'starlight'].includes(scene);
  if (data.checkpoint !== undefined && (typeof data.checkpoint !== 'string' || !Object.hasOwn(STORY_BY_ID, data.checkpoint) || STORY_BY_ID[data.checkpoint].scene !== scene)) return undefined;
  const checkpoint = typeof data.checkpoint === 'string' ? data.checkpoint : undefined;
  return {
    version: 2, scene,
    affection: Math.max(0, Math.min(100, Number.isFinite(rawAffection) ? rawAffection : 40)),
    flags: [...new Set(flags)], memories, photoMode: Boolean(data.photoMode), following, reunion: Boolean(data.reunion), checkpoint,
  };
}

class LovePixelGame {
  private canvas = $<HTMLCanvasElement>('game-canvas');
  private context = this.canvas.getContext('2d')!;
  private sprites = new SpriteLibrary();
  private audio = new AudioEngine();
  private input!: InputController;
  private scene = SCENES.campus;
  private player: Actor = { x: 104, y: 168, direction: 'down', walking: false };
  private follower: Actor = { x: 120, y: 168, direction: 'down', walking: false };
  private history: Point[] = [];
  private path: Point[] = [];
  private followerPath: Point[] = [];
  private pendingInteraction?: InteractionId;
  private lastPathAt = 0;
  private mode: GameMode = 'title';
  private currentNode?: StoryNode;
  private typedCharacters = 0;
  private typeAccumulator = 0;
  private affection = 40;
  private flags = new Set<string>();
  private memories: Memory[] = [];
  private photoMode = false;
  private reunion = false;
  private followEnabled = false;
  private ending?: EndingId;
  private endingPhotoMode = false;
  private mini?: MiniState;
  private cutscene?: CutsceneState;
  private lastTime = 0;
  private elapsed = 0;
  private historyAccumulator = 0;
  private footstepAccumulator = 0;
  private toastTimer = 0;
  private catPets = 0;
  private previousFocus?: HTMLElement;
  private blinkCountdown = 3;
  private blinkRemaining = 0;
  private mouthAccumulator = 0;
  private mouthOpen = false;
  private offlineReady = false;
  private sunsetAmount = 0;
  private fireworksStartedAt = -10;
  private reunionStartedAt = -10;
  private cameraX = 0;
  private chatIndices = new Map<SceneId, number>();
  private lastChat = '';
  private ripples: { x: number; y: number; age: number }[] = [];
  private floatingHearts: { x: number; y: number; life: number }[] = [];

  async init(): Promise<void> {
    this.context.imageSmoothingEnabled = false;
    await this.sprites.load();
    this.input = new InputController(document.body, { action: () => this.handleAction(), menu: () => this.openSettings(), gallery: () => this.openGallery(), mute: () => this.toggleMute() });
    this.bindUi();
    this.setMode('title');
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    document.addEventListener('visibilitychange', () => void this.audio.visibilityChanged(document.hidden));
    this.canvas.addEventListener('pointerdown', (event) => this.canvasPointer(event));
    this.canvas.addEventListener('pointermove', (event) => this.updateCanvasCursor(event));
    this.canvas.addEventListener('pointerleave', () => { this.canvas.style.cursor = 'default'; });
    if (this.readSave()) $('continue-button').classList.remove('hidden');
    this.updateHud();
    this.installSmokeApi();
    this.installQaApi();
    requestAnimationFrame((time) => this.loop(time));
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((registration) => {
        registration.addEventListener('updatefound', () => {
          registration.installing?.addEventListener('statechange', (event) => {
            const worker = event.target as ServiceWorker;
            if (worker.state === 'installed' && navigator.serviceWorker.controller) $('update-notice').classList.remove('hidden');
          });
        });
        return navigator.serviceWorker.ready;
      }).then(() => {
        this.offlineReady = true;
        $('offline-status').textContent = '离线资源已就绪，可添加到主屏幕后随时游玩';
        $('offline-status').classList.add('ready');
      }).catch(() => { $('offline-status').textContent = '离线资源尚未就绪，请联网刷新后再试'; });
    } else $('offline-status').textContent = '开发模式：部署 HTTPS 后启用离线安装';
  }

  private bindUi(): void {
    $('start-button').addEventListener('click', () => void this.startNew());
    $('continue-button').addEventListener('click', () => void this.continueSaved());
    $('chapters-button').addEventListener('click', () => this.openChapters());
    $('dialogue-next').addEventListener('click', () => this.advanceDialogue());
    $('dialogue').addEventListener('pointerdown', (event) => {
      if (!(event.target as HTMLElement).closest('button')) this.advanceDialogue();
    });
    $('cutscene').addEventListener('pointerdown', (event) => { event.preventDefault(); this.finishCutscene(); });
    $('sound-button').addEventListener('click', () => this.toggleMute());
    $('gallery-button').addEventListener('click', () => this.openGallery());
    $('settings-button').addEventListener('click', () => this.openSettings());
    $('update-button').addEventListener('click', () => window.location.reload());
    $('modal').addEventListener('pointerdown', (event) => { if (event.target === $('modal') && this.mode !== 'ending') this.closeModal(); });
  }

  private setMode(mode: GameMode): void {
    this.mode = mode;
    document.body.dataset.mode = mode;
    if (mode !== 'explore') this.input?.clear();
  }

  private resetProgress(): void {
    this.affection = 40;
    this.flags.clear();
    this.memories = [];
    this.reunion = false;
    this.followEnabled = false;
    this.catPets = 0;
    this.ending = undefined;
    this.currentNode = undefined;
    this.mini = undefined;
    this.cutscene = undefined;
    this.lastChat = '';
    this.chatIndices.clear();
    this.fireworksStartedAt = -10;
    this.reunionStartedAt = -10;
    this.endingPhotoMode = this.photoMode;
  }

  private async startNew(): Promise<void> {
    await this.audio.unlock();
    this.resetProgress();
    $('title-screen').classList.add('hidden');
    $('modal').classList.add('hidden');
    this.changeScene('campus');
    this.setMode('explore');
    this.updateHud();
    this.save();
    this.toast('先在校园逛逛，再去林荫道找小杨');
  }

  private async continueSaved(): Promise<void> {
    const save = this.readSave(); if (!save) return;
    await this.audio.unlock();
    this.affection = save.affection;
    this.flags = new Set(save.flags);
    this.memories = save.memories;
    this.photoMode = save.photoMode;
    this.endingPhotoMode = save.photoMode;
    this.reunion = save.reunion;
    this.followEnabled = save.following;
    $('title-screen').classList.add('hidden');
    this.changeScene(save.scene);
    if (save.checkpoint) this.presentNode(STORY_BY_ID[save.checkpoint]);
    else { this.setMode('explore'); this.updateHud(); this.toast('欢迎回来，回忆从这里继续'); }
    this.save();
  }

  private changeScene(sceneId: SceneId): void {
    this.scene = SCENES[sceneId];
    const spawn = this.scene.spawn;
    this.player = { x: spawn.x * TILE + 8, y: spawn.y * TILE + 8, direction: 'down', walking: false };
    this.follower = { x: this.player.x + 16, y: this.player.y, direction: 'down', walking: false };
    this.history = []; this.path = []; this.followerPath = []; this.pendingInteraction = undefined;
    this.currentNode = undefined;
    this.sunsetAmount = 0;
    this.cameraX = this.cameraTarget();
    this.audio.setScene(sceneId);
    this.resizeCanvas();
    this.updateHud();
  }

  private goToNode(id: string): void {
    const node = Object.hasOwn(STORY_BY_ID, id) ? STORY_BY_ID[id] : undefined;
    if (!node) throw new Error(`Unknown story node: ${id}`);
    if (node.scene !== this.scene.id) {
      this.changeScene(node.scene);
      this.currentNode = node;
      this.runCutscene(node.scene, id);
      return;
    }
    this.presentNode(node);
  }

  private presentNode(node: StoryNode): void {
    this.currentNode = node;
    this.path = [];
    if (node.id === 'beijing_start') this.followEnabled = true;
    if (node.id === 'station_reunion') this.unlockReunion();
    if (node.id === 'beijing_depart') this.addMemory('beijing');
    if (node.id === 'tianjin_depart') this.addMemory('tianjin');
    if (node.id === 'xian_depart') this.addMemory('xian');
    if (node.id === 'starlight_wish_intro') this.stageStarCouple();
    if (node.ending) { this.showEnding(node.ending); return; }
    if (node.minigame) { this.startMiniGame(node); return; }
    this.setMode('dialogue');
    this.typedCharacters = 0; this.typeAccumulator = 0; this.mouthAccumulator = 0; this.mouthOpen = false;
    $('dialogue-text').textContent = '';
    $('dialogue-choices').replaceChildren();
    $('dialogue-next').classList.remove('hidden');
    $('speaker').textContent = node.speaker === 'narrator' ? '08 · 04' : coupleConfig.characters[node.speaker].name;
    const portrait = $<HTMLCanvasElement>('dialogue-portrait');
    portrait.classList.toggle('hidden', node.speaker === 'narrator');
    if (node.speaker !== 'narrator') {
      portrait.setAttribute('aria-label', `${coupleConfig.characters[node.speaker].name}的像素立绘`);
      this.setDialoguePortrait(node.speaker, node.expression ?? 'normal');
    }
    $('dialogue').classList.toggle('narrator', node.speaker === 'narrator');
    $('dialogue').classList.remove('hidden');
    this.updateHud();
    this.save();
  }

  private setDialoguePortrait(character: CharacterId, expression: Expression, blink = false, talking = false): void {
    const canvas = $<HTMLCanvasElement>('dialogue-portrait');
    const context = canvas.getContext('2d')!;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, 64, 64);
    const outfit: OutfitId = this.scene.id === 'campus' ? 'campus' : 'daily';
    this.sprites.drawPortrait(context, character, expression, 0, 0, 64, outfit, this.photoMode);
    if (this.photoMode) return;
    if (blink && expression !== 'happy') {
      const female = character === 'xiaoyang';
      const eyeY = female ? 30 : 31;
      const positions = female ? [21, 36] : [21, 37];
      context.fillStyle = coupleConfig.characters[character].skin[1];
      for (const x of positions) context.fillRect(x - 1, eyeY - 1, 8, 7);
      context.fillStyle = '#493441';
      for (const x of positions) { context.fillRect(x, eyeY + 2, 5, 1); context.fillRect(x + 1, eyeY + 1, 1, 1); context.fillRect(x + 3, eyeY + 1, 1, 1); }
    }
    if (talking && !['happy', 'surprised'].includes(expression)) {
      context.fillStyle = coupleConfig.characters[character].skin[1]; context.fillRect(28, 38, 10, 6);
      context.fillStyle = '#a86d72'; context.fillRect(30, 39, 6, 3);
      context.fillStyle = '#744652'; context.fillRect(31, 40, 4, 2);
    }
  }

  private advanceDialogue(): void {
    if (this.mode !== 'dialogue' || !this.currentNode) return;
    if (this.typedCharacters < this.currentNode.text.length) {
      this.typedCharacters = this.currentNode.text.length;
      $('dialogue-text').textContent = this.currentNode.text;
      this.renderChoices();
      return;
    }
    if (this.currentNode.choices) return;
    if (this.currentNode.dynamicNext) { this.finishGame(); return; }
    if (this.currentNode.next) this.goToNode(this.currentNode.next);
    else this.closeDialogue();
  }

  private closeDialogue(): void {
    $('dialogue').classList.add('hidden');
    this.currentNode = undefined;
    this.setMode('explore');
    this.updateHud();
    this.save();
  }

  private renderChoices(): void {
    if (!this.currentNode?.choices || this.typedCharacters < this.currentNode.text.length) return;
    $('dialogue-choices').replaceChildren();
    this.currentNode.choices.forEach((choice, index) => {
      const button = document.createElement('button');
      button.textContent = choice.text;
      button.dataset.choice = String(index);
      button.addEventListener('click', () => this.choose(index));
      $('dialogue-choices').append(button);
    });
    $('dialogue-next').classList.add('hidden');
  }

  private choose(index: number): void {
    const choice = this.currentNode?.choices?.[index];
    if (!choice || this.typedCharacters < this.currentNode!.text.length) return;
    this.addAffection(choice.affection);
    this.audio.sfx('heart');
    this.goToNode(choice.next);
  }

  private handleAction(): void {
    if (!$('modal').classList.contains('hidden')) return;
    if (this.mode === 'dialogue') this.advanceDialogue();
    else if (this.mode === 'cutscene') this.finishCutscene();
    else if (this.mode === 'minigame') this.miniAction();
    else if (this.mode === 'explore') this.interactNearest();
  }

  private interactionPosition(id: InteractionId): Point | undefined {
    if (id === 'xiaoyang') {
      if (this.followEnabled && (this.scene.id !== 'station' || this.reunion)) return { x: this.follower.x, y: this.follower.y };
      return { x: this.scene.npc.x * TILE + 8, y: this.scene.npc.y * TILE + 8 };
    }
    const object = objectById(this.scene, id);
    return object ? { x: object.x * TILE + 8, y: object.y * TILE + 8 } : undefined;
  }

  private hitInteraction(x: number, y: number): InteractionId | undefined {
    const hits = this.scene.objects.filter((object) => this.isObjectActive(object.id)).flatMap((object) => {
      const position = this.interactionPosition(object.id)!;
      const hit = object.id === 'xiaoyang'
        ? Math.abs(x - position.x) <= 14 && y >= position.y - 32 && y <= position.y + 4
        : Math.abs(x - position.x) <= 20 && Math.abs(y - position.y) <= 24;
      return hit ? [{ id: object.id, distance: Math.hypot(x - position.x, y - position.y) }] : [];
    });
    return hits.sort((a, b) => a.distance - b.distance)[0]?.id;
  }

  private interactNearest(): void {
    let nearest: { id: InteractionId; distance: number } | undefined;
    for (const object of this.scene.objects) {
      if (!this.isObjectActive(object.id)) continue;
      const position = this.interactionPosition(object.id)!;
      const distance = Math.hypot(this.player.x - position.x, this.player.y - position.y);
      const range = object.id === 'xiaoyang' ? 46 : 34;
      if (distance < range && (!nearest || distance < nearest.distance)) nearest = { id: object.id, distance };
    }
    if (nearest) this.interact(nearest.id);
    else this.toast('走近带跳动标记的位置，或点小杨贴贴');
  }

  private interact(id: InteractionId): void {
    if (this.mode !== 'explore' || !this.isObjectActive(id)) return;
    if (id === 'xiaoyang') {
      if (this.scene.id === 'campus' && !this.flags.has('campusMet')) {
        this.flags.add('campusMet');
        this.goToNode('campus_start');
      } else this.followChat();
    } else if (id === 'vending') {
      if (!this.flags.has('soda')) { this.flags.add('soda'); this.addAffection(3); this.toast('冰汽水入手：瓶盖里像藏了一个夏天'); this.audio.sfx('success'); }
      else this.toast('汽水喝完了，甜味还留着');
    } else if (id === 'cat') {
      this.catPets += 1; this.audio.sfx('cat');
      if (this.catPets >= 3 && !this.flags.has('cat')) { this.flags.add('cat'); this.addAffection(3); this.toast('橘猫翻出了肚皮：隐藏回忆已收集'); }
      else this.toast(`橘猫眯起眼睛，尾巴轻轻摇晃（${Math.min(this.catPets, 3)}/3）`);
    } else if (id === 'blackboard') {
      this.flags.add('blackboard'); this.toast('毕业快乐 · 08·04：下一页，写我们想去的远方');
    } else if ((CITY_FLAGS as readonly string[]).includes(id)) {
      if (this.flags.has(id)) { this.toast('这里的回忆已经收好啦，点小杨还能聊几句'); return; }
      const requirements: Partial<Record<InteractionId, InteractionId[]>> = { beijing_wall: ['beijing_snack', 'beijing_tree'], tianjin_wheel: ['tianjin_food', 'tianjin_music'], xian_wall: ['xian_food', 'xian_lantern'] };
      const remaining = (requirements[id] ?? []).filter((flag) => !this.flags.has(flag));
      if (remaining.length) { this.toast('别急，先和小杨把这座城市的其他回忆收好'); return; }
      this.flags.add(id);
      this.addAffection(1);
      this.goToNode(id === 'qingdao_cafe' ? 'qingdao_cafe_start' : `${id}_1`);
    } else if (id === 'photo') {
      if (['qingdao_cafe', 'qingdao_shell', 'qingdao_mail'].every((flag) => this.flags.has(flag))) this.goToNode('qingdao_photo_intro_1');
      else this.toast(`还差 ${['qingdao_cafe', 'qingdao_shell', 'qingdao_mail'].filter((flag) => !this.flags.has(flag)).length} 份海滨记忆`);
    } else if (id === 'arrival') {
      if (!this.reunion) this.runCutscene('train', 'station_train_1');
      else this.toast('列车已经到站，身边的人就在身边');
    } else if (id === 'schedule') this.toast('0804 次 · 奔向小杨 · 预计准点到达');
    else if (id === 'wish') {
      if (this.memories.some((memory) => memory.id === 'starlight')) this.toast('六颗流星的愿望，都已经收好了');
      else this.goToNode('starlight_wish_intro');
    } else if (id === 'telescope') {
      this.flags.add('telescope'); this.toast('镜头里有两颗很亮的星星，像在一起赶路');
    }
    this.updateHud();
    this.save();
  }

  private followChat(): void {
    if (this.scene.id === 'campus') { this.toast('小杨：毕业以后的每一站，都要记得叫我呀。'); this.audio.sfx('heart'); return; }
    if (this.scene.id === 'station' && !this.reunion) return;
    const chats = FOLLOW_CHATS[this.scene.id];
    const index = this.chatIndices.get(this.scene.id) ?? 0;
    this.lastChat = chats[index % chats.length];
    this.chatIndices.set(this.scene.id, index + 1);
    this.toast(`小杨：${this.lastChat}`);
    this.audio.sfx('heart');
    if (this.floatingHearts.length < 12) this.floatingHearts.push({ x: this.follower.x, y: this.follower.y - 36, life: 0 });
  }

  private isObjectActive(id: InteractionId): boolean {
    if (!this.scene.objects.some((object) => object.id === id)) return false;
    if (id === 'xiaoyang') return this.scene.id === 'campus' || (this.scene.id === 'station' ? this.reunion : this.followEnabled);
    return true;
  }

  private runCutscene(kind: string, next: string): void {
    this.setMode('cutscene');
    $('dialogue').classList.add('hidden');
    this.cutscene = { kind, next, time: 0, duration: kind === 'train' ? 3.6 : kind === 'station' ? 7.2 : 2.2, stage: -1 };
    const cutscene = $('cutscene');
    cutscene.className = `overlay${kind === 'train' ? ' train-mode' : ''}`;
    if (kind === 'station') {
      cutscene.innerHTML = `<div><div class="dual-city">
        <div class="city-window"><b>小涛 · 深夜的台灯</b><canvas width="48" height="64" data-city-character="xiaotao"></canvas><div class="city-chat"><span class="chat-line" style="--delay:.3s">“今天忙了一天，辛苦啦。”</span><span class="chat-line" style="--delay:1.5s">“想到很快能见你，就有力气了。”</span></div></div>
        <div class="city-window"><b>小杨 · 城市的窗台</b><canvas width="48" height="64" data-city-character="xiaoyang"></canvas><div class="city-chat"><span class="chat-line" style="--delay:.9s">“我们都在悄悄变优秀呀。”</span><span class="chat-line" style="--delay:2.1s">“8 月 4 日，站台见。”</span></div></div>
      </div><div class="calendar-page">8 月 1 日</div></div><p>毕业后各自奋斗 · 也一直是彼此的底气 · 点击继续</p>`;
      cutscene.querySelectorAll<HTMLCanvasElement>('[data-city-character]').forEach((canvas) => {
        const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = false;
        this.sprites.drawAction(context, canvas.dataset.cityCharacter as CharacterId, 'daily', 'sit', 24, 62, 2);
      });
    } else if (kind === 'train') {
      cutscene.innerHTML = '<div class="train-banner"><span>0804 次</span><strong>奔向小杨</strong></div><p>列车正在进站</p>';
      this.audio.sfx('train');
    } else {
      const scene = SCENES[kind as SceneId];
      cutscene.innerHTML = `<div class="travel-card">${scene.location}<span>${scene.title} · 把这一段回忆好好收藏</span></div>`;
    }
    this.save();
  }

  private finishCutscene(): void {
    if (!this.cutscene) return;
    const { next, kind } = this.cutscene;
    this.cutscene = undefined;
    $('cutscene').classList.add('hidden');
    $('cutscene').classList.remove('train-mode');
    if (kind === 'train') this.reunionStartedAt = this.elapsed;
    this.presentNode(STORY_BY_ID[next]);
  }

  private startMiniGame(node: StoryNode): void {
    this.setMode('minigame');
    $('dialogue').classList.add('hidden');
    this.mini = { kind: node.minigame!, node, time: 0, hits: 0, misses: 0, finished: false };
    const overlay = $('minigame');
    overlay.classList.remove('hidden');
    if (node.minigame === 'headphones') {
      overlay.innerHTML = '<div class="mini-card"><p class="eyebrow">同频心跳</p><h2>分享同一副耳机</h2><p>光标进入心形区域时轻点，完成三次同频</p><div class="rhythm-track"><div class="rhythm-target">♥</div><div id="rhythm-marker"></div></div><div id="mini-progress">♡ ♡ ♡</div><button id="mini-action" class="primary-button">轻点节拍</button><p id="mini-caption">失误也没关系，三次尝试后歌还会继续</p></div>';
    } else if (node.minigame === 'camera') {
      overlay.innerHTML = '<div class="mini-card camera-card"><p class="eyebrow">青岛旅行</p><h2>咔嚓！橘子海拍立得</h2><div class="viewfinder"><canvas id="camera-canvas" width="240" height="144"></canvas><div id="focus-frame"></div></div><p id="mini-caption">取景框居中时按下快门，留住最亮的微笑</p><button id="mini-action" class="primary-button">按下快门</button></div>';
    } else {
      overlay.innerHTML = '<div class="mini-card stars-card"><p class="eyebrow">8 月 4 日</p><h2>接住六颗许愿流星</h2><div id="star-field"></div><div id="mini-progress">0 / 6</div><p id="mini-caption">点击划过的流星，也可以用空格接住</p></div>';
      this.spawnStar();
    }
    $('mini-action')?.addEventListener('click', () => this.miniAction());
    this.save();
  }

  private miniAction(): void {
    const mini = this.mini;
    if (!mini || mini.finished) return;
    if (mini.kind === 'headphones') {
      const centered = Math.abs(Math.sin(mini.time * 2.1)) < 0.48;
      if (centered) { mini.hits += 1; this.audio.sfx('heart'); $('mini-caption').textContent = '同频成功，心跳和旋律刚好重合'; }
      else { mini.misses += 1; $('mini-caption').textContent = '差一点点，小杨笑着把耳机又递近了些'; }
      $('mini-progress').textContent = `${'♥ '.repeat(mini.hits)}${'♡ '.repeat(Math.max(0, 3 - mini.hits))}`;
      if (mini.hits + mini.misses >= 3) this.finishMiniGame();
    } else if (mini.kind === 'camera') {
      mini.hits = Math.abs(Math.sin(mini.time * 1.3)) < 0.5 ? 2 : 1;
      this.audio.sfx('camera');
      $('minigame').classList.add('camera-flash');
      mini.finishTimer = window.setTimeout(() => { $('minigame').classList.remove('camera-flash'); this.finishMiniGame(); }, 180);
    } else this.catchStar();
  }

  private spawnStar(): void {
    const mini = this.mini;
    if (!mini || mini.kind !== 'stars' || mini.star || mini.finished) return;
    const star = document.createElement('button');
    star.className = 'meteor'; star.setAttribute('aria-label', '接住流星'); star.textContent = '★';
    star.style.left = `${8 + Math.random() * 64}%`; star.style.top = `${8 + Math.random() * 45}%`;
    star.addEventListener('pointerdown', (event) => { event.preventDefault(); this.catchStar(); });
    $('star-field').append(star); mini.star = star;
    mini.starTimer = window.setTimeout(() => {
      if (this.mini === mini && mini.star === star) { star.remove(); mini.star = undefined; }
    }, 2400);
  }

  private catchStar(): void {
    const mini = this.mini;
    if (!mini || mini.kind !== 'stars' || !mini.star || mini.finished) return;
    window.clearTimeout(mini.starTimer);
    mini.star.remove(); mini.star = undefined; mini.hits += 1;
    this.audio.sfx('star');
    $('mini-progress').textContent = `${mini.hits} / 6`;
    $('mini-caption').textContent = STAR_MEMORIES[mini.hits - 1];
    if (mini.hits >= 6) this.finishMiniGame();
    else this.spawnStar();
  }

  private finishMiniGame(): void {
    const mini = this.mini;
    if (!mini || mini.finished) return;
    mini.finished = true;
    window.clearTimeout(mini.starTimer); window.clearTimeout(mini.finishTimer);
    mini.star?.remove();
    const node = mini.node;
    $('minigame').classList.add('hidden'); $('minigame').classList.remove('camera-flash'); $('minigame').replaceChildren();
    if (node.minigame === 'headphones') { this.addAffection(mini.hits >= 2 ? 3 : 0); this.addMemory('campus'); }
    else if (node.minigame === 'camera') { this.addAffection(mini.hits === 2 ? 3 : 0); this.addMemory('qingdao'); }
    else {
      this.addAffection(4); this.addMemory('starlight');
      this.fireworksStartedAt = this.elapsed; this.audio.sfx('firework');
    }
    this.mini = undefined;
    if (node.next) this.goToNode(node.next);
  }

  private addMemory(id: MemoryId): void {
    if (this.memories.some((memory) => memory.id === id)) return;
    this.memories.push({ id });
    this.audio.sfx('success');
    this.toast(`解锁拍立得《${MEMORIES[id].title}》`);
  }

  private unlockReunion(): void {
    if (this.reunion) return;
    this.reunion = true; this.followEnabled = true;
    this.addMemory('station');
  }

  private addAffection(amount: number): void { this.affection = Math.min(100, this.affection + amount); this.updateHud(); }

  private finishGame(): void {
    const hiddenReady = this.affection >= 95 && ['soda', 'cat', ...CITY_FLAGS].every((flag) => this.flags.has(flag)) && this.memories.length === 7;
    this.goToNode(`ending_${hiddenReady ? 'hidden' : this.affection >= 70 ? 'true' : 'sweet'}`);
  }

  private showEnding(id: EndingId): void {
    this.ending = id;
    this.currentNode = STORY_BY_ID[`ending_${id}`];
    this.setMode('ending');
    $('dialogue').classList.add('hidden');
    this.save();
    this.audio.sfx('firework');
    const dataUrl = this.renderPolaroid(id);
    this.openModal(`<div class="ending-content"><p class="eyebrow">${ENDINGS[id].badge}</p><h2>${ENDINGS[id].title}</h2>
      <img id="ending-polaroid" src="${dataUrl}" alt="8 月 4 日纪念拍立得，可长按保存" />
      <div class="ending-actions"><button id="ending-card-mode" class="secondary-button">切换为${this.endingPhotoMode ? '手绘像素' : '真人像素照'}版纪念卡</button>
      <a class="primary-button" href="${dataUrl}" download="我们的08月4日.png">保存纪念拍立得</a>
      <button id="ending-gallery" class="secondary-button">回看回忆相册</button><button id="ending-replay" class="text-button">从第一章再玩一次</button></div>
      <p class="save-hint">750×1050 高清 PNG · iPhone / iPad 可长按图片保存</p></div>`, true);
    $('ending-card-mode').addEventListener('click', () => { this.endingPhotoMode = !this.endingPhotoMode; this.showEnding(id); });
    $('ending-gallery').addEventListener('click', () => this.openGallery());
    $('ending-replay').addEventListener('click', () => { this.closeModal(true); $('title-screen').classList.remove('hidden'); this.setMode('title'); });
  }

  private renderPolaroid(id: EndingId): string {
    const canvas = document.createElement('canvas'); canvas.width = 750; canvas.height = 1050;
    const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = false;
    context.fillStyle = '#f8ead5'; context.fillRect(0, 0, 750, 1050);
    for (let index = 0; index < 150; index += 1) { context.fillStyle = index % 2 ? 'rgba(119,83,75,.035)' : 'rgba(255,255,255,.12)'; context.fillRect((index * 61) % 750, (index * 97) % 1050, 3, 3); }
    context.fillStyle = 'rgba(244,200,122,.62)'; context.fillRect(280, 12, 190, 34);
    context.fillStyle = '#2c2333'; context.fillRect(30, 30, 690, 510);
    context.drawImage(sceneBackground('starlight'), 38, 38, 674, 486);
    for (let index = 0; index < 48; index += 1) { const x = 50 + (index * 83) % 640; const y = 50 + (index * 47) % 210; context.fillStyle = index % 4 === 0 ? '#f4c87a' : '#fff7e9'; context.fillRect(x, y, index % 3 === 0 ? 4 : 2, index % 3 === 0 ? 4 : 2); }
    if (this.endingPhotoMode) {
      context.drawImage(this.sprites.photoPolaroid('xiaotao'), 104, 126, 240, 270);
      context.drawImage(this.sprites.photoPolaroid('xiaoyang'), 406, 126, 240, 270);
      context.fillStyle = '#f8ead5'; context.font = '25px FusionPixel, monospace'; context.textAlign = 'center';
      context.fillText('小涛', 224, 434); context.fillText('小杨', 526, 434);
    } else {
      this.sprites.drawAction(context, 'xiaotao', 'daily', 'heart', 244, 440, 6);
      this.sprites.drawAction(context, 'xiaoyang', 'daily', 'heart', 506, 440, 6);
    }
    context.fillStyle = '#e98394'; context.font = '68px FusionPixel, monospace'; context.textAlign = 'center'; context.fillText('♥', 375, 348);
    context.fillStyle = '#f4c87a'; context.font = '42px FusionPixel, monospace'; context.fillText('08 · 04', 375, 490);
    context.textAlign = 'left'; context.fillStyle = '#493441'; context.font = '34px FusionPixel, monospace'; context.fillText('小涛  &  小杨', 60, 610);
    context.fillStyle = '#8e515c'; context.font = '22px FusionPixel, monospace'; context.fillText(ENDINGS[id].badge, 60, 656);
    context.fillStyle = '#493441'; context.font = '25px FusionPixel, monospace';
    wrapCanvasText(context, ENDINGS[id].letter, 626).forEach((line, index) => context.fillText(line, 60, 710 + index * 37));
    context.fillStyle = '#e98394'; context.font = '26px FusionPixel, monospace'; context.fillText(`好感度 ${'♥'.repeat(Math.max(1, Math.round(this.affection / 20)))}`, 60, 1000);
    context.textAlign = 'right'; context.fillStyle = '#77534b'; context.fillText('我们的像素物语', 690, 1000);
    return canvas.toDataURL('image/png');
  }

  private renderMemoryPhoto(memory: Memory): string {
    const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 144;
    const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = false;
    const crop = PHOTO_CROPS[memory.id];
    context.drawImage(sceneBackground(memory.id), crop.x, crop.y, 192, 112, 0, 0, 240, 140);
    const outfit: OutfitId = memory.id === 'campus' ? 'campus' : 'daily';
    this.sprites.drawAction(context, 'xiaotao', outfit, memory.id === 'qingdao' ? 'camera' : memory.id === 'station' ? 'gift' : 'heart', 92, 134, 2);
    this.sprites.drawAction(context, 'xiaoyang', outfit, 'heart', 150, 134, 2);
    context.fillStyle = '#ffc1c7'; context.fillRect(118, 60, 5, 5); context.fillRect(123, 60, 5, 5); context.fillRect(120, 65, 6, 5); context.fillRect(122, 70, 2, 2);
    return canvas.toDataURL('image/png');
  }

  private openGallery(): void {
    if (this.mode === 'title') return;
    const cards = this.memories.length ? this.memories.map((memory) => {
      const data = MEMORIES[memory.id];
      return `<article class="memory-card" style="--memory-color:${data.color}"><button class="memory-image" data-memory="${memory.id}" aria-label="放大查看${escapeHtml(data.title)}"><img src="${this.renderMemoryPhoto(memory)}" alt="${escapeHtml(data.title)}的像素回忆" /></button><h3>${escapeHtml(data.title)}</h3><p>${escapeHtml(data.detail)}</p></article>`;
    }).join('') : '<p class="empty-state">第一张拍立得，正藏在校园的旋律里。</p>';
    this.openModal(`<p class="eyebrow">回忆收藏</p><h2>我们的回忆相册</h2><div class="memory-grid">${cards}</div><p class="save-hint">已收集 ${this.memories.length} / 7 张拍立得 · 点击照片可放大</p><button id="gallery-close" class="secondary-button">合上相册</button>`);
    document.querySelectorAll<HTMLButtonElement>('[data-memory]').forEach((button) => button.addEventListener('click', () => this.openMemory(button.dataset.memory as MemoryId)));
    $('gallery-close').addEventListener('click', () => { if (this.mode === 'ending' && this.ending) this.showEnding(this.ending); else this.closeModal(); });
  }

  private openMemory(id: MemoryId): void {
    const data = MEMORIES[id];
    this.openModal(`<p class="eyebrow">08 · 04 回忆特写</p><h2>${escapeHtml(data.title)}</h2><img class="memory-large" src="${this.renderMemoryPhoto({ id })}" alt="${escapeHtml(data.title)}大图" /><p>${escapeHtml(data.detail)}</p><button id="memory-back" class="secondary-button">返回七站相册</button>`);
    $('memory-back').addEventListener('click', () => this.openGallery());
  }

  private openSettings(): void {
    if (this.mode === 'title') return;
    const saveCode = this.makeSaveCode();
    this.openModal(`<p class="eyebrow">游戏设置</p><h2>设置与跨设备存档</h2>
      <div class="settings-row"><span>对话头像</span><button id="portrait-toggle" class="secondary-button">${this.photoMode ? '真人像素滤镜' : '精致手绘立绘'}</button></div>
      <div class="settings-row"><span>触控按键</span><button id="touch-toggle" class="secondary-button">切换显示模式</button></div>
      <label class="save-code-label" for="save-code">存档码（复制到另一台设备即可同步）</label><textarea id="save-code" rows="4">${saveCode}</textarea>
      <div class="settings-actions"><button id="copy-save" class="secondary-button">复制存档码</button><button id="import-save" class="secondary-button">导入存档码</button></div>
      <p class="save-hint">存档只包含剧情进度与设置，不包含真人原图。</p><button class="primary-button" data-close>回到游戏</button>`);
    $('portrait-toggle').addEventListener('click', () => {
      this.photoMode = !this.photoMode;
      $('portrait-toggle').textContent = this.photoMode ? '真人像素滤镜' : '精致手绘立绘';
      if (this.currentNode?.speaker && this.currentNode.speaker !== 'narrator') this.setDialoguePortrait(this.currentNode.speaker, this.currentNode.expression ?? 'normal');
      this.save();
    });
    $('touch-toggle').addEventListener('click', () => { document.body.classList.toggle('force-touch'); this.resizeCanvas(); });
    $('copy-save').addEventListener('click', () => void this.copySaveCode());
    $('import-save').addEventListener('click', () => this.importSaveCode());
  }

  private openChapters(): void {
    const buttons = SCENE_ORDER.map((id) => `<button data-chapter="${id}">第${CHAPTER_NUMERALS[SCENES[id].chapter - 1]}章 · ${SCENES[id].title}<br /><small>${SCENES[id].location}</small></button>`).join('');
    this.openModal(`<p class="eyebrow">七站回忆</p><h2>章节快捷选择</h2><p>从喜欢的回忆开始，不会覆盖其他设备上的存档。</p><div class="chapter-grid">${buttons}</div><button class="text-button" data-close>返回</button>`);
    document.querySelectorAll<HTMLButtonElement>('[data-chapter]').forEach((button) => button.addEventListener('click', () => void this.startChapter(button.dataset.chapter as SceneId)));
  }

  private async startChapter(scene: SceneId): Promise<void> {
    await this.audio.unlock();
    this.resetProgress(); this.closeModal(true); $('title-screen').classList.add('hidden');
    const index = SCENE_ORDER.indexOf(scene);
    this.affection = index ? 70 : 40;
    if (index) this.flags.add('campusMet');
    if (index >= 5) for (const flag of CITY_FLAGS) this.flags.add(flag);
    this.memories = SCENE_ORDER.slice(0, index).map((id) => ({ id }));
    this.followEnabled = index >= 1;
    this.reunion = scene === 'starlight';
    this.changeScene(scene);
    if (scene === 'campus') { this.setMode('explore'); this.updateHud(); this.save(); }
    else this.presentNode(STORY_BY_ID[`${scene}_start`]);
  }

  private openModal(content: string, ending = false): void {
    this.previousFocus = document.activeElement as HTMLElement;
    $('modal-card').innerHTML = content;
    $('modal').classList.remove('hidden'); $('modal').classList.toggle('ending-modal', ending);
    $('modal-card').querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => this.closeModal()));
    this.input.clear();
  }

  private closeModal(force = false): void {
    if (this.mode === 'ending' && !force) return;
    $('modal').classList.add('hidden'); $('modal').classList.remove('ending-modal'); this.previousFocus?.focus();
  }

  private toggleMute(): void {
    const muted = this.audio.toggleMute();
    $('sound-button').textContent = muted ? '×' : '♫';
    this.toast(muted ? '配乐已静音' : '配乐已恢复');
  }

  private objective(): string {
    if (this.scene.id === 'campus') return this.flags.has('campusMet') ? '跟着耳机节拍，收藏毕业回忆' : '可买汽水、摸橘猫 3 次，再去林荫道找小杨';
    if (this.scene.id === 'qingdao') {
      const remaining = ['qingdao_cafe', 'qingdao_shell', 'qingdao_mail'].filter((flag) => !this.flags.has(flag)).length;
      return remaining ? `收集青岛旅行记忆，还差 ${remaining} 份` : '去青岛栈桥拍下橘子海合照';
    }
    if (this.scene.id === 'station') return this.reunion ? '和小杨一起，前往 8 月 4 日的星河' : '去班次牌旁迎接 0804 次列车';
    if (this.scene.id === 'starlight') return this.memories.some((memory) => memory.id === 'starlight') ? '愿望已经收好，听听彼此的心里话' : '去露台中央，接住 6 颗许愿流星';
    const required = this.scene.objects.filter((object) => (CITY_FLAGS as readonly string[]).includes(object.id));
    const remaining = required.filter((object) => !this.flags.has(object.id)).length;
    return remaining ? `和同行的小杨探索城市，还剩 ${remaining} 处回忆` : '这座城市的回忆已收好，准备出发';
  }

  private updateHud(): void {
    $('chapter-label').textContent = `第${CHAPTER_NUMERALS[this.scene.chapter - 1]}章 · ${this.scene.title}`;
    $('affection').textContent = `♥ ${this.affection}`;
    $('objective').textContent = this.objective();
    $('touch-objective').textContent = this.followEnabled ? '点击地面移动 · 点小杨贴贴' : '点击地面也能移动';
  }

  private toast(message: string): void {
    $('toast').textContent = message; $('toast').classList.add('visible'); this.toastTimer = 3.2;
  }

  private canvasPoint(event: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * this.canvas.width / rect.width + Math.floor(this.cameraX), y: (event.clientY - rect.top) * this.canvas.height / rect.height };
  }

  private updateCanvasCursor(event: PointerEvent): void {
    if (this.mode !== 'explore') { this.canvas.style.cursor = 'default'; return; }
    const point = this.canvasPoint(event);
    this.canvas.style.cursor = this.hitInteraction(point.x, point.y) ? 'pointer' : 'crosshair';
  }

  private canvasPointer(event: PointerEvent): void {
    if (this.mode !== 'explore') return;
    const now = performance.now(); if (now - this.lastPathAt < 90) return;
    this.lastPathAt = now;
    const point = this.canvasPoint(event);
    const clicked = this.hitInteraction(point.x, point.y);
    const clickedPosition = clicked ? this.interactionPosition(clicked) : undefined;
    const requested = clicked === 'xiaoyang' && clickedPosition ? { x: Math.floor(clickedPosition.x / TILE), y: Math.floor(clickedPosition.y / TILE) } : { x: Math.floor(point.x / TILE), y: Math.floor(point.y / TILE) };
    const tile = nearestWalkable(this.scene, requested);
    this.path = findPath(this.scene, { x: Math.floor(this.player.x / TILE), y: Math.floor(this.player.y / TILE) }, tile);
    this.pendingInteraction = clicked;
    this.ripples.push({ x: tile.x * TILE + 8, y: tile.y * TILE + 8, age: 0 });
    if (this.ripples.length > 5) this.ripples.shift();
    if (!this.path.length && Math.hypot(this.player.x - point.x, this.player.y - point.y) > 32 && !this.pendingInteraction) this.toast('这里走不过去，试试旁边的路');
  }

  private update(dt: number): void {
    this.elapsed += dt;
    const sunsetTarget = this.scene.id === 'qingdao' && ['qingdao_cafe', 'qingdao_shell', 'qingdao_mail'].every((flag) => this.flags.has(flag)) ? 1 : 0;
    this.sunsetAmount += (sunsetTarget - this.sunsetAmount) * Math.min(1, dt * 1.4);
    this.cameraX += (this.cameraTarget() - this.cameraX) * Math.min(1, dt * 8);
    this.ripples.forEach((ripple) => { ripple.age += dt; }); this.ripples = this.ripples.filter((ripple) => ripple.age < 0.65);
    this.floatingHearts.forEach((heart) => { heart.life += dt; }); this.floatingHearts = this.floatingHearts.filter((heart) => heart.life < 1.4);
    if (this.toastTimer > 0) { this.toastTimer -= dt; if (this.toastTimer <= 0) $('toast').classList.remove('visible'); }
    if (!$('modal').classList.contains('hidden')) return;
    if (this.mode === 'dialogue' && this.currentNode) {
      this.typeAccumulator += dt * 36;
      const target = Math.min(this.currentNode.text.length, Math.floor(this.typeAccumulator));
      if (target > this.typedCharacters) {
        this.typedCharacters = target; $('dialogue-text').textContent = this.currentNode.text.slice(0, target);
        if (target % 3 === 0) this.audio.sfx('text', this.currentNode.speaker);
        if (target === this.currentNode.text.length) this.renderChoices();
      }
      this.updateBlink(dt);
    } else if (this.mode === 'explore') this.updateMovement(dt);
    else if (this.mode === 'cutscene' && this.cutscene) this.updateCutscene(dt);
    else if (this.mode === 'minigame' && this.mini) this.updateMini(dt);
  }

  private updateCutscene(dt: number): void {
    const cutscene = this.cutscene!;
    cutscene.time += dt;
    if (cutscene.kind === 'station') {
      const stage = Math.max(0, Math.min(3, Math.floor((cutscene.time - 3.4) / 0.8)));
      if (cutscene.time >= 3.4 && stage !== cutscene.stage) {
        cutscene.stage = stage;
        const page = document.querySelector<HTMLElement>('.calendar-page');
        if (page) { page.textContent = `8 月 ${stage + 1} 日`; page.animate([{ transform: 'translateY(6px)', opacity: 0.35 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 240 }); }
        this.audio.sfx('page');
      }
    }
    if (cutscene.time >= cutscene.duration) this.finishCutscene();
  }

  private updateBlink(dt: number): void {
    if (!this.currentNode || this.currentNode.speaker === 'narrator' || this.photoMode) return;
    const speaker = this.currentNode.speaker;
    const expression = this.currentNode.expression ?? 'normal';
    if (this.blinkRemaining > 0) { this.blinkRemaining -= dt; if (this.blinkRemaining <= 0) this.setDialoguePortrait(speaker, expression, false, this.mouthOpen); return; }
    this.blinkCountdown -= dt;
    if (this.blinkCountdown <= 0) { this.blinkCountdown = 3 + Math.random() * 2; this.blinkRemaining = 0.14; this.setDialoguePortrait(speaker, expression, true, this.mouthOpen); return; }
    const talking = this.typedCharacters < this.currentNode.text.length && !['happy', 'surprised'].includes(expression);
    this.mouthAccumulator += dt;
    if (this.mouthAccumulator >= 0.16) {
      this.mouthAccumulator = 0;
      const nextMouth = talking ? !this.mouthOpen : false;
      if (nextMouth !== this.mouthOpen) { this.mouthOpen = nextMouth; this.setDialoguePortrait(speaker, expression, false, this.mouthOpen); }
    }
  }

  private updateMovement(dt: number): void {
    const direction = this.input.direction;
    let dx = direction.x; let dy = direction.y;
    if (dx || dy) { this.path = []; this.pendingInteraction = undefined; }
    else if (this.path.length) {
      const target = this.path[0];
      dx = target.x * TILE + 8 - this.player.x; dy = target.y * TILE + 8 - this.player.y;
      if (Math.hypot(dx, dy) < 2) { this.path.shift(); dx = 0; dy = 0; }
    }
    const length = Math.hypot(dx, dy);
    this.player.walking = length > 0.01;
    if (length > 0.01) {
      dx /= length; dy /= length;
      const speed = 70 * dt;
      const nextX = this.player.x + dx * speed; const nextY = this.player.y + dy * speed;
      if (this.canStand(nextX, this.player.y)) this.player.x = nextX;
      if (this.canStand(this.player.x, nextY)) this.player.y = nextY;
      this.player.direction = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up';
      this.historyAccumulator += dt;
      if (this.historyAccumulator > 0.055) { this.history.unshift({ x: this.player.x, y: this.player.y }); this.history = this.history.slice(0, 36); this.historyAccumulator = 0; }
      this.footstepAccumulator += dt;
      if (this.footstepAccumulator >= 0.29) { this.audio.sfx('footstep'); this.footstepAccumulator = 0; }
    } else this.footstepAccumulator = 0;
    if (this.pendingInteraction) {
      const position = this.interactionPosition(this.pendingInteraction);
      if (position && Math.hypot(this.player.x - position.x, this.player.y - position.y) < (this.pendingInteraction === 'xiaoyang' ? 46 : 33)) {
        const interaction = this.pendingInteraction; this.pendingInteraction = undefined; this.path = []; this.interact(interaction);
      }
    }
    this.updateFollower(dt);
  }

  private updateFollower(dt: number): void {
    if (!this.followEnabled || (this.scene.id === 'station' && !this.reunion) || (this.scene.id === 'starlight' && this.memories.some((memory) => memory.id === 'starlight'))) { this.followerPath = []; return; }
    const historyTarget = this.history[Math.min(10, this.history.length - 1)] ?? { x: this.player.x + 16, y: this.player.y };
    const target = this.followerPath[0] ?? historyTarget;
    const targetX = this.followerPath.length ? target.x * TILE + 8 : target.x;
    const targetY = this.followerPath.length ? target.y * TILE + 8 : target.y;
    const dx = targetX - this.follower.x; const dy = targetY - this.follower.y;
    const distance = Math.hypot(dx, dy);
    if (this.followerPath.length && distance < 2) { this.followerPath.shift(); return; }
    this.follower.walking = distance > 3;
    if (distance <= 3) return;
    const speed = Math.min(distance, 76 * dt);
    const nextX = this.follower.x + dx / distance * speed; const nextY = this.follower.y + dy / distance * speed;
    let moved = false;
    if (this.canStand(nextX, this.follower.y)) { this.follower.x = nextX; moved = true; }
    if (this.canStand(this.follower.x, nextY)) { this.follower.y = nextY; moved = true; }
    this.follower.direction = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up';
    if (!moved && distance > 8) {
      const start = { x: Math.floor(this.follower.x / TILE), y: Math.floor(this.follower.y / TILE) };
      const goal = nearestWalkable(this.scene, { x: Math.floor(historyTarget.x / TILE), y: Math.floor(historyTarget.y / TILE) });
      this.followerPath = findPath(this.scene, start, goal);
    }
  }

  private canStand(x: number, y: number): boolean { return isTileWalkable(this.scene, Math.floor(x / TILE), Math.floor(y / TILE)); }

  private updateMini(dt: number): void {
    const mini = this.mini!; mini.time += dt;
    if (mini.finished) return;
    if (mini.kind === 'headphones') { const marker = $('rhythm-marker'); if (marker) marker.style.left = `${(Math.sin(mini.time * 2.1) * 0.5 + 0.5) * 94}%`; }
    else if (mini.kind === 'camera') { const frame = $('focus-frame'); if (frame) { frame.style.left = `${(Math.sin(mini.time * 1.3) * 0.5 + 0.5) * 55}%`; frame.style.top = `${(Math.cos(mini.time * 1.1) * 0.5 + 0.5) * 28}%`; } }
    else if (!mini.star) this.spawnStar();
  }

  private loop(time: number): void {
    const dt = Math.min((time - (this.lastTime || time)) / 1000, 0.05);
    this.lastTime = time; this.update(dt); this.render(); requestAnimationFrame((next) => this.loop(next));
  }

  private render(): void {
    this.context.imageSmoothingEnabled = false;
    this.context.fillStyle = '#211a29'; this.context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.context.save(); this.context.translate(-Math.floor(this.cameraX), 0);
    this.context.drawImage(sceneBackground(this.scene.id), 0, 0);
    this.renderEnvironment(); this.renderObjects(); this.renderActors(); this.renderMarkers(); this.renderRipplesAndHearts();
    if (this.mode === 'ending' || this.memories.some((memory) => memory.id === 'starlight')) this.renderFireworks();
    this.context.restore();
    if (this.mode === 'title') this.renderTitle();
    if (this.mini?.kind === 'camera') this.renderCamera();
  }

  private renderEnvironment(): void {
    const context = this.context;
    if (this.scene.id === 'campus') {
      for (let layer = 0; layer < 2; layer += 1) for (let index = 0; index < 9; index += 1) {
        const x = (index * 47 + this.elapsed * (layer ? 14 : 8) + layer * 19) % 410 - 12;
        const y = 32 + (index * 31 + this.elapsed * (4 + layer * 3)) % 154;
        context.fillStyle = layer ? '#f2c3c0' : index % 2 ? '#e9b3b3' : '#d8d791'; context.fillRect(Math.floor(x), Math.floor(y), layer ? 3 : 2, 2);
      }
    } else if (this.scene.id === 'beijing') {
      for (let index = 0; index < 4; index += 1) {
        const x = 152 + index * 16 + Math.sin(this.elapsed * .7 + index) * 9; const y = 136 + Math.sin(this.elapsed * 2 + index) * 3;
        context.fillStyle = '#e4d9c8'; context.fillRect(Math.floor(x), Math.floor(y), 5, 3); context.fillStyle = '#7d7772'; context.fillRect(Math.floor(x + 4), Math.floor(y - 1), 2, 2);
      }
      context.globalAlpha = .15 + Math.sin(this.elapsed * 1.8) * .03; context.fillStyle = '#f4c87a'; context.fillRect(272, 84, 19, 20); context.globalAlpha = 1;
    } else if (this.scene.id === 'tianjin') {
      context.save(); context.translate(192, 44); context.rotate(this.elapsed * .055); context.strokeStyle = '#f4c87a'; context.lineWidth = 1;
      for (let index = 0; index < 12; index += 1) {
        const angle = index / 12 * Math.PI * 2; const x = Math.cos(angle) * 34; const y = Math.sin(angle) * 34;
        context.beginPath(); context.moveTo(0, 0); context.lineTo(x, y); context.stroke();
        context.fillStyle = index % 3 ? '#f4c87a' : '#ffc1c7'; context.fillRect(Math.floor(x - 2), Math.floor(y - 2), 5, 5);
      }
      context.restore();
      context.fillStyle = 'rgba(244,200,122,.42)'; for (let index = 0; index < 8; index += 1) { const x = 163 + index * 8 + Math.sin(this.elapsed + index) * 2; context.fillRect(Math.floor(x), 78 + index % 3 * 9, 3, 10); }
      for (let index = 0; index < 3; index += 1) { const drift = Math.floor(Math.sin(this.elapsed * 2 + index) * 3); context.fillStyle = 'rgba(247,233,208,.55)'; context.fillRect(100 + drift, 87 - index * 5, 2, 3); }
    } else if (this.scene.id === 'qingdao') {
      for (let layer = 0; layer < 2; layer += 1) { context.fillStyle = layer ? '#c2e1d4' : '#a8d4c8'; for (let y = 12 + layer * 7; y < 76; y += 15) for (let x = (y % 30) - 20; x < 384; x += 48) { const offset = Math.floor(Math.sin(this.elapsed * (1.4 + layer * .6) + x) * (4 + layer * 2)); context.fillRect(x + offset, y, 18 + layer * 6, 2); } }
      context.strokeStyle = '#526f78'; for (let index = 0; index < 3; index += 1) { const x = Math.floor((index * 123 + this.elapsed * 11) % 410) - 10; const y = 22 + index * 13; context.beginPath(); context.moveTo(x - 5, y); context.lineTo(x, y - 3); context.lineTo(x + 5, y); context.stroke(); }
      for (let index = 0; index < 3; index += 1) { const drift = Math.floor(Math.sin(this.elapsed * 1.8 + index) * 3); context.fillStyle = 'rgba(247,233,208,.65)'; context.fillRect(108 + drift, 94 - index * 5, 2, 3); }
      if (this.sunsetAmount > 0.01) { context.fillStyle = `rgba(240,155,112,${this.sunsetAmount * .22})`; context.fillRect(0, 0, 384, 224); context.fillStyle = `rgba(244,200,122,${this.sunsetAmount * .55})`; context.fillRect(290, 24, 20, 20); }
    } else if (this.scene.id === 'xian') {
      for (let index = 0; index < 5; index += 1) {
        const x = 148 + index * 25; const sway = Math.floor(Math.sin(this.elapsed * 1.4 + index) * 2);
        context.globalAlpha = .12; context.fillStyle = '#f4c87a'; context.fillRect(x - 7 + sway, 74, 20, 26);
        context.globalAlpha = 1; context.fillStyle = '#bf6558'; context.fillRect(x - 3 + sway, 78, 12, 16); context.fillStyle = '#f4c87a'; context.fillRect(x + sway, 82, 5, 8);
      }
      for (let index = 0; index < 14; index += 1) { context.globalAlpha = .5 + Math.sin(this.elapsed * 2 + index) * .3; context.fillStyle = '#f4c87a'; context.fillRect(20 + index * 25, 45 + index % 3 * 8, 3, 3); }
      context.globalAlpha = 1;
    } else if (this.scene.id === 'station') {
      const trainX = this.cutscene?.kind === 'train' ? Math.min(0, 300 - this.cutscene.time * 110) : this.reunion ? 0 : -390;
      context.fillStyle = '#2c333f'; context.fillRect(Math.floor(trainX), 18, 380, 40);
      for (let x = 12; x < 360; x += 42) { context.fillStyle = '#efd6a1'; context.fillRect(Math.floor(trainX + x), 25, 26, 16); context.fillStyle = '#f4c87a'; context.fillRect(Math.floor(trainX + x + 3), 28, 3, 10); }
      context.fillStyle = '#d47f69'; context.fillRect(Math.floor(trainX), 52, 380, 3);
      if (this.cutscene?.kind === 'train') { context.fillStyle = '#f4c87a'; context.fillRect(0, 58, 384, 2 + Math.floor(this.cutscene.time * 3) % 3); }
    } else {
      for (let index = 0; index < 72; index += 1) { const x = (index * 71) % 380; const y = (index * 37) % 70; const shimmer = Math.sin(this.elapsed * (1.2 + index % 4 * .25) + index); context.globalAlpha = .45 + Math.max(0, shimmer) * .55; context.fillStyle = index % 5 === 0 ? '#f4c87a' : '#c7d3dd'; context.fillRect(x, y, shimmer > .55 ? 2 : 1, shimmer > .55 ? 2 : 1); }
      for (let x = 30; x < 370; x += 28) { const y = 72 + Math.sin((x - 20) / 344 * Math.PI) * 22; context.globalAlpha = .12 + Math.sin(this.elapsed * 2 + x) * .03; context.fillStyle = '#f4c87a'; context.fillRect(x - 4, Math.floor(y) - 4, 11, 12); context.globalAlpha = 1; context.fillRect(x, Math.floor(y), 3, 4); }
      for (let index = 0; index < 18; index += 1) { const x = (index * 61 + Math.sin(this.elapsed * .8 + index) * 14 + 384) % 384; const y = 110 + (index * 23) % 95 + Math.sin(this.elapsed + index * 2) * 4; context.globalAlpha = .35 + Math.max(0, Math.sin(this.elapsed * 2 + index)) * .65; context.fillStyle = '#d9d485'; context.fillRect(Math.floor(x), Math.floor(y), index % 4 === 0 ? 2 : 1, 1); }
      context.globalAlpha = 1;
    }
  }

  private renderObjects(): void {
    const context = this.context;
    if (this.scene.id === 'campus') {
      context.fillStyle = '#e7ddd0'; context.fillRect(56, 88, 20, 30); context.fillStyle = '#8e515c'; context.fillRect(60, 92, 12, 8); context.fillStyle = '#f4c87a'; context.fillRect(62, 104, 8, 8);
      const tail = Math.floor(Math.sin(this.elapsed * 3) * 3);
      context.fillStyle = '#c97f52'; context.fillRect(298, 158, 14, 8); context.fillRect(302, 153, 8, 6); context.fillRect(300, 151, 2, 3); context.fillRect(308, 151, 2, 3);
      context.fillRect(312, 158, 5, 3); context.fillRect(315, 153 + tail, 3, 6);
      context.fillStyle = '#9f6649'; context.fillRect(299, 159, 2, 5); context.fillRect(304, 159, 2, 3);
      context.fillStyle = '#2c2333'; context.fillRect(303, 155, 1, 1); context.fillRect(308, 155, 1, 1); context.fillStyle = '#f4c87a'; context.fillRect(305, 158, 2, 1);
    } else if (this.scene.id === 'qingdao') {
      context.fillStyle = '#f4eee3'; context.fillRect(104, 102, 10, 8); context.fillStyle = '#77534b'; context.fillRect(106, 100, 6, 2); context.fillStyle = '#e7d8b8'; context.fillRect(272, 108, 12, 8); context.fillStyle = '#8e515c'; context.fillRect(140, 152, 8, 5);
    } else if (this.scene.id === 'starlight') {
      context.fillStyle = '#493d4c'; context.fillRect(296, 110, 3, 15); context.fillRect(292, 124, 12, 2); context.fillStyle = '#a59aab'; context.fillRect(290, 101, 17, 6); context.fillStyle = '#66748e'; context.fillRect(304, 100, 5, 8); context.fillStyle = '#f4c87a'; context.fillRect(293, 103, 7, 2);
    }
  }

  private renderActors(): void {
    const actors: { y: number; draw: () => void }[] = [];
    const outfit: OutfitId = this.scene.id === 'campus' ? 'campus' : 'daily';
    const idle: SpriteAction = Math.floor(this.elapsed * 2) % 2 ? 'idle' : 'breathe';
    let player = this.player;
    let follower = this.follower;
    let showFollower = this.scene.id === 'campus' || (this.followEnabled && this.scene.id !== 'station') || this.reunion;
    let playerAction: SpriteAction | undefined = this.player.walking ? undefined : idle;
    let followerAction: SpriteAction | undefined = this.follower.walking ? undefined : idle;
    if (this.scene.id === 'station' && !this.reunion) {
      playerAction = 'gift';
      showFollower = false;
    }
    if (this.scene.id === 'station' && ['station_train_1', 'station_train_2', 'station_reunion', 'station_hug', 'station_gift'].includes(this.currentNode?.id ?? '')) {
      const age = this.elapsed - this.reunionStartedAt;
      const progress = Math.min(1, Math.max(0, age / 2));
      player = { ...this.player, x: this.player.x + progress * 40, direction: 'right', walking: progress < 1 };
      follower = { x: this.scene.npc.x * TILE + 8 - progress * 50, y: this.scene.npc.y * TILE + 8, direction: 'left', walking: progress < 1 };
      playerAction = progress < 1 ? 'run_right' : 'heart'; followerAction = progress < 1 ? 'run_left' : 'heart'; showFollower = true;
    }
    if (this.scene.id === 'starlight' && (this.memories.some((memory) => memory.id === 'starlight') || ['starlight_wish_intro', 'starlight_wish'].includes(this.currentNode?.id ?? ''))) {
      const hasWish = this.memories.some((memory) => memory.id === 'starlight');
      player = { x: 180, y: 136, direction: 'up', walking: false }; follower = { x: 204, y: 136, direction: 'up', walking: false };
      playerAction = hasWish ? 'heart' : undefined; followerAction = hasWish ? 'heart' : undefined; showFollower = true;
    }
    if (!this.scene.objects.some((object) => object.id === 'xiaoyang')) showFollower = false;
    actors.push({ y: player.y, draw: () => this.drawActor('xiaotao', outfit, player, playerAction) });
    if (showFollower) {
      const position = this.scene.id === 'campus' ? { x: this.scene.npc.x * TILE + 8, y: this.scene.npc.y * TILE + 8, direction: 'down' as Direction, walking: false } : follower;
      actors.push({ y: position.y, draw: () => this.drawActor('xiaoyang', outfit, position, followerAction) });
    }
    actors.sort((a, b) => a.y - b.y).forEach((actor) => actor.draw());
  }

  private drawActor(character: CharacterId, outfit: OutfitId, actor: Actor, action?: SpriteAction): void {
    if (action) this.sprites.drawAction(this.context, character, outfit, action, actor.x, actor.y);
    else this.sprites.drawCharacter(this.context, character, outfit, actor.direction, actor.walking ? Math.floor(this.elapsed * 8) % 4 : 0, actor.x, actor.y);
  }

  private renderMarkers(): void {
    if (this.mode !== 'explore') return;
    const context = this.context;
    for (const object of this.scene.objects) {
      if (!this.isObjectActive(object.id) || (object.id === 'xiaoyang' && this.followEnabled) || ((CITY_FLAGS as readonly string[]).includes(object.id) && this.flags.has(object.id))) continue;
      const position = this.interactionPosition(object.id)!;
      const x = position.x;
      const y = (object.id === 'xiaoyang' ? position.y - 42 : position.y - 24) + Math.sin(this.elapsed * 4) * 2;
      context.fillStyle = '#493441'; context.fillRect(Math.floor(x - 7), Math.floor(y - 7), 14, 12); context.fillRect(Math.floor(x - 2), Math.floor(y + 5), 4, 3);
      context.fillStyle = object.id === 'wish' || object.id === 'photo' ? '#f4c87a' : '#fff7e9'; context.fillRect(Math.floor(x - 6), Math.floor(y - 6), 12, 10); context.fillRect(Math.floor(x - 1), Math.floor(y + 4), 2, 2);
      context.fillStyle = '#8e515c'; context.font = '9px FusionPixel, monospace'; context.textAlign = 'center'; context.fillText(object.id === 'xiaoyang' ? '♥' : '!', x, Math.floor(y + 2));
    }
    context.textAlign = 'left';
  }

  private renderRipplesAndHearts(): void {
    const context = this.context;
    for (const ripple of this.ripples) {
      const radius = 5 + ripple.age * 10; context.globalAlpha = Math.max(0, .75 - ripple.age);
      context.fillStyle = '#fff7e9';
      for (let index = 0; index < 8; index += 1) { const angle = index / 8 * Math.PI * 2; context.fillRect(Math.floor(ripple.x + Math.cos(angle) * radius), Math.floor(ripple.y + Math.sin(angle) * radius * .45), 2, 2); }
    }
    for (const heart of this.floatingHearts) {
      const y = Math.floor(heart.y - heart.life * 12); context.globalAlpha = Math.max(0, 1 - heart.life / 1.4); context.fillStyle = '#ffc1c7';
      context.fillRect(Math.floor(heart.x - 4), y, 3, 3); context.fillRect(Math.floor(heart.x + 1), y, 3, 3); context.fillRect(Math.floor(heart.x - 4), y + 3, 8, 3); context.fillRect(Math.floor(heart.x - 2), y + 6, 4, 2); context.fillRect(Math.floor(heart.x - 1), y + 8, 2, 2);
    }
    context.globalAlpha = 1;
  }

  private renderFireworks(): void {
    const context = this.context;
    for (let burst = 0; burst < 4; burst += 1) {
      const cx = 70 + burst * 82; const cy = 30 + (burst % 2) * 19; const phase = (this.elapsed * .65 + burst * .23) % 1; const radius = phase * 35;
      context.globalAlpha = 1 - phase;
      for (let ray = 0; ray < 16; ray += 1) { const angle = ray / 16 * Math.PI * 2; context.fillStyle = ['#f4c87a', '#e98394', '#a6d4ca', '#c3b4e3'][burst]; context.fillRect(Math.floor(cx + Math.cos(angle) * radius), Math.floor(cy + Math.sin(angle) * radius), 2, 2); }
    }
    const age = this.elapsed - this.fireworksStartedAt;
    if (age >= 0) {
      const progress = Math.min(1, age / 1.25); const eased = 1 - (1 - progress) ** 3; let column = 0;
      FIREWORK_SHAPES.forEach((shape, shapeIndex) => {
        const width = Math.max(...shape.map((row) => row.length));
        for (let row = 0; row < shape.length; row += 1) for (let col = 0; col < shape[row].length; col += 1) {
          if (shape[row][col] !== '1') continue;
          const targetX = 160 + (column + col) * 3; const targetY = 48 + row * 3;
          context.globalAlpha = Math.min(1, age * 1.5) * (.75 + Math.sin(this.elapsed * 5 + row + col) * .25);
          context.fillStyle = shapeIndex === 4 ? '#ff9da9' : shapeIndex === 1 ? '#fff7e9' : '#f4c87a'; context.fillRect(Math.floor(192 + (targetX - 192) * eased), Math.floor(96 + (targetY - 96) * eased), 3, 3);
        }
        column += width + 1;
      });
    }
    context.globalAlpha = 1;
  }

  private renderTitle(): void {
    const canvas = $<HTMLCanvasElement>('title-couple');
    const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = false;
    const gradient = context.createLinearGradient(0, 0, 0, 104); gradient.addColorStop(0, '#596786'); gradient.addColorStop(1, '#d58e84'); context.fillStyle = gradient; context.fillRect(0, 0, 240, 104);
    for (let index = 0; index < 16; index += 1) { context.fillStyle = index % 3 ? '#fff7e9' : '#f4c87a'; context.fillRect((index * 43) % 234, 8 + (index * 29) % 34, 2, 2); }
    context.fillStyle = '#77534b'; context.fillRect(0, 91, 240, 13);
    const action: SpriteAction = Math.floor(this.elapsed * 2) % 2 ? 'heart' : 'idle';
    this.sprites.drawAction(context, 'xiaotao', 'daily', action, 82, 98, 2); this.sprites.drawAction(context, 'xiaoyang', 'daily', 'heart', 160, 98, 2);
    context.fillStyle = '#ffc1c7'; context.font = '20px FusionPixel, monospace'; context.textAlign = 'center'; context.fillText('♥', 121, 38); context.textAlign = 'left';
  }

  private renderCamera(): void {
    const canvas = $<HTMLCanvasElement>('camera-canvas'); if (!canvas) return;
    const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = false;
    context.drawImage(sceneBackground('qingdao'), 138, 0, 136, 112, 0, 0, 240, 144);
    context.fillStyle = '#f4c87a'; context.fillRect(190, 23, 12, 12);
    this.sprites.drawAction(context, 'xiaotao', 'daily', 'camera', 100, 134, 2); this.sprites.drawAction(context, 'xiaoyang', 'daily', 'heart', 146, 134, 2);
    context.fillStyle = '#ffc1c7'; context.font = '15px FusionPixel, monospace'; context.fillText('♥', 116, 64);
  }

  private stageStarCouple(): void {
    this.player = { x: 180, y: 136, direction: 'up', walking: false };
    this.follower = { x: 204, y: 136, direction: 'up', walking: false };
    this.path = []; this.history = [];
  }

  private cameraTarget(): number { return Math.max(0, Math.min(384 - this.canvas.width, this.player.x - this.canvas.width / 2)); }

  private resizeCanvas(): void {
    const panel = $('world-panel');
    const portrait = window.innerWidth < 768 && window.innerHeight > window.innerWidth;
    if (portrait) {
      const scale = Math.max(1, panel.clientHeight / 224);
      this.canvas.width = Math.max(128, Math.ceil(panel.clientWidth / scale)); this.canvas.height = 224;
      this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    } else {
      this.canvas.width = 384; this.canvas.height = 224;
      const scale = Math.max(1, Math.min(4, Math.floor(Math.min(panel.clientWidth / 384, panel.clientHeight / 224))));
      this.canvas.style.width = `${384 * scale}px`; this.canvas.style.height = `${224 * scale}px`;
    }
    this.context.imageSmoothingEnabled = false;
    this.cameraX = this.cameraTarget();
  }

  private save(): void {
    const data: SaveData = { version: 2, scene: this.scene.id, affection: this.affection, flags: [...this.flags], memories: this.memories, photoMode: this.photoMode, following: this.followEnabled, reunion: this.reunion, ...(this.currentNode ? { checkpoint: this.currentNode.id } : {}) };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* 隐私模式下仍允许完整游玩，只跳过持久化。 */ }
  }

  private readSave(): SaveData | undefined {
    try {
      const current = localStorage.getItem(SAVE_KEY);
      if (current) return parseSaveData(JSON.parse(current));
      const legacy = localStorage.getItem(LEGACY_SAVE_KEY);
      return legacy ? parseSaveData(JSON.parse(legacy)) : undefined;
    } catch { return undefined; }
  }

  private makeSaveCode(): string {
    const data: SaveData = { version: 2, scene: this.scene.id, affection: this.affection, flags: [...this.flags], memories: this.memories, photoMode: this.photoMode, following: this.followEnabled, reunion: this.reunion, ...(this.currentNode ? { checkpoint: this.currentNode.id } : {}) };
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
  }

  private async copySaveCode(): Promise<void> {
    const textarea = $<HTMLTextAreaElement>('save-code'); textarea.select();
    try { await navigator.clipboard.writeText(textarea.value); this.toast('存档码已复制'); }
    catch { document.execCommand('copy'); this.toast('存档码已选中，可手动复制'); }
  }

  private importSaveCode(): void {
    try {
      const textarea = $<HTMLTextAreaElement>('save-code');
      if (textarea.value.length > 20000) throw new Error('Save is too long');
      const binary = atob(textarea.value.trim());
      const data = parseSaveData(JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)))));
      if (!data) throw new Error('Invalid save');
      this.affection = data.affection; this.flags = new Set(data.flags); this.memories = data.memories; this.photoMode = data.photoMode;
      this.reunion = data.reunion; this.followEnabled = data.following;
      this.changeScene(data.scene); this.closeModal(true);
      if (data.checkpoint) this.presentNode(STORY_BY_ID[data.checkpoint]); else { this.setMode('explore'); this.updateHud(); this.toast('存档导入成功'); }
      this.save();
    } catch { this.toast('存档码无效，请检查是否完整复制'); }
  }

  private installQaApi(): void {
    if (!new URLSearchParams(window.location.search).has('qa')) return;
    window.__0804_QA__ = { getState: () => ({
      mode: this.mode, scene: this.scene.id, node: this.currentNode?.id, typed: this.typedCharacters, affection: this.affection, flags: [...this.flags], ending: this.ending,
      player: { x: this.player.x, y: this.player.y }, follower: { x: this.follower.x, y: this.follower.y }, followEnabled: this.followEnabled, reunion: this.reunion,
      memories: this.memories.length, catPets: this.catPets, miniKind: this.mini?.kind, miniHits: this.mini?.hits ?? 0, cutscene: this.cutscene?.kind,
      outfit: this.scene.id === 'campus' ? 'campus' : 'daily', audio: this.audio.contextState(),
      fontLoaded: !document.documentElement.classList.contains('font-fallback') && document.fonts.check('12px FusionPixel'), offlineReady: this.offlineReady, cacheSize: backgroundCacheSize(),
      viewport: { width: this.canvas.width, height: this.canvas.height, cameraX: Math.floor(this.cameraX) }, lastChat: this.lastChat, photoCard: this.endingPhotoMode,
    }) };
  }

  private installSmokeApi(): void {
    if (!new URLSearchParams(window.location.search).has('smoke')) return;
    window.__0804 = {
      getState: () => ({ mode: this.mode, scene: this.scene.id, node: this.currentNode?.id, typed: this.typedCharacters, affection: this.affection, flags: [...this.flags], ending: this.ending }),
      interact: (id) => this.interact(id), advance: () => this.handleAction(), choose: (index) => this.choose(index),
      completeMiniGame: (success = true) => { if (this.mini) this.mini.hits = success ? this.mini.kind === 'stars' ? 6 : this.mini.kind === 'camera' ? 2 : 3 : 0; this.finishMiniGame(); },
      skipCutscene: () => this.finishCutscene(), startChapter: (scene) => void this.startChapter(scene),
    };
  }
}

async function bootstrap(): Promise<void> {
  document.querySelector<HTMLElement>('#app')!.innerHTML = gameLayout();
  await loadPixelFont();
  const game = new LovePixelGame();
  await game.init();
}
void bootstrap();

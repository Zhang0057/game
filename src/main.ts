import './ui/style.css';
import { SpriteLibrary } from './art/spriteLoader';
import type { Direction, Expression } from './art/characterArt';
import { AudioEngine } from './audio/audioEngine';
import { coupleConfig, type CharacterId, type OutfitId } from './config/coupleConfig';
import { InputController } from './engine/input';
import { findPath, nearestWalkable } from './engine/pathfinding';
import { backgroundCacheSize, sceneBackground } from './scenes/backgrounds';
import { SCENES, isTileWalkable, objectById, type InteractionId, type Point, type SceneId } from './scenes/definitions';
import { ENDINGS, STORY_BY_ID, type StoryNode } from './story/storyData';
import { gameLayout } from './ui/layout';

type GameMode = 'title' | 'explore' | 'dialogue' | 'cutscene' | 'minigame' | 'ending';
type EndingId = keyof typeof ENDINGS;
type MiniKind = 'headphones' | 'camera' | 'stars';

interface Actor extends Point {
  direction: Direction;
  walking: boolean;
}

interface Memory {
  id: string;
  title: string;
  detail: string;
  color: string;
}

interface SaveData {
  version: 1;
  scene: SceneId;
  affection: number;
  flags: string[];
  memories: Memory[];
  photoMode: boolean;
  reunion: boolean;
}

function parseSaveData(value: unknown): SaveData | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const data = value as Partial<SaveData>;
  if (data.version !== 1 || !data.scene || !(data.scene in SCENES)) return undefined;
  if (!Array.isArray(data.flags) || !data.flags.every((flag) => typeof flag === 'string' && ['campusMet', 'soda', 'cat', 'cafe', 'shell', 'mail'].includes(flag))) return undefined;
  if (!Array.isArray(data.memories) || data.memories.length > 3) return undefined;
  const validMemories = data.memories.every((memory) => memory && typeof memory === 'object'
    && ['campus', 'station', 'coast'].includes(memory.id)
    && typeof memory.title === 'string' && memory.title.length > 0 && memory.title.length <= 40
    && typeof memory.detail === 'string' && memory.detail.length <= 100
    && typeof memory.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(memory.color));
  if (!validMemories) return undefined;
  return {
    version: 1,
    scene: data.scene,
    affection: Math.max(0, Math.min(100, Number(data.affection) || 50)),
    flags: [...new Set(data.flags)],
    memories: data.memories.map((memory) => ({ id: memory.id, title: memory.title, detail: memory.detail, color: memory.color })),
    photoMode: Boolean(data.photoMode),
    reunion: Boolean(data.reunion),
  };
}

interface MiniState {
  kind: MiniKind;
  node: StoryNode;
  time: number;
  hits: number;
  misses: number;
  finished: boolean;
  star?: HTMLButtonElement;
}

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
    mode: GameMode;
    scene: SceneId;
    node?: string;
    typed: number;
    affection: number;
    flags: string[];
    ending?: EndingId;
    player: Point;
    follower: Point;
    followEnabled: boolean;
    reunion: boolean;
    memories: number;
    catPets: number;
    miniKind?: MiniKind;
    miniHits: number;
    cutscene?: string;
    outfit: OutfitId;
    audio: AudioContextState | 'uninitialized';
    fontLoaded: boolean;
    offlineReady: boolean;
    cacheSize: number;
  };
}

declare global {
  interface Window {
    __0804?: SmokeApi;
    __0804_QA__?: QaApi;
  }
}

const TILE = 16;
const SAVE_KEY = 'love-pixel-0804-save-v1';
const CHAPTER_NAMES = ['第一章 · 校园青春', '第二章 · 同频心跳', '第三章 · 异地重逢', '第四章 · 海滨旅行', '第五章 · 星空告白'];
const STAR_MEMORIES = ['林荫道里，同一副耳机', '两座城市，同一句想你', '0804 次列车，终于到站', '橘子海边，并肩的笑', '8 月 4 日，幸好一直是你'];
const FIREWORK_SHAPES = [
  ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  ['0', '0', '1', '0', '0', '0', '0'],
  ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  ['00', '00', '00', '00', '00', '00', '00'],
  ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000', '0000000'],
];
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function wrapCanvasText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const character of paragraph) {
      if (line && context.measureText(line + character).width > maxWidth) {
        lines.push(line);
        line = character;
      } else {
        line += character;
      }
    }
    lines.push(line);
  }
  return lines;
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
  private affection = 50;
  private flags = new Set<string>();
  private memories: Memory[] = [];
  private photoMode = false;
  private reunion = false;
  private followEnabled = false;
  private ending?: EndingId;
  private mini?: MiniState;
  private cutscene?: { kind: string; next: string; time: number; duration: number };
  private lastTime = 0;
  private elapsed = 0;
  private historyAccumulator = 0;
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

  async init(): Promise<void> {
    this.context.imageSmoothingEnabled = false;
    await this.sprites.load();
    this.input = new InputController(document.body, {
      action: () => this.handleAction(),
      menu: () => this.openSettings(),
      gallery: () => this.openGallery(),
      mute: () => this.toggleMute(),
    });
    this.bindUi();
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
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) $('update-notice').classList.remove('hidden');
          });
        });
        return navigator.serviceWorker.ready;
      }).then(() => {
        this.offlineReady = true;
        $('offline-status').textContent = '离线资源已就绪，可添加到主屏幕后随时游玩';
        $('offline-status').classList.add('ready');
      }).catch(() => {
        $('offline-status').textContent = '离线资源尚未就绪，请联网刷新后再试';
      });
    } else {
      $('offline-status').textContent = '开发模式：部署 HTTPS 后启用离线安装';
    }
  }

  private bindUi(): void {
    $('start-button').addEventListener('click', () => void this.startNew());
    $('continue-button').addEventListener('click', () => void this.continueSaved());
    $('chapters-button').addEventListener('click', () => this.openChapters());
    $('dialogue-next').addEventListener('click', () => this.advanceDialogue());
    $('cutscene').addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.finishCutscene();
    });
    $('sound-button').addEventListener('click', () => this.toggleMute());
    $('gallery-button').addEventListener('click', () => this.openGallery());
    $('settings-button').addEventListener('click', () => this.openSettings());
    $('update-button').addEventListener('click', () => window.location.reload());
    $('modal').addEventListener('pointerdown', (event) => {
      if (event.target === $('modal') && this.mode !== 'ending') this.closeModal();
    });
  }

  private async startNew(): Promise<void> {
    await this.audio.unlock();
    this.affection = 50;
    this.flags.clear();
    this.memories = [];
    this.reunion = false;
    this.followEnabled = false;
    this.catPets = 0;
    this.ending = undefined;
    $('title-screen').classList.add('hidden');
    this.changeScene('campus');
    this.mode = 'explore';
    this.updateHud();
    this.toast('先在校园逛逛，再去林荫道找小杨');
  }

  private async continueSaved(): Promise<void> {
    const save = this.readSave();
    if (!save) return;
    await this.audio.unlock();
    this.affection = save.affection;
    this.flags = new Set(save.flags);
    this.memories = save.memories;
    this.photoMode = save.photoMode;
    this.reunion = save.reunion;
    this.followEnabled = save.reunion;
    $('title-screen').classList.add('hidden');
    this.changeScene(save.scene);
    this.mode = 'explore';
    this.updateHud();
    this.toast('欢迎回来，回忆从这里继续');
  }

  private changeScene(sceneId: SceneId): void {
    this.scene = SCENES[sceneId];
    const spawn = this.scene.spawn;
    this.player = { x: spawn.x * TILE + 8, y: spawn.y * TILE + 8, direction: 'down', walking: false };
    this.follower = { x: this.player.x + 16, y: this.player.y, direction: 'down', walking: false };
    this.history = [];
    this.path = [];
    this.followerPath = [];
    this.pendingInteraction = undefined;
    this.audio.setScene(sceneId);
    this.updateHud();
  }

  private goToNode(id: string): void {
    const node = STORY_BY_ID[id];
    if (!node) throw new Error(`Unknown story node: ${id}`);
    if (node.scene !== this.scene.id) {
      this.changeScene(node.scene);
      this.runCutscene(node.scene, id);
      return;
    }
    this.presentNode(node);
  }

  private presentNode(node: StoryNode): void {
    this.currentNode = node;
    this.path = [];
    if (node.ending) {
      this.showEnding(node.ending);
      return;
    }
    if (node.minigame) {
      this.startMiniGame(node);
      return;
    }
    this.mode = 'dialogue';
    this.typedCharacters = 0;
    this.typeAccumulator = 0;
    this.mouthAccumulator = 0;
    this.mouthOpen = false;
    $('dialogue-text').textContent = '';
    $('dialogue-choices').replaceChildren();
    $('dialogue-next').classList.toggle('hidden', Boolean(node.choices));
    $('speaker').textContent = node.speaker === 'narrator' ? '08 · 04' : coupleConfig.characters[node.speaker].name;
    const portrait = $<HTMLImageElement>('dialogue-portrait');
    portrait.classList.toggle('hidden', node.speaker === 'narrator');
    if (node.speaker !== 'narrator') {
      this.setDialoguePortrait(node.speaker, node.expression ?? 'normal');
      portrait.alt = `${coupleConfig.characters[node.speaker].name}的像素立绘`;
    }
    $('dialogue').classList.toggle('narrator', node.speaker === 'narrator');
    $('dialogue').classList.remove('hidden');
    if (node.id === 'station_reunion') this.unlockReunion();
    this.updateHud();
  }

  private setDialoguePortrait(character: CharacterId, expression: Expression, blink = false, talking = false): void {
    const image = $<HTMLImageElement>('dialogue-portrait');
    if (this.photoMode) {
      image.src = `${import.meta.env.BASE_URL}assets/art/${character}_photo_avatar.png`;
      image.style.objectPosition = '0 0';
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingEnabled = false;
    this.sprites.drawPortrait(context, character, expression, 0, 0, 64);
    if (blink && expression !== 'happy') {
      const female = character === 'xiaoyang';
      const eyeY = female ? 30 : 31;
      const positions = female ? [21, 36] : [21, 37];
      context.fillStyle = coupleConfig.characters[character].skin[1];
      for (const x of positions) context.fillRect(x - 1, eyeY - 1, 8, 7);
      context.fillStyle = '#493441';
      for (const x of positions) {
        context.fillRect(x, eyeY + 2, 5, 1);
        context.fillRect(x + 1, eyeY + 1, 1, 1);
        context.fillRect(x + 3, eyeY + 1, 1, 1);
      }
    }
    if (talking && !['happy', 'surprised'].includes(expression)) {
      context.fillStyle = coupleConfig.characters[character].skin[1];
      context.fillRect(28, 38, 10, 6);
      context.fillStyle = '#a86d72';
      context.fillRect(30, 39, 6, 3);
      context.fillStyle = '#744652';
      context.fillRect(31, 40, 4, 2);
    }
    image.src = canvas.toDataURL();
  }

  private advanceDialogue(): void {
    if (this.mode !== 'dialogue' || !this.currentNode) return;
    const fullText = this.currentNode.text;
    if (this.typedCharacters < fullText.length) {
      this.typedCharacters = fullText.length;
      $('dialogue-text').textContent = fullText;
      this.renderChoices();
      return;
    }
    if (this.currentNode.choices) return;
    if (this.currentNode.dynamicNext) {
      this.finishGame();
      return;
    }
    if (this.currentNode.next) this.goToNode(this.currentNode.next);
    else this.closeDialogue();
  }

  private closeDialogue(): void {
    $('dialogue').classList.add('hidden');
    this.mode = 'explore';
    this.currentNode = undefined;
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

  private interactNearest(): void {
    let nearest: { id: InteractionId; distance: number } | undefined;
    for (const object of this.scene.objects) {
      if (!this.isObjectActive(object.id)) continue;
      const distance = Math.hypot(this.player.x - (object.x * TILE + 8), this.player.y - (object.y * TILE + 8));
      if (distance < 32 && (!nearest || distance < nearest.distance)) nearest = { id: object.id, distance };
    }
    if (nearest) this.interact(nearest.id);
    else this.toast('走近带跳动标记的位置，再按互动键');
  }

  private interact(id: InteractionId): void {
    if (this.mode !== 'explore') return;
    switch (id) {
      case 'xiaoyang':
        if (this.scene.id === 'campus' && !this.flags.has('campusMet')) {
          this.flags.add('campusMet');
          this.goToNode('campus_start');
        } else if (this.followEnabled) {
          this.toast('小杨：慢一点也没关系，我会一直跟着你。');
          this.audio.sfx('heart');
        }
        break;
      case 'vending':
        if (!this.flags.has('soda')) {
          this.flags.add('soda');
          this.addAffection(5);
          this.toast('冰汽水入手：瓶盖里像藏了一个夏天');
          this.audio.sfx('success');
        } else this.toast('汽水喝完了，甜味还留着');
        break;
      case 'cat':
        this.catPets += 1;
        this.audio.sfx('cat');
        if (this.catPets >= 3 && !this.flags.has('cat')) {
          this.flags.add('cat');
          this.addAffection(5);
          this.toast('橘猫翻出了肚皮：隐藏回忆已收集');
        } else this.toast(`橘猫呼噜呼噜（${Math.min(this.catPets, 3)}/3）`);
        break;
      case 'schedule':
        this.toast('0804 次 · 奔向小杨 · 预计准点到达');
        break;
      case 'arrival':
        if (!this.reunion) this.runCutscene('train', 'station_train');
        else this.toast('列车已经到站，身边的人就在身边');
        break;
      case 'cafe':
      case 'shell':
      case 'mail': {
        if (this.flags.has(id)) {
          this.toast('这份旅行记忆已经收好啦');
          break;
        }
        this.flags.add(id);
        this.addAffection(2);
        this.goToNode(`coast_${id}`);
        break;
      }
      case 'photo':
        if (['cafe', 'shell', 'mail'].every((flag) => this.flags.has(flag))) this.goToNode('coast_photo_intro');
        else this.toast(`还差 ${['cafe', 'shell', 'mail'].filter((flag) => !this.flags.has(flag)).length} 份旅行记忆`);
        break;
      case 'wish':
        this.goToNode('starlight_wish');
        break;
    }
    this.updateHud();
    this.save();
  }

  private isObjectActive(id: InteractionId): boolean {
    if (id === 'xiaoyang') return this.scene.id === 'campus' || this.followEnabled;
    if (id === 'arrival' || id === 'schedule') return this.scene.id === 'station';
    if (['cafe', 'shell', 'mail', 'photo'].includes(id)) return this.scene.id === 'coast';
    if (id === 'wish') return this.scene.id === 'starlight';
    return this.scene.id === 'campus';
  }

  private runCutscene(kind: string, next: string): void {
    this.mode = 'cutscene';
    $('dialogue').classList.add('hidden');
    this.cutscene = { kind, next, time: 0, duration: kind === 'train' ? 3.6 : kind === 'station' ? 4.2 : 2.2 };
    const cutscene = $('cutscene');
    cutscene.classList.remove('hidden');
    if (kind === 'station') {
      cutscene.innerHTML = '<div class="dual-city"><div><b>小涛的城市</b><span>“今天也在想你”</span></div><div><b>小杨的城市</b><span>“还有几天见面呀？”</span></div></div><div class="calendar-page">8 月 4 日</div><p>点击可继续</p>';
    } else if (kind === 'train') {
      cutscene.innerHTML = '<div class="train-banner"><span>0804 次</span><strong>奔向小杨</strong></div><p>列车正在进站 · 点击可跳过</p>';
      this.audio.sfx('train');
    } else if (kind === 'coast') {
      cutscene.innerHTML = '<div class="travel-card">下一站 · 橘子海<span>把海风与咖啡香装进行李箱</span></div>';
    } else {
      cutscene.innerHTML = '<div class="travel-card starlight-card">8 月 4 日 · 星空之下<span>今晚，把最重要的话告诉你</span></div>';
    }
  }

  private finishCutscene(): void {
    if (!this.cutscene) return;
    const next = this.cutscene.next;
    this.cutscene = undefined;
    $('cutscene').classList.add('hidden');
    this.presentNode(STORY_BY_ID[next]);
  }

  private startMiniGame(node: StoryNode): void {
    this.mode = 'minigame';
    $('dialogue').classList.add('hidden');
    this.mini = { kind: node.minigame!, node, time: 0, hits: 0, misses: 0, finished: false };
    const overlay = $('minigame');
    overlay.classList.remove('hidden');
    if (node.minigame === 'headphones') {
      overlay.innerHTML = '<div class="mini-card"><p class="eyebrow">MINI GAME 01</p><h2>分享同一副耳机</h2><p>光标进入心形区域时轻点，完成三次同频</p><div class="rhythm-track"><div class="rhythm-target">♥</div><div id="rhythm-marker"></div></div><div id="mini-progress">♡ ♡ ♡</div><button id="mini-action" class="primary-button">轻点节拍</button><p id="mini-caption">失误也没关系，歌还会继续</p></div>';
    } else if (node.minigame === 'camera') {
      overlay.innerHTML = '<div class="mini-card camera-card"><p class="eyebrow">MINI GAME 02</p><h2>咔嚓！旅行拍立得</h2><div class="viewfinder"><div class="viewfinder-couple">小涛 ♥ 小杨</div><div id="focus-frame"></div></div><p id="mini-caption">取景框居中时按下快门，留住最亮的微笑</p><button id="mini-action" class="primary-button">按下快门</button></div>';
    } else {
      overlay.innerHTML = '<div class="mini-card stars-card"><p class="eyebrow">MINI GAME 03</p><h2>接住 8 月 4 日的许愿流星</h2><div id="star-field"></div><div id="mini-progress">0 / 5</div><p id="mini-caption">点击划过的流星，也可以用空格接住</p></div>';
    }
    $('mini-action')?.addEventListener('click', () => this.miniAction());
  }

  private miniAction(): void {
    const mini = this.mini;
    if (!mini || mini.finished) return;
    if (mini.kind === 'headphones') {
      const centered = Math.abs(Math.sin(mini.time * 2.3)) < 0.48;
      if (centered) {
        mini.hits += 1;
        this.audio.sfx('heart');
        $('mini-caption').textContent = '同频成功，心跳和旋律刚好重合';
      } else {
        mini.misses += 1;
        $('mini-caption').textContent = '差一点点，小杨笑着把耳机又递近了些';
      }
      $('mini-progress').textContent = `${'♥ '.repeat(mini.hits)}${'♡ '.repeat(Math.max(0, 3 - mini.hits))}`;
      if (mini.hits + mini.misses >= 3) this.finishMiniGame();
    } else if (mini.kind === 'camera') {
      mini.hits = Math.abs(Math.sin(mini.time * 1.4)) < 0.5 ? 2 : 1;
      this.audio.sfx('camera');
      $('minigame').classList.add('camera-flash');
      window.setTimeout(() => $('minigame').classList.remove('camera-flash'), 180);
      window.setTimeout(() => this.finishMiniGame(), 180);
    } else {
      this.catchStar();
    }
  }

  private spawnStar(): void {
    const mini = this.mini;
    if (!mini || mini.kind !== 'stars' || mini.star || mini.finished) return;
    const star = document.createElement('button');
    star.className = 'meteor';
    star.setAttribute('aria-label', '接住流星');
    star.textContent = '★';
    const left = 8 + Math.random() * 68;
    const top = 8 + Math.random() * 48;
    star.style.left = `${left}%`;
    star.style.top = `${top}%`;
    star.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.catchStar();
    });
    $('star-field').append(star);
    mini.star = star;
    window.setTimeout(() => {
      if (this.mini?.star === star) {
        star.remove();
        this.mini.star = undefined;
      }
    }, 2100);
  }

  private catchStar(): void {
    const mini = this.mini;
    if (!mini || mini.kind !== 'stars' || mini.finished) return;
    if (!mini.star) this.spawnStar();
    if (!mini.star) return;
    mini.star.remove();
    mini.star = undefined;
    mini.hits += 1;
    this.audio.sfx('star');
    $('mini-progress').textContent = `${mini.hits} / 5`;
    $('mini-caption').textContent = STAR_MEMORIES[mini.hits - 1];
    if (mini.hits >= 5) this.finishMiniGame();
  }

  private finishMiniGame(): void {
    const mini = this.mini;
    if (!mini || mini.finished) return;
    mini.finished = true;
    mini.star?.remove();
    const node = mini.node;
    $('minigame').classList.add('hidden');
    $('minigame').replaceChildren();
    if (node.minigame === 'headphones') {
      this.addAffection(mini.hits >= 2 ? 10 : 0);
      this.addMemory('campus', '校园林荫道', '同一副耳机，同一拍心跳', '#d9949f');
    } else if (node.minigame === 'camera') {
      this.addAffection(mini.hits === 2 ? 5 : 0);
      this.addMemory('coast', '橘子海的旅行', '取景框里，刚好是并肩的我们', '#77aeb6');
    } else {
      this.addAffection(5);
      this.fireworksStartedAt = this.elapsed;
      this.audio.sfx('firework');
    }
    this.mini = undefined;
    if (node.next) this.goToNode(node.next);
  }

  private addMemory(id: string, title: string, detail: string, color: string): void {
    if (this.memories.some((memory) => memory.id === id)) return;
    this.memories.push({ id, title, detail, color });
    this.audio.sfx('success');
    this.toast(`解锁拍立得《${title}》`);
  }

  private unlockReunion(): void {
    if (this.reunion) return;
    this.reunion = true;
    this.followEnabled = true;
    this.addAffection(5);
    this.addMemory('station', '0804 站台重逢', '这一次，不再计算还有几天见面', '#d68d6c');
  }

  private addAffection(amount: number): void {
    this.affection = Math.min(100, this.affection + amount);
    this.updateHud();
  }

  private finishGame(): void {
    const hiddenReady = this.affection >= 100 && ['soda', 'cat', 'cafe', 'shell', 'mail'].every((flag) => this.flags.has(flag)) && this.memories.length >= 3;
    const ending: EndingId = hiddenReady ? 'hidden' : this.affection >= 80 ? 'true' : 'sweet';
    this.goToNode(`ending_${ending}`);
  }

  private showEnding(id: EndingId): void {
    this.ending = id;
    this.mode = 'ending';
    $('dialogue').classList.add('hidden');
    this.save();
    this.audio.sfx('firework');
    const dataUrl = this.renderPolaroid(id);
    this.openModal(`
      <div class="ending-content">
        <p class="eyebrow">${ENDINGS[id].badge}</p>
        <h2>${ENDINGS[id].title}</h2>
        <img id="ending-polaroid" src="${dataUrl}" alt="8 月 4 日纪念拍立得，可长按保存" />
        <div class="ending-actions">
          <a class="primary-button" href="${dataUrl}" download="我们的08月4日.png">保存纪念拍立得</a>
          <button id="ending-gallery" class="secondary-button">回看回忆相册</button>
          <button id="ending-replay" class="text-button">从第一章再玩一次</button>
        </div>
        <p class="save-hint">iPhone / iPad 可长按图片保存到相册</p>
      </div>
    `, true);
    $('ending-gallery').addEventListener('click', () => this.openGallery());
    $('ending-replay').addEventListener('click', () => {
      this.closeModal(true);
      $('title-screen').classList.remove('hidden');
      this.mode = 'title';
    });
  }

  private renderPolaroid(id: EndingId): string {
    const canvas = document.createElement('canvas');
    canvas.width = 750;
    canvas.height = 1050;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingEnabled = false;
    context.fillStyle = '#f8ead5';
    context.fillRect(0, 0, 750, 1050);
    for (let index = 0; index < 150; index += 1) {
      context.fillStyle = index % 2 ? 'rgba(119, 83, 75, 0.035)' : 'rgba(255, 255, 255, 0.12)';
      context.fillRect((index * 61) % 750, (index * 97) % 1050, 3, 3);
    }
    context.fillStyle = 'rgba(244, 200, 122, 0.62)';
    context.fillRect(280, 12, 190, 34);
    context.fillStyle = '#2c2333';
    context.fillRect(30, 30, 690, 510);
    const gradient = context.createLinearGradient(0, 30, 0, 540);
    gradient.addColorStop(0, '#303b5b');
    gradient.addColorStop(1, '#a56f79');
    context.fillStyle = gradient;
    context.fillRect(38, 38, 674, 494);
    for (let index = 0; index < 70; index += 1) {
      const x = 50 + (index * 83) % 640;
      const y = 50 + (index * 47) % 220;
      context.fillStyle = index % 4 === 0 ? '#f4c87a' : '#fff7e9';
      context.fillRect(x, y, index % 3 === 0 ? 4 : 2, index % 3 === 0 ? 4 : 2);
    }
    this.sprites.drawPortrait(context, 'xiaotao', 'love', 105, 180, 230);
    this.sprites.drawPortrait(context, 'xiaoyang', 'love', 415, 180, 230);
    context.fillStyle = '#e98394';
    context.font = '72px FusionPixel, monospace';
    context.textAlign = 'center';
    context.fillText('♥', 375, 360);
    context.fillStyle = '#f4c87a';
    context.font = '42px FusionPixel, monospace';
    context.fillText('08 · 04', 375, 490);
    context.textAlign = 'left';
    context.fillStyle = '#493441';
    context.font = '34px FusionPixel, monospace';
    context.fillText('小涛  &  小杨', 60, 610);
    context.fillStyle = '#8e515c';
    context.font = '22px FusionPixel, monospace';
    context.fillText(ENDINGS[id].badge, 60, 656);
    context.fillStyle = '#493441';
    context.font = '25px FusionPixel, monospace';
    const lines = wrapCanvasText(context, ENDINGS[id].letter, 630);
    lines.forEach((line, index) => context.fillText(line, 60, 710 + index * 39));
    context.strokeStyle = '#d7bfa7';
    context.lineWidth = 2;
    context.strokeRect(48, 676, 2, 240);
    context.fillStyle = '#e98394';
    context.font = '26px FusionPixel, monospace';
    context.fillText(`好感度 ${'♥'.repeat(Math.max(1, Math.round(this.affection / 20)))}`, 60, 988);
    context.textAlign = 'right';
    context.fillStyle = '#77534b';
    context.fillText('我们的像素物语', 690, 988);
    return canvas.toDataURL('image/png');
  }

  private renderMemoryPhoto(memory: Memory): string {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 112;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingEnabled = false;
    context.drawImage(sceneBackground(memory.id as SceneId), 0, 0, 192, 112);
    if (memory.id === 'station') {
      context.fillStyle = '#2c333f';
      context.fillRect(0, 9, 192, 20);
      context.fillStyle = '#efd6a1';
      for (let x = 8; x < 188; x += 24) context.fillRect(x, 13, 14, 8);
    }
    const outfit: OutfitId = memory.id === 'campus' ? 'campus' : 'daily';
    this.sprites.drawCharacter(context, 'xiaotao', outfit, 'down', 0, 76, 104);
    this.sprites.drawCharacter(context, 'xiaoyang', outfit, 'down', 0, 116, 104);
    context.fillStyle = '#e98394';
    context.fillRect(94, 64, 4, 4);
    context.fillRect(98, 64, 4, 4);
    context.fillRect(94, 68, 8, 4);
    context.fillRect(96, 72, 4, 4);
    return canvas.toDataURL('image/png');
  }

  private openGallery(): void {
    if (this.mode === 'title') return;
    const cards = this.memories.length ? this.memories.map((memory) => `
      <article class="memory-card" style="--memory-color:${memory.color}">
        <div class="memory-image"><img src="${this.renderMemoryPhoto(memory)}" alt="${escapeHtml(memory.title)}的像素回忆" /></div>
        <h3>${escapeHtml(memory.title)}</h3><p>${escapeHtml(memory.detail)}</p>
      </article>
    `).join('') : '<p class="empty-state">第一张拍立得，正藏在校园的旋律里。</p>';
    this.openModal(`<p class="eyebrow">OUR POLAROIDS</p><h2>我们的回忆相册</h2><div class="memory-grid">${cards}</div><p class="save-hint">已收集 ${this.memories.length} / 3 张拍立得</p><button id="gallery-close" class="secondary-button">合上相册</button>`);
    $('gallery-close').addEventListener('click', () => {
      if (this.mode === 'ending' && this.ending) this.showEnding(this.ending);
      else this.closeModal();
    });
  }

  private openSettings(): void {
    if (this.mode === 'title') return;
    const saveCode = this.makeSaveCode();
    this.openModal(`
      <p class="eyebrow">SETTINGS</p><h2>设置与跨设备存档</h2>
      <div class="settings-row"><span>对话头像</span><button id="portrait-toggle" class="secondary-button">${this.photoMode ? '真人像素滤镜' : '精致手绘立绘'}</button></div>
      <div class="settings-row"><span>触控按键</span><button id="touch-toggle" class="secondary-button">切换显示模式</button></div>
      <label class="save-code-label" for="save-code">存档码（复制到另一台设备即可同步）</label>
      <textarea id="save-code" rows="4">${saveCode}</textarea>
      <div class="settings-actions"><button id="copy-save" class="secondary-button">复制存档码</button><button id="import-save" class="secondary-button">导入存档码</button></div>
      <p class="save-hint">存档只包含剧情进度与设置，不包含真人原图。</p>
      <button class="primary-button" data-close>回到游戏</button>
    `);
    $('portrait-toggle').addEventListener('click', () => {
      this.photoMode = !this.photoMode;
      $('portrait-toggle').textContent = this.photoMode ? '真人像素滤镜' : '精致手绘立绘';
      if (this.currentNode?.speaker && this.currentNode.speaker !== 'narrator') this.setDialoguePortrait(this.currentNode.speaker, this.currentNode.expression ?? 'normal');
      this.save();
    });
    $('touch-toggle').addEventListener('click', () => {
      document.body.classList.toggle('force-touch');
      this.resizeCanvas();
    });
    $('copy-save').addEventListener('click', () => void this.copySaveCode());
    $('import-save').addEventListener('click', () => this.importSaveCode());
  }

  private openChapters(): void {
    this.openModal(`<p class="eyebrow">CHAPTERS</p><h2>章节快捷选择</h2><p>从喜欢的回忆开始，不会覆盖其他设备上的存档。</p><div class="chapter-grid">
      <button data-chapter="campus">一 / 二章 · 校园青春</button><button data-chapter="station">三章 · 0804 站台重逢</button>
      <button data-chapter="coast">四章 · 海滨旅行</button><button data-chapter="starlight">五章 · 8 月 4 日星空</button>
    </div><button class="text-button" data-close>返回</button>`);
    document.querySelectorAll<HTMLButtonElement>('[data-chapter]').forEach((button) => button.addEventListener('click', () => void this.startChapter(button.dataset.chapter as SceneId)));
  }

  private async startChapter(scene: SceneId): Promise<void> {
    await this.audio.unlock();
    this.closeModal();
    $('title-screen').classList.add('hidden');
    this.affection = scene === 'campus' ? 50 : 75;
    this.flags = new Set(scene === 'coast' || scene === 'starlight' ? ['campusMet', 'soda'] : []);
    this.memories = [];
    this.reunion = scene === 'coast' || scene === 'starlight';
    this.followEnabled = this.reunion;
    if (this.reunion) this.addMemory('station', '0804 站台重逢', '这一次，不再计算还有几天见面', '#d68d6c');
    const start = { campus: 'campus_start', station: 'station_start', coast: 'coast_start', starlight: 'starlight_start' }[scene];
    this.changeScene(scene);
    if (scene === 'campus') {
      this.mode = 'explore';
      this.updateHud();
    } else {
      this.goToNode(start);
    }
  }

  private openModal(content: string, ending = false): void {
    this.previousFocus = document.activeElement as HTMLElement;
    $('modal-card').innerHTML = content;
    $('modal').classList.remove('hidden');
    $('modal').classList.toggle('ending-modal', ending);
    $('modal-card').querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => this.closeModal()));
    this.input.clear();
  }

  private closeModal(force = false): void {
    if (this.mode === 'ending' && !force) return;
    $('modal').classList.add('hidden');
    $('modal').classList.remove('ending-modal');
    this.previousFocus?.focus();
  }

  private toggleMute(): void {
    const muted = this.audio.toggleMute();
    $('sound-button').textContent = muted ? '×' : '♫';
    this.toast(muted ? '配乐已静音' : '配乐已恢复');
  }

  private objective(): string {
    if (this.scene.id === 'campus') return this.flags.has('campusMet') ? '跟着耳机节拍，收藏校园回忆' : '可买汽水、摸橘猫 3 次，再去林荫道找小杨';
    if (this.scene.id === 'station') return this.reunion ? '和小杨一起，前往海滨旅行' : '去班次牌旁迎接 0804 次列车';
    if (this.scene.id === 'coast') {
      const remaining = ['cafe', 'shell', 'mail'].filter((flag) => !this.flags.has(flag)).length;
      return remaining ? `收集旅行记忆，还差 ${remaining} 份` : '去木栈桥拍下橘子海合照';
    }
    return '去露台中央，接住 5 颗许愿流星';
  }

  private updateHud(): void {
    $('chapter-label').textContent = CHAPTER_NAMES[this.scene.chapter - 1];
    $('affection').textContent = `♥ ${this.affection}`;
    $('objective').textContent = this.objective();
    $('touch-objective').textContent = '点击地面移动';
  }

  private toast(message: string): void {
    $('toast').textContent = message;
    $('toast').classList.add('visible');
    this.toastTimer = 3;
  }

  private updateCanvasCursor(event: PointerEvent): void {
    if (this.mode !== 'explore') {
      this.canvas.style.cursor = 'default';
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * this.canvas.width / rect.width;
    const y = (event.clientY - rect.top) * this.canvas.height / rect.height;
    const hovered = this.scene.objects.some((object) => this.isObjectActive(object.id)
      && Math.hypot(x - (object.x * TILE + 8), y - (object.y * TILE + 8)) < 20);
    this.canvas.style.cursor = hovered ? 'pointer' : 'crosshair';
  }

  private canvasPointer(event: PointerEvent): void {
    if (this.mode !== 'explore') return;
    const now = performance.now();
    if (now - this.lastPathAt < 90) return;
    this.lastPathAt = now;
    const rect = this.canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * this.canvas.width / rect.width;
    const y = (event.clientY - rect.top) * this.canvas.height / rect.height;
    const tile = nearestWalkable(this.scene, { x: Math.floor(x / TILE), y: Math.floor(y / TILE) });
    const start = { x: Math.floor(this.player.x / TILE), y: Math.floor(this.player.y / TILE) };
    this.path = findPath(this.scene, start, tile);
    const clicked = this.scene.objects.find((object) => Math.hypot(x - (object.x * TILE + 8), y - (object.y * TILE + 8)) < 20 && this.isObjectActive(object.id));
    this.pendingInteraction = clicked?.id;
  }

  private update(dt: number): void {
    this.elapsed += dt;
    const sunsetTarget = this.scene.id === 'coast' && ['cafe', 'shell', 'mail'].every((flag) => this.flags.has(flag)) ? 1 : 0;
    this.sunsetAmount += (sunsetTarget - this.sunsetAmount) * Math.min(1, dt * 1.4);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) $('toast').classList.remove('visible');
    }
    if (!$('modal').classList.contains('hidden')) return;
    if (this.mode === 'dialogue' && this.currentNode) {
      this.typeAccumulator += dt * 32;
      const target = Math.min(this.currentNode.text.length, Math.floor(this.typeAccumulator));
      if (target > this.typedCharacters) {
        this.typedCharacters = target;
        $('dialogue-text').textContent = this.currentNode.text.slice(0, target);
        if (target % 3 === 0) this.audio.sfx('text');
        if (target === this.currentNode.text.length) this.renderChoices();
      }
      this.updateBlink(dt);
    } else if (this.mode === 'explore') {
      this.updateMovement(dt);
    } else if (this.mode === 'cutscene' && this.cutscene) {
      this.cutscene.time += dt;
      if (this.cutscene.time >= this.cutscene.duration) this.finishCutscene();
    } else if (this.mode === 'minigame' && this.mini) {
      this.updateMini(dt);
    }
  }

  private updateBlink(dt: number): void {
    if (!this.currentNode || this.currentNode.speaker === 'narrator' || this.photoMode) return;
    const speaker = this.currentNode.speaker;
    const expression = this.currentNode.expression ?? 'normal';
    if (this.blinkRemaining > 0) {
      this.blinkRemaining -= dt;
      if (this.blinkRemaining <= 0) this.setDialoguePortrait(speaker, expression, false, this.mouthOpen);
      return;
    }
    this.blinkCountdown -= dt;
    if (this.blinkCountdown <= 0) {
      this.blinkCountdown = 3 + Math.random() * 2;
      this.blinkRemaining = 0.14;
      this.setDialoguePortrait(speaker, expression, true, this.mouthOpen);
      return;
    }
    const talking = this.typedCharacters < this.currentNode.text.length && !['happy', 'surprised'].includes(expression);
    this.mouthAccumulator += dt;
    if (this.mouthAccumulator >= 0.16) {
      this.mouthAccumulator = 0;
      const nextMouth = talking ? !this.mouthOpen : false;
      if (nextMouth !== this.mouthOpen) {
        this.mouthOpen = nextMouth;
        this.setDialoguePortrait(speaker, expression, false, this.mouthOpen);
      }
    }
  }

  private updateMovement(dt: number): void {
    const direction = this.input.direction;
    let dx = direction.x;
    let dy = direction.y;
    if (dx || dy) {
      this.path = [];
      this.pendingInteraction = undefined;
    } else if (this.path.length) {
      const target = this.path[0];
      const targetX = target.x * TILE + 8;
      const targetY = target.y * TILE + 8;
      dx = targetX - this.player.x;
      dy = targetY - this.player.y;
      if (Math.hypot(dx, dy) < 2) {
        this.path.shift();
        dx = 0;
        dy = 0;
      }
    }
    const length = Math.hypot(dx, dy);
    this.player.walking = length > 0.01;
    if (length > 0.01) {
      dx /= length;
      dy /= length;
      const speed = 70 * dt;
      const nextX = this.player.x + dx * speed;
      const nextY = this.player.y + dy * speed;
      if (this.canStand(nextX, this.player.y)) this.player.x = nextX;
      if (this.canStand(this.player.x, nextY)) this.player.y = nextY;
      this.player.direction = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up';
      this.historyAccumulator += dt;
      if (this.historyAccumulator > 0.055) {
        this.history.unshift({ x: this.player.x, y: this.player.y });
        this.history = this.history.slice(0, 36);
        this.historyAccumulator = 0;
      }
    }
    if (this.pendingInteraction) {
      const object = objectById(this.scene, this.pendingInteraction);
      if (object && Math.hypot(this.player.x - (object.x * TILE + 8), this.player.y - (object.y * TILE + 8)) < 31) {
        const interaction = this.pendingInteraction;
        this.pendingInteraction = undefined;
        this.path = [];
        this.interact(interaction);
      }
    }
    this.updateFollower(dt);
  }

  private updateFollower(dt: number): void {
    if (!this.followEnabled) {
      this.followerPath = [];
      return;
    }
    const historyTarget = this.history[Math.min(10, this.history.length - 1)] ?? { x: this.player.x + 16, y: this.player.y };
    const target = this.followerPath[0] ?? historyTarget;
    const targetX = 'x' in target && 'y' in target && this.followerPath.length ? target.x * TILE + 8 : target.x;
    const targetY = 'x' in target && 'y' in target && this.followerPath.length ? target.y * TILE + 8 : target.y;
    const dx = targetX - this.follower.x;
    const dy = targetY - this.follower.y;
    const distance = Math.hypot(dx, dy);
    if (this.followerPath.length && distance < 2) {
      this.followerPath.shift();
      return;
    }
    this.follower.walking = distance > 3;
    if (distance <= 3) return;
    const speed = Math.min(distance, 76 * dt);
    const nextX = this.follower.x + dx / distance * speed;
    const nextY = this.follower.y + dy / distance * speed;
    let moved = false;
    if (this.canStand(nextX, this.follower.y)) {
      this.follower.x = nextX;
      moved = true;
    }
    if (this.canStand(this.follower.x, nextY)) {
      this.follower.y = nextY;
      moved = true;
    }
    this.follower.direction = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up';
    if (!moved && distance > 8) {
      const start = { x: Math.floor(this.follower.x / TILE), y: Math.floor(this.follower.y / TILE) };
      const goal = nearestWalkable(this.scene, { x: Math.floor(historyTarget.x / TILE), y: Math.floor(historyTarget.y / TILE) });
      this.followerPath = findPath(this.scene, start, goal);
    }
  }

  private canStand(x: number, y: number): boolean {
    return isTileWalkable(this.scene, Math.floor(x / TILE), Math.floor(y / TILE));
  }

  private updateMini(dt: number): void {
    const mini = this.mini!;
    mini.time += dt;
    if (mini.finished) return;
    if (mini.kind === 'headphones') {
      const marker = $('rhythm-marker');
      if (marker) marker.style.left = `${(Math.sin(mini.time * 2.3) * 0.5 + 0.5) * 94}%`;
    } else if (mini.kind === 'camera') {
      const frame = $('focus-frame');
      if (frame) {
        frame.style.left = `${(Math.sin(mini.time * 1.4) * 0.5 + 0.5) * 55}%`;
        frame.style.top = `${(Math.cos(mini.time * 1.1) * 0.5 + 0.5) * 28}%`;
      }
    } else if (!mini.star) {
      this.spawnStar();
    }
  }

  private loop(time: number): void {
    const dt = Math.min((time - (this.lastTime || time)) / 1000, 0.05);
    this.lastTime = time;
    this.update(dt);
    this.render();
    requestAnimationFrame((next) => this.loop(next));
  }

  private render(): void {
    this.context.imageSmoothingEnabled = false;
    this.context.drawImage(sceneBackground(this.scene.id), 0, 0);
    if (this.scene.id === 'campus') this.renderCampus();
    else if (this.scene.id === 'station') this.renderStation();
    else if (this.scene.id === 'coast') this.renderCoast();
    else this.renderStarlight();
    this.renderObjects();
    const actors: { y: number; draw: () => void }[] = [];
    const outfit: OutfitId = this.scene.id === 'campus' ? 'campus' : 'daily';
    const frame = this.player.walking ? Math.floor(this.elapsed * 8) % 4 : 0;
    actors.push({ y: this.player.y, draw: () => this.sprites.drawCharacter(this.context, 'xiaotao', outfit, this.player.direction, frame, this.player.x, this.player.y) });
    if (this.scene.id === 'campus' || this.followEnabled) {
      const followerFrame = this.follower.walking ? Math.floor(this.elapsed * 8 + 1) % 4 : 0;
      const position = this.followEnabled ? this.follower : { x: this.scene.npc.x * TILE + 8, y: this.scene.npc.y * TILE + 8, direction: 'down' as Direction, walking: false };
      actors.push({ y: position.y, draw: () => this.sprites.drawCharacter(this.context, 'xiaoyang', outfit, position.direction, followerFrame, position.x, position.y) });
    }
    actors.sort((a, b) => a.y - b.y).forEach((actor) => actor.draw());
    this.renderMarkers();
    if (this.mode === 'ending' || ['starlight_confession', 'starlight_letter'].includes(this.currentNode?.id ?? '')) this.renderFireworks();
  }

  private renderCampus(): void {
    const context = this.context;
    for (let layer = 0; layer < 2; layer += 1) {
      for (let index = 0; index < 9; index += 1) {
        const speed = layer ? 14 : 8;
        const x = (index * 47 + this.elapsed * speed + layer * 19) % 410 - 12;
        const y = 32 + (index * 31 + this.elapsed * (4 + layer * 3)) % 154;
        context.fillStyle = layer ? '#f2c3c0' : index % 2 ? '#e9b3b3' : '#d8d791';
        context.fillRect(Math.floor(x), Math.floor(y), layer ? 3 : 2, 2);
      }
    }
  }

  private renderStation(): void {
    const context = this.context;
    const trainX = this.cutscene?.kind === 'train' ? Math.min(0, 300 - this.cutscene.time * 110) : this.reunion ? 0 : -390;
    context.fillStyle = '#2c333f';
    context.fillRect(Math.floor(trainX), 18, 380, 40);
    context.fillStyle = '#efd6a1';
    for (let x = 12; x < 360; x += 42) {
      context.fillRect(Math.floor(trainX + x), 25, 26, 16);
      context.fillStyle = '#f4c87a';
      context.fillRect(Math.floor(trainX + x + 3), 28, 3, 10);
      context.fillStyle = '#efd6a1';
    }
    context.fillStyle = '#d47f69';
    context.fillRect(Math.floor(trainX), 52, 380, 3);
    if (this.cutscene?.kind === 'train') {
      context.fillStyle = '#f4c87a';
      const glow = 2 + Math.floor(this.cutscene.time * 3) % 3;
      context.fillRect(0, 58, 384, glow);
    }
  }

  private renderCoast(): void {
    const context = this.context;
    for (let layer = 0; layer < 2; layer += 1) {
      context.fillStyle = layer ? '#c2e1d4' : '#a8d4c8';
      for (let y = 12 + layer * 7; y < 76; y += 15) {
        for (let x = (y % 30) - 20; x < 384; x += 48) {
          const offset = Math.floor(Math.sin(this.elapsed * (1.4 + layer * 0.6) + x) * (4 + layer * 2));
          context.fillRect(x + offset, y, 18 + layer * 6, 2);
        }
      }
    }
    context.strokeStyle = '#526f78';
    for (let index = 0; index < 3; index += 1) {
      const x = Math.floor((index * 123 + this.elapsed * 11) % 410) - 10;
      const y = 22 + index * 13;
      context.beginPath();
      context.moveTo(x - 5, y);
      context.lineTo(x, y - 3);
      context.lineTo(x + 5, y);
      context.stroke();
    }
    context.fillStyle = 'rgba(247, 233, 208, 0.65)';
    for (let index = 0; index < 3; index += 1) {
      const drift = Math.floor(Math.sin(this.elapsed * 1.8 + index) * 3);
      context.fillRect(108 + drift, 94 - index * 5, 2, 3);
    }
    if (this.sunsetAmount > 0.01) {
      context.fillStyle = `rgba(240, 155, 112, ${this.sunsetAmount * 0.22})`;
      context.fillRect(0, 0, 384, 224);
      context.fillStyle = `rgba(244, 200, 122, ${this.sunsetAmount * 0.55})`;
      context.fillRect(290, 24, 20, 20);
    }
  }

  private renderStarlight(): void {
    const context = this.context;
    for (let index = 0; index < 72; index += 1) {
      const x = (index * 71) % 380;
      const y = (index * 37) % 104;
      const shimmer = Math.sin(this.elapsed * (1.2 + index % 4 * 0.25) + index);
      const size = shimmer > 0.55 ? 2 : 1;
      context.globalAlpha = 0.45 + Math.max(0, shimmer) * 0.55;
      context.fillStyle = index % 5 === 0 ? '#f4c87a' : '#c7d3dd';
      context.fillRect(x, y, size, size);
    }
    context.globalAlpha = 1;
    for (let x = 30; x < 370; x += 28) {
      const y = 78 + Math.sin((x - 20) / 344 * Math.PI) * 22;
      context.globalAlpha = 0.12 + Math.sin(this.elapsed * 2 + x) * 0.03;
      context.fillStyle = '#f4c87a';
      context.fillRect(x - 4, Math.floor(y) - 4, 11, 12);
      context.globalAlpha = 1;
      context.fillRect(x, Math.floor(y), 3, 4);
    }
    for (let index = 0; index < 18; index += 1) {
      const x = (index * 61 + Math.sin(this.elapsed * 0.8 + index) * 14 + 384) % 384;
      const y = 110 + (index * 23) % 95 + Math.sin(this.elapsed + index * 2) * 4;
      context.globalAlpha = 0.35 + Math.max(0, Math.sin(this.elapsed * 2 + index)) * 0.65;
      context.fillStyle = '#d9d485';
      context.fillRect(Math.floor(x), Math.floor(y), index % 4 === 0 ? 2 : 1, 1);
    }
    context.globalAlpha = 1;
  }

  private renderObjects(): void {
    const context = this.context;
    if (this.scene.id === 'campus') {
      context.fillStyle = '#e7ddd0'; context.fillRect(56, 88, 20, 30);
      context.fillStyle = '#8e515c'; context.fillRect(60, 92, 12, 8);
      context.fillStyle = '#f4c87a'; context.fillRect(62, 104, 8, 8);
      context.fillStyle = '#c97f52'; context.fillRect(298, 158, 14, 8);
      context.fillRect(302, 153, 8, 6); context.fillRect(300, 151, 2, 3); context.fillRect(308, 151, 2, 3);
    } else if (this.scene.id === 'coast') {
      context.fillStyle = '#f4eee3'; context.fillRect(104, 102, 10, 8);
      context.fillStyle = '#77534b'; context.fillRect(106, 100, 6, 2);
      context.fillStyle = '#e7d8b8'; context.fillRect(272, 108, 12, 8);
      context.fillStyle = '#8e515c'; context.fillRect(140, 152, 8, 5);
    } else if (this.scene.id === 'starlight') {
      context.fillStyle = '#f4c87a'; context.fillRect(196, 72, 4, 4);
    }
  }

  private renderMarkers(): void {
    if (this.mode !== 'explore') return;
    const context = this.context;
    for (const object of this.scene.objects) {
      if (!this.isObjectActive(object.id)) continue;
      if (object.id === 'xiaoyang' && this.followEnabled) continue;
      const x = object.x * TILE + 8;
      const y = object.y * TILE - 12 + Math.sin(this.elapsed * 4) * 2;
      context.fillStyle = object.id === 'wish' || object.id === 'photo' ? '#f4c87a' : '#fff7e9';
      context.fillRect(Math.floor(x - 4), Math.floor(y - 5), 9, 9);
      context.fillStyle = '#8e515c';
      context.font = '8px monospace';
      context.textAlign = 'center';
      context.fillText('!', x, y + 2);
    }
    context.textAlign = 'left';
  }

  private renderFireworks(): void {
    const context = this.context;
    for (let burst = 0; burst < 4; burst += 1) {
      const cx = 70 + burst * 82;
      const cy = 42 + (burst % 2) * 24;
      const phase = (this.elapsed * 0.65 + burst * 0.23) % 1;
      const radius = phase * 35;
      context.globalAlpha = 1 - phase;
      for (let ray = 0; ray < 16; ray += 1) {
        const angle = ray / 16 * Math.PI * 2;
        context.fillStyle = ['#f4c87a', '#e98394', '#a6d4ca', '#c3b4e3'][burst];
        context.fillRect(Math.floor(cx + Math.cos(angle) * radius), Math.floor(cy + Math.sin(angle) * radius), 2, 2);
      }
    }
    const age = this.elapsed - this.fireworksStartedAt;
    if (age >= 0) {
      const progress = Math.min(1, age / 1.25);
      const eased = 1 - (1 - progress) ** 3;
      let column = 0;
      FIREWORK_SHAPES.forEach((shape, shapeIndex) => {
        const width = Math.max(...shape.map((row) => row.length));
        for (let row = 0; row < shape.length; row += 1) {
          for (let col = 0; col < shape[row].length; col += 1) {
            if (shape[row][col] !== '1') continue;
            const targetX = 160 + (column + col) * 3;
            const targetY = 24 + row * 3;
            context.globalAlpha = Math.min(1, age * 1.5) * (0.75 + Math.sin(this.elapsed * 5 + row + col) * 0.25);
            context.fillStyle = shapeIndex === 4 ? '#ff9da9' : shapeIndex === 1 ? '#fff7e9' : '#f4c87a';
            context.fillRect(Math.floor(192 + (targetX - 192) * eased), Math.floor(70 + (targetY - 70) * eased), 3, 3);
          }
        }
        column += width + 1;
      });
    }
    context.globalAlpha = 1;
  }

  private resizeCanvas(): void {
    const panel = $('world-panel');
    const availableWidth = panel.clientWidth;
    const scale = Math.max(1, Math.min(4, Math.floor(availableWidth / 384)));
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && availableWidth >= 768) {
      this.canvas.style.width = `${384 * scale}px`;
      this.canvas.style.height = `${224 * scale}px`;
    } else {
      this.canvas.style.width = '100%';
      this.canvas.style.height = 'auto';
    }
  }

  private save(): void {
    const data: SaveData = { version: 1, scene: this.scene.id, affection: this.affection, flags: [...this.flags], memories: this.memories, photoMode: this.photoMode, reunion: this.reunion };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* Private browsing can deny storage. */ }
  }

  private readSave(): SaveData | undefined {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return undefined;
      return parseSaveData(JSON.parse(raw));
    } catch { return undefined; }
  }

  private makeSaveCode(): string {
    const data: SaveData = { version: 1, scene: this.scene.id, affection: this.affection, flags: [...this.flags], memories: this.memories, photoMode: this.photoMode, reunion: this.reunion };
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
  }

  private async copySaveCode(): Promise<void> {
    const textarea = $<HTMLTextAreaElement>('save-code');
    textarea.select();
    try {
      await navigator.clipboard.writeText(textarea.value);
      this.toast('存档码已复制');
    } catch {
      document.execCommand('copy');
      this.toast('存档码已选中，可手动复制');
    }
  }

  private importSaveCode(): void {
    try {
      const textarea = $<HTMLTextAreaElement>('save-code');
      const binary = atob(textarea.value.trim());
      const data = parseSaveData(JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)))));
      if (!data) throw new Error('Invalid save');
      this.affection = Math.max(0, Math.min(100, Number(data.affection) || 60));
      this.flags = new Set(data.flags);
      this.memories = data.memories;
      this.photoMode = Boolean(data.photoMode);
      this.reunion = Boolean(data.reunion);
      this.followEnabled = this.reunion;
      this.changeScene(data.scene);
      this.closeModal();
      this.mode = 'explore';
      this.save();
      this.updateHud();
      this.toast('存档导入成功');
    } catch {
      this.toast('存档码无效，请检查是否完整复制');
    }
  }

  private installQaApi(): void {
    if (!new URLSearchParams(window.location.search).has('qa')) return;
    window.__0804_QA__ = {
      getState: () => ({
        mode: this.mode,
        scene: this.scene.id,
        node: this.currentNode?.id,
        typed: this.typedCharacters,
        affection: this.affection,
        flags: [...this.flags],
        ending: this.ending,
        player: { x: this.player.x, y: this.player.y },
        follower: { x: this.follower.x, y: this.follower.y },
        followEnabled: this.followEnabled,
        reunion: this.reunion,
        memories: this.memories.length,
        catPets: this.catPets,
        miniKind: this.mini?.kind,
        miniHits: this.mini?.hits ?? 0,
        cutscene: this.cutscene?.kind,
        outfit: this.scene.id === 'campus' ? 'campus' : 'daily',
        audio: this.audio.contextState(),
        fontLoaded: document.fonts.check('12px FusionPixel'),
        offlineReady: this.offlineReady,
        cacheSize: backgroundCacheSize(),
      }),
    };
  }

  private installSmokeApi(): void {
    if (!new URLSearchParams(window.location.search).has('smoke')) return;
    window.__0804 = {
      getState: () => ({ mode: this.mode, scene: this.scene.id, node: this.currentNode?.id, typed: this.typedCharacters, affection: this.affection, flags: [...this.flags], ending: this.ending }),
      interact: (id) => this.interact(id),
      advance: () => this.handleAction(),
      choose: (index) => this.choose(index),
      completeMiniGame: (success = true) => {
        if (this.mini) this.mini.hits = success ? (this.mini.kind === 'stars' ? 5 : this.mini.kind === 'camera' ? 2 : 3) : 0;
        this.finishMiniGame();
      },
      skipCutscene: () => this.finishCutscene(),
      startChapter: (scene) => void this.startChapter(scene),
    };
  }
}

async function bootstrap(): Promise<void> {
  document.querySelector<HTMLElement>('#app')!.innerHTML = gameLayout();
  await document.fonts.ready;
  const game = new LovePixelGame();
  await game.init();
}

void bootstrap();

export type SceneId = 'campus' | 'station' | 'coast' | 'starlight';
export type InteractionId = 'xiaoyang' | 'vending' | 'cat' | 'arrival' | 'schedule' | 'cafe' | 'shell' | 'mail' | 'photo' | 'wish';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneObject extends Point {
  id: InteractionId;
  label: string;
}

export interface SceneDefinition {
  id: SceneId;
  chapter: number;
  title: string;
  location: string;
  width: number;
  height: number;
  spawn: Point;
  npc: Point;
  obstacles: Rect[];
  objects: SceneObject[];
}

export const SCENES: Record<SceneId, SceneDefinition> = {
  campus: {
    id: 'campus', chapter: 1, title: '风吹过操场的那一秒', location: '晴朗午后 · 校园林荫道', width: 24, height: 14,
    spawn: { x: 6, y: 10 }, npc: { x: 14, y: 9 },
    obstacles: [
      { x: 1, y: 1, w: 10, h: 3 }, { x: 20, y: 1, w: 3, h: 4 },
      { x: 1, y: 5, w: 2, h: 2 }, { x: 19, y: 5, w: 2, h: 2 },
      { x: 13, y: 7, w: 4, h: 1 }, { x: 2, y: 11, w: 2, h: 1 },
    ],
    objects: [
      { id: 'vending', x: 4, y: 6, label: '买一瓶冰汽水' },
      { id: 'cat', x: 19, y: 10, label: '摸摸校园橘猫' },
      { id: 'xiaoyang', x: 14, y: 9, label: '和小杨说话' },
    ],
  },
  station: {
    id: 'station', chapter: 3, title: '0804 次列车 · 奔赴你的方向', location: '暖橘黄昏 · 重逢站台', width: 24, height: 14,
    spawn: { x: 8, y: 10 }, npc: { x: 17, y: 8 },
    obstacles: [
      { x: 1, y: 1, w: 22, h: 3 }, { x: 1, y: 4, w: 4, h: 2 },
      { x: 18, y: 5, w: 4, h: 1 }, { x: 2, y: 9, w: 3, h: 1 },
      { x: 20, y: 10, w: 2, h: 2 },
    ],
    objects: [
      { id: 'schedule', x: 6, y: 6, label: '查看 0804 次班次牌' },
      { id: 'arrival', x: 13, y: 7, label: '等待列车进站' },
      { id: 'xiaoyang', x: 17, y: 8, label: '和小杨贴贴' },
    ],
  },
  coast: {
    id: 'coast', chapter: 4, title: '把海风与咖啡香装进行李箱', location: '晴空海滨 · 旅行小镇', width: 24, height: 14,
    spawn: { x: 11, y: 11 }, npc: { x: 12, y: 11 },
    obstacles: [
      { x: 1, y: 1, w: 10, h: 4 }, { x: 14, y: 1, w: 9, h: 4 },
      { x: 2, y: 5, w: 4, h: 3 }, { x: 18, y: 5, w: 3, h: 2 },
      { x: 4, y: 10, w: 3, h: 2 }, { x: 18, y: 10, w: 2, h: 2 },
    ],
    objects: [
      { id: 'cafe', x: 7, y: 7, label: '点两杯热饮' },
      { id: 'shell', x: 17, y: 7, label: '挑一枚海风贝壳' },
      { id: 'mail', x: 9, y: 10, label: '寄出 08·04 明信片' },
      { id: 'photo', x: 12, y: 5, label: '在木栈桥拍合照' },
    ],
  },
  starlight: {
    id: 'starlight', chapter: 5, title: '星空之下，幸好一直是你', location: '8 月 4 日 · 山顶星河露台', width: 24, height: 14,
    spawn: { x: 12, y: 11 }, npc: { x: 13, y: 11 },
    obstacles: [
      { x: 1, y: 1, w: 4, h: 4 }, { x: 20, y: 1, w: 3, h: 4 },
      { x: 2, y: 9, w: 3, h: 3 }, { x: 20, y: 9, w: 3, h: 3 },
      { x: 7, y: 3, w: 2, h: 1 }, { x: 16, y: 3, w: 2, h: 1 },
    ],
    objects: [{ id: 'wish', x: 12, y: 5, label: '接住 8 月 4 日的流星' }],
  },
};

export function isTileWalkable(scene: SceneDefinition, x: number, y: number): boolean {
  if (x <= 0 || y <= 0 || x >= scene.width - 1 || y >= scene.height - 1) return false;
  return !scene.obstacles.some((rect) => x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h);
}

export function objectById(scene: SceneDefinition, id: InteractionId): SceneObject | undefined {
  return scene.objects.find((object) => object.id === id);
}

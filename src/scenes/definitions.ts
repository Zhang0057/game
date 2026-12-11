export type SceneId = 'campus' | 'beijing' | 'tianjin' | 'qingdao' | 'xian' | 'station' | 'starlight';
export type InteractionId = 'xiaoyang' | 'vending' | 'cat' | 'blackboard' | 'beijing_snack' | 'beijing_tree' | 'beijing_wall' | 'tianjin_food' | 'tianjin_music' | 'tianjin_wheel' | 'qingdao_cafe' | 'qingdao_shell' | 'qingdao_mail' | 'photo' | 'xian_food' | 'xian_lantern' | 'xian_wall' | 'arrival' | 'schedule' | 'wish' | 'telescope';

export interface Point { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface SceneObject extends Point { id: InteractionId; label: string }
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

export const SCENE_ORDER: SceneId[] = ['campus', 'beijing', 'tianjin', 'qingdao', 'xian', 'station', 'starlight'];
export const CITY_FLAGS = ['beijing_snack', 'beijing_tree', 'beijing_wall', 'tianjin_food', 'tianjin_music', 'tianjin_wheel', 'qingdao_cafe', 'qingdao_shell', 'qingdao_mail', 'xian_food', 'xian_lantern', 'xian_wall'] as const;
export const SAVE_FLAGS = ['campusMet', 'soda', 'cat', 'blackboard', ...CITY_FLAGS, 'telescope'] as const;

export const SCENES: Record<SceneId, SceneDefinition> = {
  campus: {
    id: 'campus', chapter: 1, title: '盛夏毕业季', location: '高中毕业 · 校园林荫道', width: 24, height: 14,
    spawn: { x: 6, y: 10 }, npc: { x: 14, y: 9 },
    obstacles: [{ x: 1, y: 1, w: 10, h: 3 }, { x: 20, y: 1, w: 3, h: 4 }, { x: 1, y: 5, w: 2, h: 2 }, { x: 19, y: 5, w: 2, h: 2 }, { x: 13, y: 7, w: 4, h: 1 }, { x: 2, y: 11, w: 2, h: 1 }],
    objects: [{ id: 'vending', x: 4, y: 6, label: '买一瓶冰汽水' }, { id: 'cat', x: 19, y: 10, label: '摸摸校园橘猫' }, { id: 'blackboard', x: 18, y: 6, label: '看看毕业黑板报' }, { id: 'xiaoyang', x: 14, y: 9, label: '和小杨说话' }],
  },
  beijing: {
    id: 'beijing', chapter: 2, title: '红墙与晚风', location: '大学旅途 · 北京', width: 24, height: 14,
    spawn: { x: 5, y: 10 }, npc: { x: 6, y: 10 },
    obstacles: [{ x: 1, y: 1, w: 22, h: 3 }, { x: 1, y: 5, w: 3, h: 2 }, { x: 20, y: 5, w: 3, h: 2 }, { x: 11, y: 7, w: 2, h: 1 }, { x: 2, y: 11, w: 2, h: 1 }],
    objects: [{ id: 'beijing_snack', x: 6, y: 6, label: '买两串冰糖葫芦' }, { id: 'beijing_tree', x: 10, y: 9, label: '在老树下看鸽子' }, { id: 'beijing_wall', x: 16, y: 6, label: '去红墙下合影' }, { id: 'xiaoyang', x: 6, y: 10, label: '和小杨贴贴' }],
  },
  tianjin: {
    id: 'tianjin', chapter: 3, title: '海河与天津之眼', location: '大学旅途 · 天津', width: 24, height: 14,
    spawn: { x: 6, y: 10 }, npc: { x: 7, y: 10 },
    obstacles: [{ x: 1, y: 1, w: 7, h: 3 }, { x: 17, y: 1, w: 6, h: 3 }, { x: 1, y: 5, w: 4, h: 2 }, { x: 19, y: 5, w: 4, h: 2 }, { x: 20, y: 10, w: 2, h: 2 }],
    objects: [{ id: 'tianjin_food', x: 6, y: 8, label: '分享双蛋煎饼果子' }, { id: 'tianjin_music', x: 11, y: 6, label: '在洋楼街角听小曲' }, { id: 'tianjin_wheel', x: 16, y: 7, label: '看天津之眼亮灯' }, { id: 'xiaoyang', x: 7, y: 10, label: '和小杨贴贴' }],
  },
  qingdao: {
    id: 'qingdao', chapter: 4, title: '红瓦绿树与橘子海', location: '大学旅途 · 青岛', width: 24, height: 14,
    spawn: { x: 11, y: 11 }, npc: { x: 12, y: 11 },
    obstacles: [{ x: 1, y: 1, w: 10, h: 4 }, { x: 14, y: 1, w: 9, h: 4 }, { x: 2, y: 5, w: 4, h: 3 }, { x: 18, y: 5, w: 3, h: 2 }, { x: 4, y: 10, w: 3, h: 2 }, { x: 18, y: 10, w: 2, h: 2 }],
    objects: [{ id: 'qingdao_cafe', x: 7, y: 7, label: '点两杯热饮' }, { id: 'qingdao_shell', x: 17, y: 7, label: '挑一枚海风贝壳' }, { id: 'qingdao_mail', x: 9, y: 10, label: '寄出 08·04 明信片' }, { id: 'photo', x: 12, y: 5, label: '在青岛栈桥拍合照' }, { id: 'xiaoyang', x: 12, y: 11, label: '和小杨贴贴' }],
  },
  xian: {
    id: 'xian', chapter: 5, title: '长安的万家灯火', location: '大学旅途 · 西安', width: 24, height: 14,
    spawn: { x: 6, y: 10 }, npc: { x: 7, y: 10 },
    obstacles: [{ x: 1, y: 1, w: 22, h: 3 }, { x: 1, y: 6, w: 4, h: 2 }, { x: 19, y: 6, w: 4, h: 2 }, { x: 9, y: 5, w: 1, h: 1 }, { x: 15, y: 5, w: 1, h: 1 }, { x: 2, y: 11, w: 2, h: 1 }],
    objects: [{ id: 'xian_food', x: 6, y: 8, label: '分享肉夹馍和桂花糕' }, { id: 'xian_lantern', x: 11, y: 7, label: '走过灯笼长廊' }, { id: 'xian_wall', x: 17, y: 6, label: '在古城墙看灯火' }, { id: 'xiaoyang', x: 7, y: 10, label: '和小杨贴贴' }],
  },
  station: {
    id: 'station', chapter: 6, title: '0804 次的奔赴与底气', location: '毕业后 · 暖橘重逢站台', width: 24, height: 14,
    spawn: { x: 8, y: 10 }, npc: { x: 17, y: 8 },
    obstacles: [{ x: 1, y: 1, w: 22, h: 3 }, { x: 1, y: 4, w: 4, h: 2 }, { x: 18, y: 5, w: 4, h: 1 }, { x: 2, y: 9, w: 3, h: 1 }, { x: 20, y: 10, w: 2, h: 2 }],
    objects: [{ id: 'schedule', x: 6, y: 6, label: '查看 0804 次班次牌' }, { id: 'arrival', x: 13, y: 7, label: '等待列车进站' }, { id: 'xiaoyang', x: 17, y: 8, label: '和小杨贴贴' }],
  },
  starlight: {
    id: 'starlight', chapter: 7, title: '星空之下，一直是你', location: '8 月 4 日 · 山顶星河露台', width: 24, height: 14,
    spawn: { x: 12, y: 11 }, npc: { x: 13, y: 11 },
    obstacles: [{ x: 1, y: 1, w: 4, h: 4 }, { x: 20, y: 1, w: 3, h: 4 }, { x: 2, y: 9, w: 3, h: 3 }, { x: 20, y: 9, w: 3, h: 3 }, { x: 7, y: 3, w: 2, h: 1 }, { x: 16, y: 3, w: 2, h: 1 }],
    objects: [{ id: 'wish', x: 12, y: 6, label: '接住 8 月 4 日的流星' }, { id: 'telescope', x: 18, y: 7, label: '看看观星望远镜' }, { id: 'xiaoyang', x: 13, y: 11, label: '和小杨贴贴' }],
  },
};

export function isTileWalkable(scene: SceneDefinition, x: number, y: number): boolean {
  if (x <= 0 || y <= 0 || x >= scene.width - 1 || y >= scene.height - 1) return false;
  return !scene.obstacles.some((rect) => x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h);
}

export function objectById(scene: SceneDefinition, id: InteractionId): SceneObject | undefined {
  return scene.objects.find((object) => object.id === id);
}

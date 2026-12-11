import type { CharacterId, OutfitId } from '../config/coupleConfig';
import type { Direction, Expression } from './characterArt';
import { registerTileAtlas } from '../scenes/backgrounds';
import type { SceneId } from '../scenes/definitions';

const DIRECTION_ROW: Record<Direction, number> = { down: 0, left: 1, right: 2, up: 3 };
const EXPRESSION_COLUMN: Record<Expression, number> = { normal: 0, happy: 1, blush: 2, surprised: 3, love: 4, miss: 5 };
export const ACTIONS = ['idle', 'breathe', 'run_left', 'run_right', 'sit', 'gift', 'camera', 'heart'] as const;
export type SpriteAction = (typeof ACTIONS)[number];

export class SpriteLibrary {
  private images = new Map<string, HTMLImageElement>();

  async load(): Promise<void> {
    const names: string[] = [];
    for (const character of ['xiaotao', 'xiaoyang']) {
      names.push(`${character}_portraits.png`, `${character}_campus_portraits.png`, `${character}_photo_avatar.png`, `${character}_photo_polaroid.png`);
      for (const outfit of ['campus', 'daily']) names.push(`${character}_${outfit}_walk.png`, `${character}_${outfit}_actions.png`);
    }
    for (const scene of ['campus', 'beijing', 'tianjin', 'qingdao', 'xian', 'station', 'starlight']) names.push(`tiles_${scene}.png`);
    await Promise.all(names.map(async (name) => {
      const image = new Image();
      image.src = `${import.meta.env.BASE_URL}assets/art/${name}`;
      await image.decode();
      this.images.set(name, image);
      if (name.startsWith('tiles_')) registerTileAtlas(name.slice(6, -4) as SceneId, image);
    }));
  }

  portrait(character: CharacterId, outfit: OutfitId = 'daily', photo = false): HTMLImageElement {
    const suffix = photo ? 'photo_avatar' : outfit === 'campus' ? 'campus_portraits' : 'portraits';
    return this.images.get(`${character}_${suffix}.png`)!;
  }

  photoPolaroid(character: CharacterId): HTMLImageElement {
    return this.images.get(`${character}_photo_polaroid.png`)!;
  }

  drawCharacter(context: CanvasRenderingContext2D, character: CharacterId, outfit: OutfitId, direction: Direction, frame: number, x: number, y: number): void {
    const image = this.images.get(`${character}_${outfit}_walk.png`)!;
    context.drawImage(image, (frame % 4) * 24, DIRECTION_ROW[direction] * 32, 24, 32, Math.floor(x - 12), Math.floor(y - 31), 24, 32);
  }

  drawAction(context: CanvasRenderingContext2D, character: CharacterId, outfit: OutfitId, action: SpriteAction, x: number, y: number, scale = 1): void {
    const image = this.images.get(`${character}_${outfit}_actions.png`)!;
    const size = 24 * scale;
    context.drawImage(image, ACTIONS.indexOf(action) * 24, 0, 24, 32, Math.floor(x - 12 * scale), Math.floor(y - 31 * scale), size, 32 * scale);
  }

  drawPortrait(context: CanvasRenderingContext2D, character: CharacterId, expression: Expression, x: number, y: number, width: number, outfit: OutfitId = 'daily', photo = false): void {
    const image = this.portrait(character, outfit, photo);
    const column = photo ? 0 : EXPRESSION_COLUMN[expression];
    const sourceWidth = photo ? image.width : 64;
    context.drawImage(image, column * sourceWidth, 0, sourceWidth, 64, Math.floor(x), Math.floor(y), Math.floor(width), Math.floor(width));
  }
}

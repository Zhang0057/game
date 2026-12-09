import type { CharacterId, OutfitId } from '../config/coupleConfig';
import type { Direction, Expression } from './characterArt';

const DIRECTION_ROW: Record<Direction, number> = { down: 0, left: 1, right: 2, up: 3 };
const EXPRESSION_COLUMN: Record<Expression, number> = { normal: 0, happy: 1, blush: 2, surprised: 3, love: 4, miss: 5 };

export class SpriteLibrary {
  private images = new Map<string, HTMLImageElement>();

  async load(): Promise<void> {
    const names: string[] = [];
    for (const character of ['xiaotao', 'xiaoyang']) {
      names.push(`${character}_portraits.png`, `${character}_photo_avatar.png`);
      for (const outfit of ['campus', 'daily']) names.push(`${character}_${outfit}_walk.png`);
    }
    await Promise.all(names.map(async (name) => {
      const image = new Image();
      image.src = `${import.meta.env.BASE_URL}assets/art/${name}`;
      await image.decode();
      this.images.set(name, image);
    }));
  }

  portrait(character: CharacterId, photo = false): HTMLImageElement {
    return this.images.get(`${character}_${photo ? 'photo_avatar' : 'portraits'}.png`)!;
  }

  drawCharacter(
    context: CanvasRenderingContext2D,
    character: CharacterId,
    outfit: OutfitId,
    direction: Direction,
    frame: number,
    x: number,
    y: number,
  ): void {
    const image = this.images.get(`${character}_${outfit}_walk.png`)!;
    const column = frame % 4;
    const row = DIRECTION_ROW[direction];
    context.drawImage(image, column * 24, row * 32, 24, 32, Math.floor(x - 12), Math.floor(y - 31), 24, 32);
  }

  drawPortrait(context: CanvasRenderingContext2D, character: CharacterId, expression: Expression, x: number, y: number, width: number): void {
    const image = this.portrait(character);
    const column = EXPRESSION_COLUMN[expression];
    context.drawImage(image, column * 64, 0, 64, 64, x, y, width, width);
  }
}

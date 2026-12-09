import type { CharacterId, OutfitId } from '../config/coupleConfig';

export const EXPRESSIONS = ['normal', 'happy', 'blush', 'surprised', 'love', 'miss'] as const;
export const DIRECTIONS = ['down', 'left', 'right', 'up'] as const;

export type Expression = (typeof EXPRESSIONS)[number];
export type Direction = (typeof DIRECTIONS)[number];

export const ART_SIZE = {
  overworld: { width: 24, height: 32, frames: 4 },
  portrait: { width: 64, height: 64, frames: 6 },
} as const;

export function characterSpriteUrl(id: CharacterId, outfit: OutfitId): string {
  return `assets/art/${id}_${outfit}_walk.png`;
}

export function portraitSpriteUrl(id: CharacterId): string {
  return `assets/art/${id}_portraits.png`;
}

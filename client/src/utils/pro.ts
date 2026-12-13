import type { StarCosmetic, StarCosmetics } from '../types/models';

export function isProDemoActive(cosmetics?: StarCosmetics | null): boolean {
  const demo = cosmetics?.proDemo;
  return Boolean(demo && 'expiresAt' in demo && Date.parse(demo.expiresAt) > Date.now());
}

export function activeProCosmetic(value?: StarCosmetic | null, cosmetics?: StarCosmetics | null): StarCosmetic | null {
  if (!value) return null;
  return value.config.proOnly === true && !isProDemoActive(cosmetics) ? null : value;
}

export function paletteFromColor(hex: string): string[] {
  const match = /^#([\da-f]{6})$/i.exec(hex);
  if (!match?.[1]) return [];
  const base = [0, 2, 4].map((index) => Number.parseInt(match[1]!.slice(index, index + 2), 16));
  const weights = [0.08, 0.16, 0.28, 0.42, 0.62, 1, 0.88, 0.74, 0.6, 0.46, 0.3];
  return weights.map((weight, index) => {
    const towardWhite = index < 5;
    const amount = towardWhite ? 1 - weight : 1 - weight;
    const rgb = base.map((channel) => Math.round(towardWhite ? channel + (255 - channel) * amount : channel * weight));
    return `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
  });
}

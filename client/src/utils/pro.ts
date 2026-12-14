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

function rgbTriplet(hex: string): [number, number, number] | null {
  if (!/^#[\da-f]{6}$/i.test(hex)) return null;
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function tint(rgb: [number, number, number], amount: number): string {
  return rgb.map((channel) => Math.round(channel + (255 - channel) * amount)).join(' ');
}

/** Applies a saved Pro palette to the shared app chrome and semantic surfaces. */
export function applyProAppTheme(theme: StarCosmetics['theme'] | null | undefined, cosmetics?: StarCosmetics | null): void {
  const root = document.documentElement;
  const activeTheme = theme && activeProCosmetic(theme, cosmetics);
  if (!activeTheme) {
    root.classList.remove('pro-app-theme');
    for (const property of ['--pro-app-background', '--pro-theme-accent', '--ios-blue', '--ios-bg', '--ios-surface', '--ios-glass', '--ios-incoming', '--ios-separator', '--ios-label', '--ios-secondary', '--ios-fill']) {
      root.style.removeProperty(property);
    }
    return;
  }

  const config = activeTheme.config;
  const accent = typeof config.accent === 'string' && rgbTriplet(config.accent) ? config.accent : '#2563eb';
  const background = typeof config.background === 'string'
    && /^linear-gradient\(\s*135deg\s*,\s*#[\da-f]{6}\s*,\s*#[\da-f]{6}\s*\)$/i.test(config.background)
    ? config.background
    : 'linear-gradient(135deg, #111827, #1e293b)';
  const firstColor = /^linear-gradient\(\s*135deg\s*,\s*(#[\da-f]{6})/i.exec(background)?.[1];
  const surfaceColor = typeof config.surfaceColor === 'string' && rgbTriplet(config.surfaceColor)
    ? config.surfaceColor
    : firstColor ?? '#111827';
  const base = rgbTriplet(surfaceColor) ?? [17, 24, 39];
  const accentRgb = rgbTriplet(accent) ?? [37, 99, 235];

  root.classList.add('pro-app-theme');
  root.style.setProperty('--pro-app-background', background);
  root.style.setProperty('--pro-theme-accent', `rgb(${accentRgb.join(' ')})`);
  root.style.setProperty('--ios-blue', accentRgb.join(' '));
  root.style.setProperty('--ios-bg', base.join(' '));
  root.style.setProperty('--ios-surface', tint(base, 0.10));
  root.style.setProperty('--ios-glass', tint(base, 0.075));
  root.style.setProperty('--ios-incoming', tint(base, 0.18));
  root.style.setProperty('--ios-separator', '220 225 245');
  root.style.setProperty('--ios-label', '250 250 255');
  root.style.setProperty('--ios-secondary', '202 207 225');
  root.style.setProperty('--ios-fill', tint(base, 0.42));
  const themeColor = `#${base.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor);
}

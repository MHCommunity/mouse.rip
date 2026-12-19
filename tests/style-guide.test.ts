import { expect, test } from 'bun:test';
import { parse } from 'postcss';
import { THEME_COLORS } from '../src/lib/theme';
import { readTokens } from '../src/app/style-guide/tokens';

const { wild, sizes, overrides } = readTokens();

test('the guides separate literal color swatches from layout, motion, and aliases', () => {
  expect(sizes['--speed']).toBe('150ms');
  expect(overrides['--speed']).toBe('0ms');
  expect(overrides['--size-heading']).toBe('1.35rem');
  expect(wild.light['--paper']).toBe(THEME_COLORS.light);
  expect(wild.dark['--paper']).toBe(THEME_COLORS.dark);
  expect(wild.light['--primary']).toBe('#ca3b63');
  expect(wild.dark['--primary']).toBe('#f57498');
  expect(Object.keys(wild.dark).sort()).toEqual(Object.keys(wild.light).sort());
  for (const name of Object.keys(wild.aliases)) {
    expect(wild.light[name]).toBeUndefined();
    expect(sizes[name]).toBeUndefined();
  }
});

test('the stylesheet exports the swatches for Day, system dark, and explicit dark', () => {
  expect(wild.css).not.toContain(':global(');
  const colors: Record<string, string>[] = [];
  parse(wild.css).walkRules((rule) => {
    const values: Record<string, string> = {};
    rule.walkDecls(({ prop, value }) => {
      if (value.startsWith('#')) values[prop] = value;
    });
    if (!Object.keys(values).length) return;
    colors.push(values);
    if (colors.length === 1) {
      const aliases: Record<string, string> = {};
      rule.walkDecls(({ prop, value }) => {
        if (prop in wild.aliases) aliases[prop] = value;
      });
      expect(aliases).toEqual(wild.aliases);
    }
  });
  expect(colors).toHaveLength(3);
  expect(colors[0]).toEqual(wild.light);
  expect({ ...colors[0], ...colors[1] }).toEqual(wild.dark);
  expect({ ...colors[0], ...colors[2] }).toEqual(wild.dark);
  expect(wild.css).toContain('prefers-reduced-motion: reduce');
  expect(wild.css).toContain('max-width: 42rem');
});

function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

test('Wild Rose keeps labels, selections, status text, and field edges legible', () => {
  for (const colors of [wild.light, wild.dark]) {
    for (const [a, b] of [
      ['primary', 'primary-foreground'],
      ['primary-hover', 'primary-foreground'],
      ['paper', 'ink'],
      ['paper', 'muted'],
      ['wash', 'muted'],
      ['selection', 'link'],
      ['selection', 'muted'],
      ['paper', 'link'],
      ['paper', 'negative'],
      ['positive-bg', 'positive'],
      ['negative-bg', 'negative'],
      ['caution-bg', 'caution'],
      ['field-edge', 'panel'],
      ['field-edge', 'paper'],
    ]) {
      const x = luminance(colors['--' + a]),
        y = luminance(colors['--' + b]);
      const contrast = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      expect(contrast).toBeGreaterThanOrEqual(a === 'field-edge' ? 3 : 4.5);
    }
  }
});

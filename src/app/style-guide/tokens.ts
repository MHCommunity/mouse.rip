import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse, type Rule } from 'postcss';

export type Colors = Record<string, string>;
export type PaletteTokens = { light: Colors; dark: Colors; css: string };

// Keep the standalone download usable without CSS Modules. Media queries for compact
// spacing and reduced motion belong to both palettes, independent of the color mode.
export function readTokens() {
  const base = parse(readFileSync(join(process.cwd(), 'src/components/field-guide/tokens.module.css'), 'utf8'));
  const preview = parse(readFileSync(join(process.cwd(), 'src/app/style-guide/wild-rose.module.css'), 'utf8'));
  const light: Colors = {},
    dark: Colors = {},
    sizes: Colors = {},
    overrides: Colors = {};
  const rose = { light: {} as Colors, dark: {} as Colors };
  const isDark = (rule: Rule) =>
    rule.selector.includes("[data-theme='dark']") ||
    (rule.parent?.type === 'atrule' && rule.parent.params.includes('prefers-color-scheme: dark'));
  base.walkRules((rule) => {
    rule.selector = rule.selector.replace(/:global\((.*)\) \.tokens$/, '$1 .tokens');
    rule.walkDecls(({ prop, value }) => {
      if (value.startsWith('#')) (isDark(rule) ? dark : light)[prop] = value;
      else if (value.startsWith('var(')) return;
      else (rule.parent?.type === 'atrule' ? overrides : sizes)[prop] = value;
    });
  });
  const roseAliases: Colors = {};
  preview.walkRules((rule) => {
    if (rule.selector !== '.rose' && rule.selector !== '.rose.night') return;
    const target = rule.selector === '.rose.night' ? rose.dark : rose.light;
    rule.walkDecls(({ prop, value }) => {
      if (value.startsWith('#')) target[prop] = value;
      else if (rule.selector === '.rose' && value.startsWith('var(')) roseAliases[prop] = value;
    });
  });
  const wild = base.clone();
  wild.walkRules((rule) => {
    if (!isDark(rule) && rule.parent?.type === 'atrule') return;
    rule.walkDecls((decl) => {
      if (decl.value.startsWith('#')) decl.remove();
    });
    for (const [prop, value] of Object.entries(isDark(rule) ? rose.dark : rose.light)) rule.append({ prop, value });
    // The site's dark rules also set --plum and --blush. Override them in each mode when previewing on a live page.
    for (const [prop, value] of Object.entries(roseAliases)) rule.append({ prop, value });
  });
  return {
    sizes,
    overrides,
    current: { light, dark: { ...light, ...dark }, css: base.toString() },
    wild: { ...rose, aliases: roseAliases, css: wild.toString() },
  };
}

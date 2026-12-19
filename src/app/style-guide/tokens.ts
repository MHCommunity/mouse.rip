import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'postcss';

export type Colors = Record<string, string>;
export type PaletteTokens = { light: Colors; dark: Colors; css: string };

function readPalette(css: string) {
  const stylesheet = parse(css);
  const light: Colors = {};
  const dark: Colors = {};
  const aliases: Colors = {};
  const sizes: Colors = {};
  const overrides: Colors = {};
  stylesheet.walkRules((rule) => {
    const isDark =
      rule.selector.includes("[data-theme='dark']") ||
      (rule.parent?.type === 'atrule' && rule.parent.params.includes('prefers-color-scheme: dark'));
    // CSS Modules escape syntax is unnecessary in a standalone stylesheet.
    rule.selector = rule.selector
      .replaceAll(":global(:root:not([data-theme='light']))", ":root:not([data-theme='light'])")
      .replaceAll(":global(:root[data-theme='dark'])", ":root[data-theme='dark']");
    for (const declaration of rule.nodes) {
      if (declaration.type !== 'decl') continue;
      const { prop, value } = declaration;
      if (value.startsWith('#')) (isDark ? dark : light)[prop] = value;
      else if (value.startsWith('var(')) aliases[prop] = value;
      else if (
        prop.startsWith('--space-') ||
        prop.startsWith('--size-') ||
        prop === '--speed' ||
        ['--page-width', '--wide-width', '--column-gap', '--radius-control', '--radius-panel', '--lift'].includes(prop)
      ) {
        (rule.parent?.type === 'atrule' ? overrides : sizes)[prop] = value;
      }
    }
  });
  return { palette: { light, dark: { ...light, ...dark }, css: stylesheet.toString(), aliases }, sizes, overrides };
}

export function readTokens() {
  const {
    palette: wild,
    sizes,
    overrides,
  } = readPalette(readFileSync(join(process.cwd(), 'src/components/field-guide/tokens.module.css'), 'utf8'));
  const { palette: legacy } = readPalette(
    readFileSync(join(process.cwd(), 'src/app/style-guide/field-guide-legacy.css'), 'utf8'),
  );
  return { legacy, wild, sizes, overrides };
}

import React, { type ReactElement, type ReactNode } from 'react';

import { SPRITE_ICONS } from '@/components/icon-sprite';

export const dynamic = 'force-static';

type SvgElement = ReactElement<{ viewBox?: string; children?: ReactNode }>;
type IconComponent = ((props: object) => SvgElement) | { render: (props: object, ref: null) => SvgElement };

/** Renders an icon component to its <svg> element without a DOM: a forwardRef icon (Heroicons) or a plain function. */
function renderIcon(component: IconComponent): SvgElement {
  return 'render' in component ? component.render({}, null) : component({});
}

const XML_ESCAPES: Record<string, string> = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };

function escapeXml(value: string): string {
  return value.replace(/[&"<>]/g, (character) => XML_ESCAPES[character]);
}

function attribute(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** An icon's shapes as markup. Only plain shape elements with string attributes are expected. */
function markup(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (Array.isArray(node)) return node.map(markup).join('');
  if (!React.isValidElement<Record<string, unknown>>(node) || typeof node.type !== 'string') {
    throw new Error('An icon in the sprite has something other than plain SVG shapes in it');
  }
  const { children, ...props } = node.props;
  const attributes = Object.entries(props)
    .filter(([, value]) => value != null)
    .map(([name, value]) => ` ${attribute(name)}="${escapeXml(String(value))}"`)
    .join('');
  return `<${node.type}${attributes}>${markup(children as ReactNode)}</${node.type}>`;
}

function sprite(): string {
  const symbols = Object.entries(SPRITE_ICONS).map(([name, component]) => {
    const svg = renderIcon(component as unknown as IconComponent);
    return `<symbol id="${name}" viewBox="${escapeXml(svg.props.viewBox ?? '0 0 20 20')}">${markup(svg.props.children)}</symbol>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join('')}</svg>`;
}

export function GET() {
  return new Response(sprite(), { headers: { 'Content-Type': 'image/svg+xml' } });
}

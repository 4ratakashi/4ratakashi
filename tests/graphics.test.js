import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createDocument, serialize } from '../src/graphics/renderer.js';
import { rect, text, line, image, group, defs, style } from '../src/graphics/primitives.js';
import { decorativeLine } from '../src/graphics/components.js';
import { resolveTokens } from '../src/design/tokens.js';
import { resolveTheme } from '../src/design/theme.js';

// --- Primitives ---

test('rect returns correct descriptor', () => {
  const el = rect({ x: 10, y: 20, width: 100, height: 50, fill: '#ff0000' });
  assert.equal(el.tag, 'rect');
  assert.equal(el.attrs.x, 10);
  assert.equal(el.attrs.y, 20);
  assert.equal(el.attrs.width, 100);
  assert.equal(el.attrs.height, 50);
  assert.equal(el.attrs.fill, '#ff0000');
});

test('rect omits undefined optional attrs', () => {
  const el = rect({ width: 50, height: 50 });
  assert.ok(!('stroke' in el.attrs));
  assert.ok(!('rx' in el.attrs));
});

test('text returns correct descriptor with content child', () => {
  const el = text({ x: 5, y: 15, content: 'Hello', fontSize: 24 });
  assert.equal(el.tag, 'text');
  assert.equal(el.attrs.x, 5);
  assert.equal(el.attrs['font-size'], 24);
  assert.equal(el.children[0].text, 'Hello');
});

test('text coerces numeric content to string', () => {
  const el = text({ content: 42 });
  assert.equal(el.children[0].text, '42');
});

test('line returns correct descriptor', () => {
  const el = line({ x1: 0, y1: 0, x2: 100, y2: 0, stroke: '#ffffff', strokeWidth: 2 });
  assert.equal(el.tag, 'line');
  assert.equal(el.attrs['stroke-width'], 2);
});

test('image returns correct descriptor', () => {
  const el = image({ x: 0, y: 0, width: 400, height: 200, href: 'test.png' });
  assert.equal(el.tag, 'image');
  assert.equal(el.attrs.href, 'test.png');
});

test('group wraps children correctly', () => {
  const child = rect({ width: 10, height: 10 });
  const el = group({ id: 'layer' }, [child]);
  assert.equal(el.tag, 'g');
  assert.equal(el.attrs.id, 'layer');
  assert.equal(el.children.length, 1);
  assert.equal(el.children[0].tag, 'rect');
});

// --- Renderer ---

test('createDocument produces correct root element', () => {
  const doc = createDocument(800, 400);
  assert.equal(doc.tag, 'svg');
  assert.equal(doc.attrs.width, 800);
  assert.equal(doc.attrs.height, 400);
  assert.equal(doc.attrs.viewBox, '0 0 800 400');
  assert.equal(doc.attrs.xmlns, 'http://www.w3.org/2000/svg');
});

test('serialize produces XML declaration', () => {
  const doc = createDocument(100, 100);
  const output = serialize(doc);
  assert.ok(output.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
});

test('serialize produces opening and closing svg tag', () => {
  const doc = createDocument(100, 100);
  const output = serialize(doc);
  assert.ok(output.includes('<svg '));
  assert.ok(output.includes('</svg>'));
});

test('serialize includes viewBox attribute', () => {
  const doc = createDocument(1280, 400);
  const output = serialize(doc);
  assert.ok(output.includes('viewBox="0 0 1280 400"'));
});

test('serialize renders nested rect child', () => {
  const doc = createDocument(100, 100, [rect({ x: 0, y: 0, width: 100, height: 100, fill: '#000' })]);
  const output = serialize(doc);
  assert.ok(output.includes('<rect '));
  assert.ok(output.includes('fill="#000"'));
});

test('serialize renders text content', () => {
  const doc = createDocument(200, 100, [text({ x: 10, y: 50, content: 'Test label' })]);
  const output = serialize(doc);
  assert.ok(output.includes('Test label'));
});

test('serialize escapes special characters in text content', () => {
  const doc = createDocument(200, 100, [text({ content: 'A & B < C > D' })]);
  const output = serialize(doc);
  assert.ok(output.includes('A &amp; B &lt; C &gt; D'));
});

test('serialize escapes special characters in attributes', () => {
  const doc = createDocument(200, 100, [rect({ fill: '"malformed' })]);
  const output = serialize(doc);
  assert.ok(output.includes('fill="&quot;malformed"'));
});

test('serialize preserves raw content inside style tag', () => {
  const css = '@font-face { font-family: "Test"; }';
  const doc = createDocument(100, 100, [defs([style(css)])]);
  const output = serialize(doc);
  assert.ok(output.includes(css));
});

test('serialize self-closes elements with no children', () => {
  const doc = createDocument(100, 100, [line({ x1: 0, y1: 0, x2: 100, y2: 0 })]);
  const output = serialize(doc);
  assert.ok(output.includes('<line '));
  assert.ok(output.includes('/>'));
});

// --- Components ---

test('decorativeLine returns a line element', () => {
  const el = decorativeLine({ x: 0, y: 50, width: 200, stroke: '#ffffff' });
  assert.equal(el.tag, 'line');
  assert.equal(el.attrs.x1, 0);
  assert.equal(el.attrs.x2, 200);
  assert.equal(el.attrs.y1, 50);
  assert.equal(el.attrs.y2, 50);
});

// --- Design tokens ---

test('resolveTokens returns defaults when config is empty', () => {
  const tokens = resolveTokens({});
  assert.equal(tokens.colors.background, '#0d1117');
  assert.equal(tokens.colors.accentPrimary, '#8b0000');
  assert.equal(tokens.colors.textPrimary, '#ffffff');
});

test('resolveTokens overrides with provided values', () => {
  const tokens = resolveTokens({ colors: { background: '#111111' } });
  assert.equal(tokens.colors.background, '#111111');
  assert.equal(tokens.colors.textPrimary, '#ffffff');
});

test('resolveTokens ignores empty string color values', () => {
  const tokens = resolveTokens({ colors: { background: '' } });
  assert.equal(tokens.colors.background, '#0d1117');
});

test('resolveTokens is frozen', () => {
  const tokens = resolveTokens({});
  assert.throws(() => { tokens.colors.background = '#000'; });
});

test('resolveTokens respects custom spacing base', () => {
  const tokens = resolveTokens({ spacing: { base: 4 } });
  assert.equal(tokens.spacing.base, 4);
});

// --- Theme ---

test('resolveTheme returns tokens and typography', () => {
  const theme = resolveTheme({
    colors: { background: '#0d1117' },
    typography: {
      editorial: { family: 'Oxford', file: 'assets/fonts/oxford.ttf' },
      functional: { family: 'Montserrat', file: { medium: 'assets/fonts/Montserrat-Medium.ttf', bold: 'assets/fonts/Montserrat-Bold.ttf' } },
    },
    spacing: { base: 8 },
  });

  assert.ok(theme.tokens);
  assert.ok(theme.typography);
  assert.equal(theme.typography.editorial.family, 'Oxford');
  assert.equal(theme.typography.functional.family, 'Montserrat');
  assert.equal(theme.typography.functional.files.bold, 'assets/fonts/Montserrat-Bold.ttf');
});

test('resolveTheme falls back to generic families when config is empty', () => {
  const theme = resolveTheme({});
  assert.equal(theme.typography.editorial.family, 'serif');
  assert.equal(theme.typography.functional.family, 'sans-serif');
});

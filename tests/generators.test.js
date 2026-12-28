import { test } from 'node:test';
import assert from 'node:assert/strict';

import { generateBanner } from '../src/generators/banner.js';
import { resolveTheme } from '../src/design/theme.js';

const mockThemeConfig = {
  colors: {
    background: '#0D1117',
    surface: '#171419',
    accentPrimary: '#C62832',
    accentSecondary: '#E08A83',
    textPrimary: '#F5F1EF',
    textSecondary: '#AAA2A2',
    border: '#383036',
  },
  typography: {
    editorial: { family: 'Oxford', file: null },
    functional: { family: 'Montserrat', file: { medium: null, bold: null } },
  },
  spacing: { base: 8 },
};

const mockConfig = {
  width: 1280,
  height: 400,
  image: null,
  text: {
    displayName: 'ARATAKASHI IYAMIZU',
    subtitle: 'Solo Product Engineer · AI Systems · Visual Design',
    username: '@4ratakashi',
  },
  overlay: { opacity: 0.55 },
};

const theme = resolveTheme(mockThemeConfig);
const context = {};

test('generateBanner returns a string', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.equal(typeof result, 'string');
});

test('generateBanner output starts with XML declaration', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.startsWith('<?xml'));
});

test('generateBanner output contains svg root', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.includes('<svg '));
  assert.ok(result.includes('</svg>'));
});

test('generateBanner output has correct dimensions', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.includes('width="1280"'));
  assert.ok(result.includes('height="400"'));
  assert.ok(result.includes('viewBox="0 0 1280 400"'));
});

test('generateBanner output contains display name', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.includes('ARATAKASHI IYAMIZU'));
});

test('generateBanner output contains subtitle', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.includes('Solo Product Engineer'));
});

test('generateBanner output contains username', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.includes('@4ratakashi'));
});

test('generateBanner output contains background rect', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.includes('fill="#0D1117"'));
});

test('generateBanner output contains accent color on decorative lines', async () => {
  const result = await generateBanner({ context, theme, config: mockConfig });
  assert.ok(result.includes('stroke="#C62832"'));
});

test('generateBanner works without image', async () => {
  const result = await generateBanner({
    context,
    theme,
    config: { ...mockConfig, image: null },
  });
  assert.ok(result.includes('</svg>'));
  assert.ok(!result.includes('<image'));
});

test('generateBanner works without text config', async () => {
  const result = await generateBanner({
    context,
    theme,
    config: { ...mockConfig, text: {} },
  });
  assert.ok(result.includes('</svg>'));
});

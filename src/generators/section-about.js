import { buildFontCSS } from '../design/typography.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { text, polyline, defs, style } from '../graphics/primitives.js';

const VARIANT_COLORS = {
  dark: '#ffffff',
  light: '#231f20',
};

const CENTER_X = 450;
const LABEL_GAP = 112;
const LINE_WIDTH = 3;
const LINE_Y = 87.08;
const GAP_LEFT = CENTER_X - LABEL_GAP / 1;
const GAP_RIGHT = CENTER_X + LABEL_GAP / 1;

const LAYOUT = {
  label: { x: CENTER_X, y: 101.36, fontSize: 49.44, fontWeight: '700', textAnchor: 'middle' },
  chinese: { x: CENTER_X, y: 143.28, fontSize: 38.66, fontWeight: '800', textAnchor: 'middle' },
  lines: [
    `5.18 ${LINE_Y} ${GAP_LEFT} ${LINE_Y}`,
    `${GAP_RIGHT} ${LINE_Y} 894.82 ${LINE_Y}`,
  ],
};

function buildContent({ label, chinese }, { typography }, fill) {
  const { editorial } = typography;
  const chineseFamily = typography.chinese?.family ?? editorial.family;

  return [
    text({ ...LAYOUT.label, content: label, fontFamily: editorial.family, fill }),
    text({ ...LAYOUT.chinese, content: chinese, fontFamily: chineseFamily, fill }),
    ...LAYOUT.lines.map((points) =>
      polyline({ points, fill: 'none', stroke: fill, strokeWidth: LINE_WIDTH })
    ),
  ];
}

export async function generateSectionAbout({ theme, config }) {
  const { width, height } = config;
  const fontCSS = await buildFontCSS(theme);
  const definitions = defs(fontCSS ? [style(fontCSS)] : []);

  return Object.fromEntries(
    Object.entries(VARIANT_COLORS).map(([variant, fill]) => {
      const children = [definitions, ...buildContent(config, theme, fill)];
      return [variant, serialize(createDocument(width, height, children))];
    })
  );
}
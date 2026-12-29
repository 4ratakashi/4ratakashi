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
const LINE_START = 5.18;
const LINE_END = 894.82;
const GLOW_BLUR = 4;
const GLOW_ID = 'sectionGlow';
const FADE_ID = 'sectionFade';
const GAP_LEFT = CENTER_X - LABEL_GAP / 1;
const GAP_RIGHT = CENTER_X + LABEL_GAP / 1;

const LAYOUT = {
  label: { x: CENTER_X, y: 101.36, fontSize: 49.44, fontWeight: '700', textAnchor: 'middle' },
  chinese: { x: CENTER_X, y: 143.28, fontSize: 38.66, fontWeight: '800', textAnchor: 'middle' },
  lines: [
    `${LINE_START} ${LINE_Y} ${GAP_LEFT} ${LINE_Y}`,
    `${GAP_RIGHT} ${LINE_Y} ${LINE_END} ${LINE_Y}`,
  ],
};

function buildGlow() {
  return {
    tag: 'filter',
    attrs: { id: GLOW_ID, filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' },
    children: [
      { tag: 'feGaussianBlur', attrs: { in: 'SourceGraphic', stdDeviation: GLOW_BLUR, result: 'blur' } },
      {
        tag: 'feMerge',
        attrs: {},
        children: ['blur', 'blur', 'SourceGraphic'].map((input) => ({
          tag: 'feMergeNode',
          attrs: { in: input },
        })),
      },
    ],
  };
}

function buildFade(color) {
  return {
    tag: 'linearGradient',
    attrs: {
      id: FADE_ID,
      gradientUnits: 'userSpaceOnUse',
      x1: LINE_START,
      y1: 0,
      x2: LINE_END,
      y2: 0,
    },
    children: [[0, 0], [0.35, 1], [0.65, 1], [1, 0]].map(([offset, opacity]) => ({
      tag: 'stop',
      attrs: { offset, 'stop-color': color, 'stop-opacity': opacity },
    })),
  };
}

function buildContent({ label, chinese }, { typography }, fill) {
  const { editorial } = typography;
  const chineseFamily = typography.chinese?.family ?? editorial.family;

  return [
    text({ ...LAYOUT.label, content: label, fontFamily: editorial.family, fill }),
    text({ ...LAYOUT.chinese, content: chinese, fontFamily: chineseFamily, fill }),
    {
      tag: 'g',
      attrs: { filter: `url(#${GLOW_ID})` },
      children: LAYOUT.lines.map((points) =>
        polyline({ points, fill: 'none', stroke: `url(#${FADE_ID})`, strokeWidth: LINE_WIDTH })
      ),
    },
  ];
}

export async function generateSectionAbout({ theme, config }) {
  const { width, height } = config;
  const fontCSS = await buildFontCSS(theme);
  const definitions = defs([
    buildGlow(),
    buildFade(theme.tokens.colors.accentPrimary),
    ...(fontCSS ? [style(fontCSS)] : []),
  ]);

  return Object.fromEntries(
    Object.entries(VARIANT_COLORS).map(([variant, fill]) => {
      const children = [definitions, ...buildContent(config, theme, fill)];
      return [variant, serialize(createDocument(width, height, children))];
    })
  );
}
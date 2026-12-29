import { buildFontCSS } from '../design/typography.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { text, polyline, defs, style } from '../graphics/primitives.js';

const VARIANT_COLORS = { dark: '#ffffff', light: '#231f20' };

const CX = 450;
const LINE_Y = 87.08;
const LINE_EDGE_LEFT = 5.18;
const LINE_EDGE_RIGHT = 894.82;
const LINE_DROP = 78.83;
const LINE_WIDTH = 3;
const GLOW_ID = 'sectionGlow';
const FADE_ID = 'sectionFade';

function buildGlow() {
  return {
    tag: 'filter',
    attrs: { id: GLOW_ID, filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' },
    children: [
      { tag: 'feGaussianBlur', attrs: { in: 'SourceGraphic', stdDeviation: 4, result: 'blur' } },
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
      x1: LINE_EDGE_LEFT,
      y1: 0,
      x2: LINE_EDGE_RIGHT,
      y2: 0,
    },
    children: [[0, 0], [0.35, 1], [0.65, 1], [1, 0]].map(([offset, opacity]) => ({
      tag: 'stop',
      attrs: { offset, 'stop-color': color, 'stop-opacity': opacity },
    })),
  };
}

function buildBrackets(bracketGap) {
  const gapLeft = CX - bracketGap;
  const gapRight = CX + bracketGap;

  return [
    `${gapLeft} ${LINE_DROP} ${gapLeft} ${LINE_Y} ${LINE_EDGE_LEFT} ${LINE_Y}`,
    `${gapRight} ${LINE_DROP} ${gapRight} ${LINE_Y} ${LINE_EDGE_RIGHT} ${LINE_Y}`,
  ];
}

function buildContent({ label, chinese, bracketGap = 110 }, { typography }, fill) {
  const chineseFamily = typography.chinese?.family ?? typography.editorial.family;

  return [
    text({
      x: CX,
      y: 101.36,
      content: label,
      fontFamily: typography.editorial.family,
      fontSize: 49.44,
      fontWeight: '700',
      fill,
      textAnchor: 'middle',
    }),
    text({
      x: CX,
      y: 143.28,
      content: chinese,
      fontFamily: chineseFamily,
      fontSize: 38.66,
      fontWeight: '800',
      fill,
      textAnchor: 'middle',
    }),
    {
      tag: 'g',
      attrs: { filter: `url(#${GLOW_ID})` },
      children: buildBrackets(bracketGap).map((points) =>
        polyline({ points, fill: 'none', stroke: `url(#${FADE_ID})`, strokeWidth: LINE_WIDTH })
      ),
    },
  ];
}

export async function generateSection({ theme, config }) {
  const { width, height } = config;
  const fontCSS = await buildFontCSS(theme);

  const definitions = defs([
    buildGlow(),
    buildFade(theme.tokens.colors.accentPrimary),
    ...(fontCSS ? [style(fontCSS)] : []),
  ]);

  return Object.fromEntries(
    Object.entries(VARIANT_COLORS).map(([variant, fill]) => [
      variant,
      serialize(createDocument(width, height, [definitions, ...buildContent(config, theme, fill)])),
    ])
  );
}

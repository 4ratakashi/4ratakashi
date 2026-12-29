import { readBinary, fileExists } from '../utils/fs.js';
import { buildFontCSS } from '../design/typography.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { rect, text, image, defs, style, clipPath, group } from '../graphics/primitives.js';
import { decorativeLine } from '../graphics/components.js';

const CLIP_ID = 'bannerClip';
const GRADIENT_ID = 'bannerShade';
const DECOR_WIDTH = 640;
const GLOW_ID = 'dividerGlow';
const FADE_ID = 'dividerFade';

async function encodeImage(filePath) {
  if (!filePath || !(await fileExists(filePath))) return null;
  const buffer = await readBinary(filePath);
  const ext = filePath.split('.').pop().toLowerCase();
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

function buildGradient(color, { opacity = 1, start = 0.3 } = {}) {
  const stop = (offset, stopOpacity) => ({
    tag: 'stop',
    attrs: { offset, 'stop-color': color, 'stop-opacity': stopOpacity },
  });

  return {
    tag: 'linearGradient',
    attrs: { id: GRADIENT_ID, x1: 0, y1: 0, x2: 0, y2: 1 },
    children: [stop(start, 0), stop(1, opacity)],
  };
}

function buildGlow(blur = 4) {
  return {
    tag: 'filter',
    attrs: { id: GLOW_ID, filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' },
    children: [
      { tag: 'feGaussianBlur', attrs: { in: 'SourceGraphic', stdDeviation: blur, result: 'blur' } },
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

function buildFade(color, cx) {
  return {
    tag: 'linearGradient',
    attrs: {
      id: FADE_ID,
      gradientUnits: 'userSpaceOnUse',
      x1: cx - DECOR_WIDTH / 2,
      y1: 0,
      x2: cx + DECOR_WIDTH / 2,
      y2: 0,
    },
    children: [[0, 0], [0.5, 1], [1, 0]].map(([offset, opacity]) => ({
      tag: 'stop',
      attrs: { offset, 'stop-color': color, 'stop-opacity': opacity },
    })),
  };
}

function buildContent(textConfig, { tokens, typography }, cx, cy) {
  const { colors } = tokens;
  const { editorial, chinese, functional } = typography;
  const centered = { x: cx, textAnchor: 'middle', dominantBaseline: 'middle' };

const divider = (y) => ({
  tag: 'g',
  attrs: { filter: `url(#${GLOW_ID})` },
  children: [
    decorativeLine({
      x: cx - DECOR_WIDTH / 2,
      y,
      width: DECOR_WIDTH,
      stroke: `url(#${FADE_ID})`,
      strokeWidth: 2,
    }),
  ],
});

  const label = (content, options) =>
    content ? [text({ ...centered, ...options, content })] : [];

  return [
    ...label(textConfig?.displayName, {
      y: cy - 4,
      fontFamily: editorial.family,
      fontSize: 44,
      fill: colors.textPrimary,
      letterSpacing: 6,
    }),
    ...label(textConfig?.secondary, {
      y: cy - 50,
      fontFamily: chinese.family,
      fontSize: 24,
      fill: colors.textPrimary,
      letterSpacing: 4,
    }),
    ...label(textConfig?.subtitle, {
      y: cy + 24,
      fontFamily: functional.family,
      fontSize: 12,
      fontWeight: '500',
      fill: colors.textSecondary,
      letterSpacing: 2,
    }),
    divider(cy + 44),
    ...label(textConfig?.username, {
      y: cy + 64,
      fontFamily: functional.family,
      fontSize: 10,
      fontWeight: '500',
      fill: colors.accentSecondary,
      letterSpacing: 3,
    }),
  ];
}

export async function generateBanner({ theme, config }) {
  const { width, height, radius = 0, image: imagePath, text: textConfig, gradient, stroke, watermark } = config;
  const { colors } = theme.tokens;
  const { background, accentPrimary } = colors;
  const strokeColor = colors[stroke?.color] ?? stroke?.color ?? accentPrimary;
  const strokeWidth = stroke?.width ?? 0;
  const inset = strokeWidth / 2;

  const [fontCSS, imageDataUri] = await Promise.all([
    buildFontCSS(theme),
    encodeImage(imagePath),
  ]);

  const frame = { x: 0, y: 0, width, height };

  const definitions = defs([
    clipPath({ id: CLIP_ID }, [rect({ ...frame, rx: radius })]),
    buildGradient(background, gradient),
    buildGlow(),
    buildFade(colors.accentPrimary, width / 2),
    ...(fontCSS ? [style(fontCSS)] : []),
  ]);

  const layers = [
    rect({ ...frame, fill: background }),
    ...(imageDataUri
      ? [image({ ...frame, href: imageDataUri, preserveAspectRatio: 'xMidYMid slice' })]
      : []),
    rect({ ...frame, fill: `url(#${GRADIENT_ID})` }), ...(watermark ? [text({ x: watermark.x ?? width / 2, y: watermark.y ?? height / 2, content: watermark.text, fontFamily: theme.typography.functional.family, fontSize: watermark.size ?? 250, fontWeight: '800', fill: theme.tokens.colors.textPrimary, opacity: watermark.opacity ?? 0.08, textAnchor: 'middle', dominantBaseline: 'alphabetic', letterSpacing: 8 })] : []),
    group({}, buildContent(textConfig, theme, width / 2, height / 2 + 112)),
  ];

  const clipped = group({ clipPath: `url(#${CLIP_ID})` }, layers);

  const outline = rect({
    x: inset,
    y: inset,
    width: width - strokeWidth,
    height: height - strokeWidth,
    rx: Math.max(radius - inset, 0),
    fill: 'none',
    stroke: strokeColor,
    strokeWidth,
  });

  const children = [definitions, clipped, ...(strokeWidth > 0 ? [outline] : [])];

  return serialize(createDocument(width, height, children));
}
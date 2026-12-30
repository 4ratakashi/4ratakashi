import { readBinary, fileExists } from '../utils/fs.js';
import { buildFontCSS } from '../design/typography.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { rect, text, image, defs, style, group, clipPath } from '../graphics/primitives.js';
import { decorativeLine } from '../graphics/components.js';

const CLIP_ID = 'introClip';
const GLOW_ID = 'introGlow';
const FADE_ID = 'introFade';

async function encodeImage(filePath) {
  if (!filePath) return null;
  if (!(await fileExists(filePath))) {
    throw new Error(`Intro image not found: ${filePath}`);
  }
  const buffer = await readBinary(filePath);
  const ext = filePath.split('.').pop().toLowerCase();
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

// config.colors accepts a theme token name or a raw color value
function resolvePalette(config, tokens) {
  const { background = '#FFFFFF', accent = 'accentPrimary', text: body = '#141114' } = config.colors ?? {};
  const resolve = (value) => tokens.colors[value] ?? value;
  return { background: resolve(background), accent: resolve(accent), body: resolve(body) };
}

function buildGlow() {
  return {
    tag: 'filter',
    attrs: { id: GLOW_ID, filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' },
    children: [
      { tag: 'feGaussianBlur', attrs: { in: 'SourceGraphic', stdDeviation: 3, result: 'blur' } },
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

function buildLineFade(color, columnWidth, cardWidth, isRight) {
  const length = columnWidth * 0.5;
  const x1 = isRight ? cardWidth : 0;
  const x2 = isRight ? cardWidth - length : length;
  return {
    tag: 'linearGradient',
    attrs: { id: FADE_ID, gradientUnits: 'userSpaceOnUse', x1, y1: 0, x2, y2: 0 },
    children: [
      { tag: 'stop', attrs: { offset: 0, 'stop-color': color, 'stop-opacity': 1 } },
      { tag: 'stop', attrs: { offset: 1, 'stop-color': color, 'stop-opacity': 0 } },
    ],
  };
}

function metaItem(label, value, x, y, { typography }, palette, isRight) {
  const textAnchor = isRight ? 'end' : 'start';
  const valueX = isRight ? x - 120 : x + 120;
  return group({}, [
    text({
      x,
      y,
      content: label,
      fontFamily: typography.functional.family,
      fontSize: 9,
      fontWeight: '700',
      fill: palette.accent,
      letterSpacing: 2,
      textAnchor,
    }),
    text({
      x: valueX,
      y,
      content: value,
      fontFamily: typography.functional.family,
      fontSize: 11,
      fontWeight: '500',
      fill: palette.body,
      letterSpacing: 1,
      textAnchor,
    }),
  ]);
}

function buildLeftColumn(config, theme, palette, { paddingX, paddingY, columnWidth }) {
  const { typography } = theme;
  const { tagline, bio, metadata = [], focus = [] } = config.text ?? {};

  const elements = [];
  const isRight = config.align === 'right';
  const textAnchor = isRight ? 'end' : 'start';
  const textX = isRight ? config.width - paddingX : paddingX;
  const lineX = (length) => (isRight ? textX - length : textX);
  let y = paddingY;

  if (tagline) {
    elements.push(
      text({
        x: textX,
        y,
        content: tagline,
        fontFamily: typography.editorial.family,
        fontSize: 28,
        fontWeight: '700',
        fill: palette.accent,
        letterSpacing: 3,
        textAnchor,
      })
    );
    y += config.taglineGap ?? 25;
  }

  elements.push(
    group({ filter: `url(#${GLOW_ID})` }, [
      decorativeLine({
        x: lineX(columnWidth * 0.55),
        y,
        stroke: `url(#${FADE_ID})`,
        strokeWidth: 1.5,
      }),
    ])
  );
  y += 20;

  if (bio?.length) {
    for (const line of bio) {
      elements.push(
        text({
          x: textX,
          y,
          content: line,
          fontFamily: typography.functional.family,
          fontSize: 11.5,
          fontWeight: '500',
          fill: palette.body,
          letterSpacing: 0.5,
          textAnchor,
        })
      );
      y += 17;
    }
    y += 8;
  }

  if (focus?.length) {
    const badgesWidth =
      focus.reduce((sum, item) => sum + item.length * 7.2 + 20, 0) + (focus.length - 1) * 8;
      let bx = isRight ? textX - badgesWidth : textX;
    for (const item of focus) {
      const badgeWidth = item.length * 7.2 + 20;
      elements.push(
        rect({
          x: bx,
          y: y - 11,
          width: badgeWidth,
          height: 18,
          rx: 2,
          fill: 'none',
          stroke: palette.accent,
          strokeWidth: 1,
        })
      );
      elements.push(
        text({
          x: bx + badgeWidth / 2,
          y: y + 1,
          content: item,
          fontFamily: typography.functional.family,
          fontSize: 8.5,
          fontWeight: '700',
          fill: palette.accent,
          textAnchor: 'middle',
          letterSpacing: 1.5,
        })
      );
      bx += badgeWidth + 8;
    }
    y += 32;
  }

  if (metadata?.length) {
    elements.push(
      group({ filter: `url(#${GLOW_ID})` }, [
        decorativeLine({
          x: lineX(columnWidth * 0.45),
          y,
          stroke: `url(#${FADE_ID})`,
          strokeWidth: 1,
          opacity: 0.5,
        }),
      ])
    );
    y += 20;

    metadata.forEach((item, i) => {
      elements.push(metaItem(item.label, item.value, textX, y + i * 20, theme, palette, isRight));
    });
  }

  return elements;
}

export async function generateIntro({ theme, config }) {
  const { width, height, radius = 0, stroke, padding = {}, image: imagePath } = config;
  const { colors } = theme.tokens;
  const palette = resolvePalette(config, theme.tokens);
  const strokeColor = colors[stroke?.color] ?? stroke?.color ?? colors.border;
  const strokeWidth = stroke?.width ?? 0;
  const inset = strokeWidth / 2;

  const paddingX = padding.x ?? 72;
  const paddingY = padding.y ?? 92;
  const columnWidth = width * 0.52;

  const [fontCSS, imageDataUri] = await Promise.all([
    buildFontCSS(theme),
    encodeImage(imagePath),
  ]);

  const frame = { x: 0, y: 0, width, height };

  const definitions = defs([
    clipPath({ id: CLIP_ID }, [rect({ ...frame, rx: radius })]),
    buildGlow(),
    buildLineFade(palette.accent, columnWidth, width, config.align === 'right'),
    ...(fontCSS ? [style(fontCSS)] : []),
  ]);

  const scale = config.scale ?? 1;
  const anchorX = config.align === 'right' ? width - paddingX : paddingX;
  const transform = `translate(${anchorX}, ${paddingY}) scale(${scale}) translate(${-anchorX}, ${-paddingY})`;
  const layers = [
    rect({ ...frame, fill: palette.background }),
    ...(imageDataUri
      ? [image({ ...frame, href: imageDataUri, preserveAspectRatio: 'xMidYMid meet' })]
      : []),
    group({ transform }, buildLeftColumn(config, theme, palette, { paddingX, paddingY, columnWidth })),
  ];

  const clipped = group({ clipPath: `url(#${CLIP_ID})` }, layers);

  const outline =
    strokeWidth > 0
      ? rect({
          x: inset,
          y: inset,
          width: width - strokeWidth,
          height: height - strokeWidth,
          rx: Math.max(radius - inset, 0),
          fill: 'none',
          stroke: strokeColor,
          strokeWidth,
        })
      : null;

  return serialize(createDocument(width, height, [definitions, clipped, ...(outline ? [outline] : [])]));
}
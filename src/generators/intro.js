import { buildFontCSS } from '../design/typography.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { rect, text, defs, style, group } from '../graphics/primitives.js';
import { decorativeLine } from '../graphics/components.js';

const GLOW_ID = 'introGlow';
const FADE_ID = 'introFade';
const CLIP_ID = 'introClip';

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

function buildFade(color, width) {
  return {
    tag: 'linearGradient',
    attrs: { id: FADE_ID, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: width * 0.5, y2: 0 },
    children: [
      { tag: 'stop', attrs: { offset: 0, 'stop-color': color, 'stop-opacity': 1 } },
      { tag: 'stop', attrs: { offset: 1, 'stop-color': color, 'stop-opacity': 0 } },
    ],
  };
}

function metaItem(label, value, x, y, theme) {
  const { tokens, typography } = theme;

  return group({}, [
    text({
      x,
      y,
      content: label,
      fontFamily: typography.functional.family,
      fontSize: 9,
      fontWeight: '500',
      fill: tokens.colors.accentSecondary,
      letterSpacing: 2,
    }),
    text({
      x,
      y: y + 18,
      content: value,
      fontFamily: typography.functional.family,
      fontSize: 11,
      fontWeight: '500',
      fill: tokens.colors.textSecondary,
      letterSpacing: 1,
    }),
  ]);
}

function buildLeftColumn(config, theme, { paddingX, paddingY, columnWidth }) {
  const { tokens, typography } = theme;
  const { tagline, bio, metadata = [], focus = [] } = config.text ?? {};

  const elements = [];
  let y = paddingY;

  // Tagline
  if (tagline) {
    elements.push(
      text({
        x: paddingX,
        y,
        content: tagline,
        fontFamily: typography.editorial.family,
        fontSize: 28,
        fontWeight: '700',
        fill: tokens.colors.textPrimary,
        letterSpacing: 3,
      })
    );
    y += 40;
  }

  // Divider below tagline
  elements.push(
    group({ filter: `url(#${GLOW_ID})` }, [
      decorativeLine({
        x: paddingX,
        y,
        width: columnWidth * 0.55,
        stroke: `url(#${FADE_ID})`,
        strokeWidth: 1.5,
      }),
    ])
  );
  y += 20;

  // Bio lines
  if (bio?.length) {
    for (const line of bio) {
      elements.push(
        text({
          x: paddingX,
          y,
          content: line,
          fontFamily: typography.functional.family,
          fontSize: 11.5,
          fontWeight: '500',
          fill: tokens.colors.textSecondary,
          letterSpacing: 0.5,
        })
      );
      y += 17;
    }
    y += 8;
  }

  // Focus badges (inline text tags)
  if (focus?.length) {
    let bx = paddingX;
    for (const item of focus) {
      const badgeWidth = item.length * 7.2 + 20;
      elements.push(
        rect({ x: bx, y: y - 11, width: badgeWidth, height: 18, rx: 2, fill: tokens.colors.surface })
      );
      elements.push(
        text({
          x: bx + badgeWidth / 2,
          y: y + 1,
          content: item,
          fontFamily: typography.functional.family,
          fontSize: 8.5,
          fontWeight: '700',
          fill: tokens.colors.accentSecondary,
          textAnchor: 'middle',
          letterSpacing: 1.5,
        })
      );
      bx += badgeWidth + 8;
    }
    y += 32;
  }

  // Metadata row
  if (metadata?.length) {
    elements.push(
      group({ filter: `url(#${GLOW_ID})` }, [
        decorativeLine({
          x: paddingX,
          y,
          width: columnWidth * 0.45,
          stroke: `url(#${FADE_ID})`,
          strokeWidth: 1,
          opacity: 0.5,
        }),
      ])
    );
    y += 20;

    const metaSpacing = 160;
    metadata.forEach((item, i) => {
      elements.push(metaItem(item.label, item.value, paddingX + i * metaSpacing, y, theme));
    });
  }

  return elements;
}

export async function generateIntro({ theme, config }) {
  const { width, height, radius = 0, stroke, padding = {} } = config;
  const { colors } = theme.tokens;
  const strokeColor = colors[stroke?.color] ?? stroke?.color ?? colors.border;
  const strokeWidth = stroke?.width ?? 0;
  const inset = strokeWidth / 2;

  const paddingX = padding.x ?? 60;
  const paddingY = padding.y ?? 52;
  const columnWidth = width * 0.52;

  const fontCSS = await buildFontCSS(theme);

  const frame = { x: 0, y: 0, width, height };

  const definitions = defs([
    {
      tag: 'clipPath',
      attrs: { id: CLIP_ID },
      children: [rect({ ...frame, rx: radius })],
    },
    buildGlow(),
    buildFade(colors.accentPrimary, columnWidth),
    ...(fontCSS ? [style(fontCSS)] : []),
  ]);

  const background = rect({ ...frame, fill: colors.background });

  const content = group(
    { clipPath: `url(#${CLIP_ID})` },
    [
      background,
      group({}, buildLeftColumn(config, theme, { paddingX, paddingY, columnWidth })),
    ]
  );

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

  const children = [definitions, content, ...(outline ? [outline] : [])];

  return serialize(createDocument(width, height, children));
}

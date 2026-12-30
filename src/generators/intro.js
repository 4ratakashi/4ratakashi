import { encodeImage } from '../utils/fs.js';
import { buildFontCSS } from '../design/typography.js';
import { resolveTokenValue } from '../design/tokens.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { rect, text, image, defs, style, group, clipPath } from '../graphics/primitives.js';
import { buildGlow, decorativeLine } from '../graphics/components.js';
import { drawLayers } from '../graphics/layers.js';

const CLIP_ID = 'introClip';
const GLOW_ID = 'introGlow';
const FADE_ID = 'introFade';
const IMG_FADE_ID = 'introImgFade';

function buildLineFade(color, lineX, lineWidth, isRight) {
  const x1 = isRight ? lineX + lineWidth : lineX;
  const x2 = isRight ? lineX : lineX + lineWidth;
  return {
    tag: 'linearGradient',
    attrs: { id: FADE_ID, gradientUnits: 'userSpaceOnUse', x1, y1: 0, x2, y2: 0 },
    children: [
      { tag: 'stop', attrs: { offset: 0, 'stop-color': color, 'stop-opacity': 1 } },
      { tag: 'stop', attrs: { offset: 1, 'stop-color': color, 'stop-opacity': 0 } },
    ],
  };
}

function buildImageFade(isRight, width) {
  const x1 = isRight ? width : 0;
  const x2 = isRight ? width * 0.48 : width * 0.52;
  return {
    tag: 'linearGradient',
    attrs: { id: IMG_FADE_ID, gradientUnits: 'userSpaceOnUse', x1, y1: 0, x2, y2: 0 },
    children: [
      { tag: 'stop', attrs: { offset: 0, 'stop-color': '#000000', 'stop-opacity': 0 } },
      { tag: 'stop', attrs: { offset: 1, 'stop-color': '#000000', 'stop-opacity': 1 } },
    ],
  };
}

function metaItem(label, value, x, y, theme, palette, isRight) {
  const { typography } = theme;
  const labelAnchor = isRight ? 'end' : 'start';
  return group({}, [
    text({
      x: isRight ? x - (label.length * 6.5 + value.length * 7 + 20) : x,
      y,
      content: label,
      fontFamily: typography.functional.family,
      fontSize: 9,
      fontWeight: '700',
      fill: palette.accent,
      letterSpacing: 2,
      textAnchor: labelAnchor,
    }),
    text({
      x: isRight ? x - label.length * 6.5 - 14 : x + label.length * 6.5 + 14,
      y,
      content: value,
      fontFamily: typography.functional.family,
      fontSize: 11,
      fontWeight: '500',
      fill: palette.body,
      letterSpacing: 0.5,
      textAnchor: labelAnchor,
    }),
  ]);
}

function buildContent(config, theme, palette, { paddingX, paddingY, columnWidth }) {
  const { typography } = theme;
  const { tagline, bio = [], metadata = [], focus = [] } = config.text ?? {};
  const isRight = config.align === 'right';
  const textAnchor = isRight ? 'end' : 'start';
  const textX = isRight ? config.width - paddingX : paddingX;

  const lineLength = Math.round(columnWidth * 0.55);
  const lineX = isRight ? textX - lineLength : textX;

  const elements = [];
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
        x: lineX,
        y,
        width: lineLength,
        stroke: `url(#${FADE_ID})`,
        strokeWidth: 1.5,
      }),
    ])
  );
  y += 20;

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

  if (bio.length) y += 8;

  if (focus.length) {
    const badgeGap = 8;
    const badgeHeight = 18;
    const badgeWidths = focus.map((item) => item.length * 7.2 + 20);
    const totalWidth = badgeWidths.reduce((sum, w) => sum + w, 0) + (focus.length - 1) * badgeGap;
    let bx = isRight ? textX - totalWidth : textX;

    for (let i = 0; i < focus.length; i++) {
      const bw = badgeWidths[i];
      elements.push(
        rect({ x: bx, y: y - 11, width: bw, height: badgeHeight, rx: 2, fill: 'none', stroke: palette.accent, strokeWidth: 1 }),
        text({
          x: bx + bw / 2,
          y: y + 1,
          content: focus[i],
          fontFamily: typography.functional.family,
          fontSize: 8.5,
          fontWeight: '700',
          fill: palette.accent,
          textAnchor: 'middle',
          letterSpacing: 1.5,
        })
      );
      bx += bw + badgeGap;
    }
    y += 32;
  }

  if (metadata.length) {
    const sepLineLength = Math.round(columnWidth * 0.45);
    const sepX = isRight ? textX - sepLineLength : textX;
    elements.push(
      group({ filter: `url(#${GLOW_ID})` }, [
        decorativeLine({
          x: sepX,
          y,
          width: sepLineLength,
          stroke: `url(#${FADE_ID})`,
          strokeWidth: 1,
          opacity: 0.5,
        }),
      ])
    );
    y += 20;

    for (let i = 0; i < metadata.length; i++) {
      elements.push(metaItem(metadata[i].label, metadata[i].value, textX, y + i * 20, theme, palette, isRight));
    }
  }

  return elements;
}

function resolveColor(value, modeTokens, legacyColors, fallback) {
  if (!value) return fallback;
  // Try mode tokens first (covers both token names and hex pass-through)
  try {
    return resolveTokenValue(value, modeTokens);
  } catch {
    // Fall back to legacy colors map (for generators that still use the old 7-key map)
    return legacyColors[value] ?? value;
  }
}

async function buildVariant(config, variant, theme) {
  const { width, height, radius = 0, stroke, padding = {} } = config;
  const variantConfig = config.variants?.[variant] ?? {};
  const imagePath = variantConfig.image ?? config.image ?? null;
  const variantColors = variantConfig.colors ?? {};

  const modeTokens = theme.tokens.modes[variant];
  const { colors } = theme.tokens;

  const background = resolveColor(variantColors.background, modeTokens, colors, colors.background);
  const accent = resolveColor(variantColors.accent, modeTokens, colors, colors.accentPrimary);
  const body = resolveColor(variantColors.body, modeTokens, colors, variant === 'light' ? '#1F1E1D' : colors.textSecondary);
  const palette = { background, accent, body };

  const strokeColor = resolveColor(stroke?.color, modeTokens, colors, colors.border);
  const strokeWidth = stroke?.width ?? 0;
  const inset = strokeWidth / 2;

  const paddingX = padding.x ?? 72;
  const paddingY = padding.y ?? 92;
  const columnWidth = width * 0.52;
  const isRight = config.align === 'right';

  const lineLength = Math.round(columnWidth * 0.55);
  const lineX = isRight ? width - paddingX - lineLength : paddingX;

  const useImageFade = variantConfig.imageFade ?? config.imageFade ?? false;

  const [fontCSS, imageDataUri, { elements: layerElements, filterDefs: layerFilterDefs }] =
    await Promise.all([
      buildFontCSS(theme),
      encodeImage(imagePath),
      drawLayers(config.layers, variant, theme),
    ]);

  const frame = { x: 0, y: 0, width, height };

  const definitions = defs([
    clipPath({ id: CLIP_ID }, [rect({ ...frame, rx: radius })]),
    buildGlow(GLOW_ID, 3),
    buildLineFade(accent, lineX, lineLength, isRight),
    ...(useImageFade && imageDataUri ? [buildImageFade(isRight, width)] : []),
    ...layerFilterDefs,
    ...(fontCSS ? [style(fontCSS)] : []),
  ]);

  const scale = config.scale ?? 1;
  const anchorX = isRight ? width - paddingX : paddingX;
  const transform = `translate(${anchorX}, ${paddingY}) scale(${scale}) translate(${-anchorX}, ${-paddingY})`;

  const contentLayers = [
    rect({ ...frame, fill: background }),
    ...(imageDataUri
      ? [
          image({ ...frame, href: imageDataUri, preserveAspectRatio: 'xMidYMid slice' }),
          ...(useImageFade ? [rect({ ...frame, fill: `url(#${IMG_FADE_ID})` })] : []),
        ]
      : []),
    ...layerElements,
    group({ transform }, buildContent(config, theme, palette, { paddingX, paddingY, columnWidth })),
  ];

  const clipped = group({ clipPath: `url(#${CLIP_ID})` }, contentLayers);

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

export async function generateIntro({ theme, config }) {
  const [dark, light] = await Promise.all([
    buildVariant(config, 'dark', theme),
    buildVariant(config, 'light', theme),
  ]);
  return { dark, light };
}

import { readBinary } from '../utils/fs.js';
import { fileExists } from '../utils/fs.js';
import { buildFontCSS } from '../design/typography.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { rect, text, image, defs, style, clipPath, group } from '../graphics/primitives.js';
import { decorativeLine } from '../graphics/components.js';

async function encodeImage(filePath) {
  if (!filePath || !(await fileExists(filePath))) return null;
  const buffer = await readBinary(filePath);
  const ext = filePath.split('.').pop().toLowerCase();
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

export async function generateBanner({ context, theme, config }) {
  const { width, height, image: imagePath, text: textConfig, overlay } = config;
  const { tokens, typography } = theme;

  const cx = width / 2;
  const cy = height / 2 + 112;

  const fontCSS = await buildFontCSS(theme);
  const imageDataUri = await encodeImage(imagePath);

  const decorLineWidth = 160;
  const decorLineY = cy - 46;
  const decorLineY2 = cy + 44;

  const children = [
    defs([
      clipPath({ id: 'bannerClip' }, [rect({ x: 0, y: 0, width, height })]),
      ...(fontCSS ? [style(fontCSS)] : []),
    ]),
  ];

  // Background fill
  children.push(rect({ x: 0, y: 0, width, height, fill: tokens.colors.background }));

  // Background image
  if (imageDataUri) {
    children.push(
      image({
        x: 0,
        y: 0,
        width,
        height,
        href: imageDataUri,
        preserveAspectRatio: 'xMidYMid slice',
        clipPath: 'url(#bannerClip)',
      })
    );
  }

  // Dark overlay
  children.push(
    rect({
      x: 0,
      y: 0,
      width,
      height,
      fill: tokens.colors.background,
      opacity: overlay?.opacity ?? 0.55,
    })
  );

  // Center content group
  const content = [];

  // Top decorative line
  content.push(
    decorativeLine({
      x: cx - decorLineWidth / 2,
      y: decorLineY,
      width: decorLineWidth,
      stroke: tokens.colors.accentPrimary,
      strokeWidth: 1,
      opacity: 0.8,
    })
  );

  // Display name
  if (textConfig?.displayName) {
    content.push(
      text({
        x: cx,
        y: cy - 14,
        content: textConfig.displayName,
        fontFamily: typography.editorial.family,
        fontSize: 48,
        fill: tokens.colors.textPrimary,
        textAnchor: 'middle',
        dominantBaseline: 'middle',
        letterSpacing: 6,
      })
    );
  }

  if (textConfig?.secondary) {
    content.push(
      text({
        x: cx,
        y: cy - 64,
        content: textConfig.secondary,
        fontFamily: typography.chinese.family,
        fontSize: 24,
        fill: tokens.colors.textPrimary,
        textAnchor: 'middle',
        dominantBaseline: 'middle',
        letterSpacing: 4,
      })
    )
  }

  // Subtitle
  if (textConfig?.subtitle) {
    content.push(
      text({
        x: cx,
        y: cy + 18,
        content: textConfig.subtitle,
        fontFamily: typography.functional.family,
        fontSize: 12,
        fontWeight: '500',
        fill: tokens.colors.textSecondary,
        textAnchor: 'middle',
        dominantBaseline: 'middle',
        letterSpacing: 2,
      })
    );
  }

  // Bottom decorative line
  content.push(
    decorativeLine({
      x: cx - decorLineWidth / 2,
      y: decorLineY2,
      width: decorLineWidth,
      stroke: tokens.colors.accentPrimary,
      strokeWidth: 1,
      opacity: 0.8,
    })
  );

  // Username
  if (textConfig?.username) {
    content.push(
      text({
        x: cx,
        y: decorLineY2 + 20,
        content: textConfig.username,
        fontFamily: typography.functional.family,
        fontSize: 10,
        fontWeight: '500',
        fill: tokens.colors.accentSecondary,
        textAnchor: 'middle',
        dominantBaseline: 'middle',
        letterSpacing: 3,
      })
    );
  }

  children.push(group({}, content));

  const doc = createDocument(width, height, children);
  return serialize(doc);
}

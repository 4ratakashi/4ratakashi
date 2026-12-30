import { line, rect, text, group } from './primitives.js';

export function buildGlow(id, blur = 4) {
  return {
    tag: 'filter',
    attrs: { id, filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' },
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

export function decorativeLine({
  x = 0,
  y = 0,
  width = 100,
  stroke,
  strokeWidth = 1,
  opacity = 1,
} = {}) {
  return line({ x1: x, y1: y, x2: x + width, y2: y, stroke, strokeWidth, opacity });
}

export function statBlock({ label = '', value = '', x = 0, y = 0, width = 160, theme } = {}) {
  const { tokens, typography } = theme;
  const cx = x + width / 2;

  return group({}, [
    text({
      x: cx,
      y: y,
      content: String(value),
      fontFamily: typography.functional.family,
      fontSize: 28,
      fontWeight: '700',
      fill: tokens.colors.textPrimary,
      textAnchor: 'middle',
      dominantBaseline: 'auto',
    }),
    text({
      x: cx,
      y: y + 22,
      content: label.toUpperCase(),
      fontFamily: typography.functional.family,
      fontSize: 9,
      fontWeight: '500',
      fill: tokens.colors.textSecondary,
      textAnchor: 'middle',
      dominantBaseline: 'auto',
      letterSpacing: 2,
    }),
  ]);
}

export function languageBar({ language = '', count = 0, maxCount = 1, x = 0, y = 0, barWidth = 120, theme } = {}) {
  const { tokens, typography } = theme;
  const filled = Math.round((count / maxCount) * barWidth);

  return group({}, [
    rect({ x, y, width: barWidth, height: 3, fill: tokens.colors.border }),
    rect({ x, y, width: filled, height: 3, fill: tokens.colors.accentPrimary }),
    text({
      x,
      y: y + 14,
      content: language,
      fontFamily: typography.functional.family,
      fontSize: 9,
      fontWeight: '500',
      fill: tokens.colors.textSecondary,
      dominantBaseline: 'auto',
      letterSpacing: 1,
    }),
  ]);
}

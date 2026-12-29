import { buildFontCSS } from '../design/typography.js';
import { fetchContributions } from '../data/github.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { rect, text, defs, style, group } from '../graphics/primitives.js';
import { decorativeLine } from '../graphics/components.js';

const LEVEL_OPACITY = {
  NONE: 0.08,
  FIRST_QUARTILE: 0.3,
  SECOND_QUARTILE: 0.55,
  THIRD_QUARTILE: 0.8,
  FOURTH_QUARTILE: 1.0,
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DAY_LABELS = [
  { index: 1, label: 'M' },
  { index: 3, label: 'W' },
  { index: 5, label: 'F' },
];

function cellColor(level, accentColor) {
  const opacity = LEVEL_OPACITY[level] ?? LEVEL_OPACITY.NONE;
  return { fill: accentColor, opacity };
}

function buildGrid(weeks, { x, y, cellSize, gap, theme }) {
  const { tokens } = theme;
  const cells = [];

  for (let w = 0; w < weeks.length; w++) {
    for (let d = 0; d < weeks[w].days.length; d++) {
      const day = weeks[w].days[d];
      const { fill, opacity } = cellColor(day.level, tokens.colors.accentPrimary);
      cells.push(
        rect({
          x: x + w * (cellSize + gap),
          y: y + d * (cellSize + gap),
          width: cellSize,
          height: cellSize,
          fill,
          opacity,
          rx: 2,
        })
      );
    }
  }

  return group({}, cells);
}

function buildMonthLabels(weeks, { x, y, cellSize, gap, theme }) {
  const { tokens, typography } = theme;
  const labels = [];
  let lastMonth = -1;

  for (let w = 0; w < weeks.length; w++) {
    if (!weeks[w].days.length) continue;
    const month = new Date(weeks[w].days[0].date).getMonth();
    if (month !== lastMonth) {
      labels.push(
        text({
          x: x + w * (cellSize + gap),
          y,
          content: MONTH_NAMES[month],
          fontFamily: typography.functional.family,
          fontSize: 9,
          fontWeight: '500',
          fill: tokens.colors.textSecondary,
          dominantBaseline: 'auto',
        })
      );
      lastMonth = month;
    }
  }

  return group({}, labels);
}

function buildDayLabels({ x, y, cellSize, gap, theme }) {
  const { tokens, typography } = theme;
  return group(
    {},
    DAY_LABELS.map(({ index, label }) =>
      text({
        x,
        y: y + index * (cellSize + gap) + cellSize / 2,
        content: label,
        fontFamily: typography.functional.family,
        fontSize: 9,
        fontWeight: '500',
        fill: tokens.colors.textSecondary,
        textAnchor: 'middle',
        dominantBaseline: 'middle',
      })
    )
  );
}

export async function generateContributions({ context, theme, config }) {
  const { width, height } = config;
  const { tokens, typography } = theme;
  const { profile } = context;

  const contributions = await fetchContributions(profile.username);
  const fontCSS = await buildFontCSS(theme);

  const pad = 40;
  const headerY = 44;
  const dividerY = 62;

  const cellSize = 10;
  const gap = 3;
  const dayLabelX = pad + 10;
  const gridX = pad + 24;
  const gridY = 78;
  const monthLabelY = gridY + 7 * (cellSize + gap) + 14;

  const totalLabel = contributions.total > 0
    ? `${contributions.total} contributions`
    : 'No contribution data';

  const children = [
    defs([...(fontCSS ? [style(fontCSS)] : [])]),

    rect({ x: 0, y: 0, width, height, fill: tokens.colors.surface }),
    rect({
      x: 0.5, y: 0.5,
      width: width - 1, height: height - 1,
      fill: 'none', stroke: tokens.colors.border, strokeWidth: 1,
    }),

    text({
      x: pad, y: headerY,
      content: 'CONTRIBUTION ACTIVITY',
      fontFamily: typography.functional.family,
      fontSize: 10, fontWeight: '500',
      fill: tokens.colors.textSecondary,
      letterSpacing: 3, dominantBaseline: 'auto',
    }),

    text({
      x: width - pad, y: headerY,
      content: totalLabel,
      fontFamily: typography.functional.family,
      fontSize: 10, fontWeight: '500',
      fill: tokens.colors.accentSecondary,
      textAnchor: 'end', dominantBaseline: 'auto',
    }),

    decorativeLine({
      x: pad, y: dividerY,
      width: width - pad * 2,
      stroke: tokens.colors.border, strokeWidth: 1,
    }),
  ];

  if (contributions.weeks.length > 0) {
    children.push(
      buildDayLabels({ x: dayLabelX, y: gridY, cellSize, gap, theme }),
      buildGrid(contributions.weeks, { x: gridX, y: gridY, cellSize, gap, theme }),
      buildMonthLabels(contributions.weeks, { x: gridX, y: monthLabelY, cellSize, gap, theme })
    );
  } else {
    children.push(
      text({
        x: width / 2, y: height / 2,
        content: 'Contribution data requires GITHUB_TOKEN.',
        fontFamily: typography.functional.family,
        fontSize: 11, fontWeight: '500',
        fill: tokens.colors.textSecondary,
        textAnchor: 'middle', dominantBaseline: 'middle',
      })
    );
  }

  const doc = createDocument(width, height, children);
  return serialize(doc);
}

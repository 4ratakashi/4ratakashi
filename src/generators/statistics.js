import { buildFontCSS } from '../design/typography.js';
import { fetchStats } from '../data/github.js';
import { createDocument, serialize } from '../graphics/renderer.js';
import { rect, text, defs, style } from '../graphics/primitives.js';
import { decorativeLine, statBlock, languageBar } from '../graphics/components.js';

function formatNumber(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

const METRIC_LABELS = {
  repositories: 'Repositories',
  stars: 'Stars',
  forks: 'Forks',
  followers: 'Followers',
};

function resolveMetricValue(stats, metric) {
  switch (metric) {
    case 'repositories': return formatNumber(stats.publicRepos);
    case 'stars': return formatNumber(stats.totalStars);
    case 'forks': return formatNumber(stats.totalForks);
    case 'followers': return formatNumber(stats.followers);
    default: return '—';
  }
}

export async function generateStatistics({ context, theme, config }) {
  const { width, height, metrics } = config;
  const { tokens, typography } = theme;
  const { profile } = context;

  const stats = await fetchStats(profile.username);
  const fontCSS = await buildFontCSS(theme);

  const pad = 40;
  const headerY = 44;
  const dividerY = 68;
  const metricsY = 110;
  const langLabelY = 192;
  const langBarY = 212;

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
      content: 'GITHUB STATISTICS',
      fontFamily: typography.functional.family,
      fontSize: 10, fontWeight: '500',
      fill: tokens.colors.textSecondary,
      letterSpacing: 3, dominantBaseline: 'auto',
    }),
    decorativeLine({
      x: pad, y: dividerY,
      width: width - pad * 2,
      stroke: tokens.colors.border, strokeWidth: 1,
    }),
  ];

  const activeMetrics = metrics.length > 0 ? metrics : Object.keys(METRIC_LABELS);
  const blockWidth = (width - pad * 2) / activeMetrics.length;

  for (let i = 0; i < activeMetrics.length; i++) {
    const metric = activeMetrics[i];
    const bx = pad + i * blockWidth;

    if (i > 0) {
      children.push(
        rect({ x: bx, y: metricsY - 24, width: 1, height: 72, fill: tokens.colors.border })
      );
    }

    children.push(
      statBlock({
        label: METRIC_LABELS[metric] ?? metric,
        value: resolveMetricValue(stats, metric),
        x: bx, y: metricsY,
        width: blockWidth,
        theme,
      })
    );
  }

  // Languages section
  if (stats.topLanguages.length > 0) {
    children.push(
      text({
        x: pad, y: langLabelY,
        content: 'TOP LANGUAGES',
        fontFamily: typography.functional.family,
        fontSize: 9, fontWeight: '500',
        fill: tokens.colors.textSecondary,
        letterSpacing: 2, dominantBaseline: 'auto',
      })
    );

    children.push(
      decorativeLine({
        x: pad, y: langLabelY + 10,
        width: width - pad * 2,
        stroke: tokens.colors.border, strokeWidth: 1,
      })
    );
    const maxCount = stats.topLanguages[0].count;
    const barWidth = 100;
    const barGap = (width - pad * 2) / stats.topLanguages.length;

    for (let i = 0; i < stats.topLanguages.length; i++) {
      const { language, count } = stats.topLanguages[i];
      children.push(
        languageBar({
          language, count, maxCount,
          x: pad + i * barGap,
          y: langBarY,
          barWidth,
          theme,
        })
      );
    }
  }

  const doc = createDocument(width, height, children);
  return serialize(doc);
}

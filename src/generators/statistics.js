import { buildFontCSS } from '../design/typography.js';
import { fetchContributions } from '../data/github.js';
import { createDocument, serialize } from '../graphics/renderer.js';

const PAD = 48;
const STAT_Y = 148;
const DIGIT_H = 52;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MOTION_CSS = `
.bg-fade { animation: bg-fade .6s ease-out both; }
.border-fade { animation: bg-fade .8s ease-out both; }
.header-draw { opacity: 0; animation: header-draw .7s ease-out .3s both; }
.line-draw { stroke-dashoffset: 1200; animation: line-draw .6s ease-out .5s both; }
.stat-block { animation: stat-fade .5s ease-out both; }
.rate-bar { animation: rate-bar .6s cubic-bezier(.2,.8,.2,1) both; }
.stroke-draw { stroke-dashoffset: 320; animation: stroke-draw .7s ease-out 1.4s both; }
.strip-fade { opacity: 0; animation: strip-fade .9s ease-out 1.4s both; }
.echo-fade { opacity: 0; animation: echo-fade 1.2s ease-out 1.6s both; }

@keyframes bg-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes header-draw { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
@keyframes line-draw { to { stroke-dashoffset: 0; } }
@keyframes stat-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@keyframes rate-bar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes stroke-draw { to { stroke-dashoffset: 0; } }
@keyframes strip-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes echo-fade { from { opacity: 0; } to { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .bg-fade, .border-fade, .header-draw, .line-draw, .stat-block,
  .rate-bar, .stroke-draw, .strip-fade, .echo-fade {
    animation: none;
    opacity: 1;
    transform: none;
    stroke-dashoffset: 0;
  }
}`;

const el = (tag, attrs, children = []) => ({ tag, attrs, children });
const label = (content, attrs) => el('text', attrs, [{ text: String(content) }]);

function calculateStats(weeks) {
  const days = weeks.flatMap((w) => w.days);
  if (!days.length) return emptyStats();

  const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : 1));
  const total = sorted.reduce((sum, d) => sum + d.count, 0);
  const periodDays = sorted.length;

  // Longest streak
  let longestStreak = 0;
  let run = 0;
  for (const day of sorted) {
    run = day.count > 0 ? run + 1 : 0;
    if (run > longestStreak) longestStreak = run;
  }

  // Current streak — hari berjalan yang belum selesai tidak memutus streak
  let i = sorted.length - 1;
  if (sorted[i]?.count === 0) i--;
  let currentStreak = 0;
  while (i >= 0 && sorted[i].count > 0) {
    currentStreak++;
    i--;
  }

  // Best day — tie-break ke tanggal terbaru
  let bestCount = 0;
  let bestDate = null;
  for (const day of sorted) {
    if (day.count > bestCount || (day.count === bestCount && day.count > 0)) {
      bestCount = day.count;
      bestDate = day.date;
    }
  }

  // Daily average
  const dailyAverage = periodDays > 0 ? +(total / periodDays).toFixed(2) : 0;

  // Peak month — tie-break ke bulan terbaru
  const monthTotals = {};
  for (const day of sorted) {
    const m = day.date.slice(0, 7); // "YYYY-MM"
    monthTotals[m] = (monthTotals[m] ?? 0) + day.count;
  }
  let peakMonth = null;
  let peakCount = 0;
  for (const [m, count] of Object.entries(monthTotals)) {
    if (count > 0 && (count > peakCount || (count === peakCount && m > (peakMonth ?? '')))) {
      peakCount = count;
      peakMonth = m;
    }
  }
  const peakMonthLabel = peakMonth
    ? MONTHS[parseInt(peakMonth.slice(5, 7), 10) - 1]
    : null;

  // Activity rate
  const activeDays = sorted.filter((d) => d.count > 0).length;
  const activityRate = periodDays > 0 ? +((activeDays / periodDays) * 100).toFixed(1) : 0;

  // Longest gap — hanya antara hari aktif pertama dan terakhir
  const firstActive = sorted.findIndex((d) => d.count > 0);
  const lastActive = sorted.findLastIndex((d) => d.count > 0);
  let longestGap = 0;
  if (firstActive !== -1 && lastActive !== -1 && lastActive > firstActive) {
    let gapRun = 0;
    for (let j = firstActive + 1; j <= lastActive; j++) {
      gapRun = sorted[j].count === 0 ? gapRun + 1 : 0;
      if (gapRun > longestGap) longestGap = gapRun;
    }
  }

  return {
    total,
    longestStreak,
    currentStreak,
    bestDay: { date: bestDate, count: bestCount },
    dailyAverage,
    peakMonth: { label: peakMonthLabel, count: peakCount },
    activityRate,
    longestGap,
  };
}

function emptyStats() {
  return {
    total: 0,
    longestStreak: 0,
    currentStreak: 0,
    bestDay: { date: null, count: 0 },
    dailyAverage: 0,
    peakMonth: { label: null, count: 0 },
    activityRate: 0,
    longestGap: 0,
  };
}

function formatStatValue(key, stats) {
  switch (key) {
    case 'dailyAverage': return String(stats.dailyAverage.toFixed(2));
    case 'peakMonth':    return stats.peakMonth.label ?? '—';
    case 'activityRate': return `${stats.activityRate.toFixed(1)}%`;
    case 'longestGap':   return String(stats.longestGap);
    default:             return '—';
  }
}

function buildStatText(items, variant, colors, typography) {
  return items.flatMap(([caption, value], i) => {
    const x = PAD + i * 270;
    const delay = 0.7 + i * 0.08;
    return [
      el('g', { class: 'stat-block', style: `animation-delay: ${delay}s` }, [
        label(value, {
          x,
          y: STAT_Y - 10,
          fill: colors.textPrimary,
          'font-family': typography.editorial.family,
          'font-size': 44,
          'font-weight': 'normal',
        }),
        label(caption, {
          x,
          y: STAT_Y + 22,
          fill: colors.textSecondary,
          'font-family': typography.functional.family,
          'font-size': 10,
          'font-weight': 500,
          'letter-spacing': 2,
        }),
      ]),
    ];
  });
}

function buildRateBar(activityRate, colors, width) {
  const barX = PAD + 2 * 270;
  const barY = STAT_Y + 36;
  const barW = 200;
  const filled = Math.round((Math.min(activityRate, 100) / 100) * barW);

  return [
    el('rect', { x: barX, y: barY, width: barW, height: 2, fill: colors.borderSubtle }),
    el('rect', {
      class: 'rate-bar',
      x: barX, y: barY,
      width: filled, height: 2,
      fill: colors.accentPrimary,
      style: 'transform-origin: left center',
    }),
  ];
}

function buildDiagonalStroke(width, height, colors) {
  // Ink stroke diagonal di pojok kanan bawah
  const x1 = width - PAD - 80;
  const y1 = height - 32;
  const x2 = width - PAD + 20;
  const y2 = height - 90;
  const length = Math.hypot(x2 - x1, y2 - y1);

  return el('line', {
    class: 'stroke-draw',
    x1, y1, x2, y2,
    stroke: colors.accentPrimary,
    'stroke-width': 4,
    'stroke-linecap': 'round',
    'stroke-dasharray': length,
    opacity: 0.18,
  });
}

function buildVerticalStrip(width, height, colors, typography) {
  const stripX = width - 48;
  const chinese = typography.chinese?.family ?? typography.editorial.family;

  return el('g', { class: 'strip-fade' }, [
    el('rect', {
      x: stripX, y: 0,
      width: 48, height,
      fill: colors.accentPrimary,
      opacity: 0.04,
    }),
    label('統計', {
      x: stripX + 24,
      y: height / 2 + 16,
      fill: colors.textSecondary,
      'font-family': chinese,
      'font-size': 22,
      'text-anchor': 'middle',
      'writing-mode': 'tb',
      opacity: 0.22,
    }),
  ]);
}

function buildGridEcho(width, height, colors) {
  const cols = 5;
  const rows = 4;
  const size = 8;
  const gap = 4;
  const pitch = size + gap;
  const startX = width - 48 - cols * pitch - 24;
  const startY = height - rows * pitch - 28;

  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(el('rect', {
        x: startX + c * pitch,
        y: startY + r * pitch,
        width: size, height: size,
        rx: 2,
        fill: colors.accentPrimary,
      }));
    }
  }

  return el('g', { class: 'echo-fade', opacity: 0.07 }, cells);
}

function buildVariant(variant, { width, height }, theme, stats, fontCSS) {
  const colors = theme.tokens.modes[variant];
  const { typography } = theme;
  const chinese = typography.chinese?.family ?? typography.editorial.family;
  const lineWidth = width - PAD * 2 - 48;

  const statItems = [
    ['DAILY AVERAGE', formatStatValue('dailyAverage', stats)],
    ['PEAK MONTH',    formatStatValue('peakMonth', stats)],
    ['ACTIVITY RATE', formatStatValue('activityRate', stats)],
    ['LONGEST GAP',   formatStatValue('longestGap', stats)],
  ];

  return serialize(createDocument(width, height, [
    el('defs', {}, []),
    el('style', {}, [{ text: `${fontCSS}\n${MOTION_CSS}` }]),
    el('clipPath', { id: `card-stats-${variant}` }, [
      el('rect', { width, height, rx: 24 }),
    ]),
    el('g', { 'clip-path': `url(#card-stats-${variant})` }, [

      el('rect', { class: 'bg-fade', width, height, fill: colors.background }),

      // Vertical strip (Opsi B)
      buildVerticalStrip(width, height, colors, typography),

      // Grid echo (Opsi C)
      buildGridEcho(width, height, colors),

      // Header — kanji + label
      label('記録', {
        class: 'header-draw',
        x: PAD, y: 66,
        fill: colors.accentPrimary,
        'font-family': chinese,
        'font-size': 38,
      }),
      label('ACTIVITY STATISTICS', {
        class: 'header-draw',
        style: 'animation-delay: 0.38s',
        x: PAD + 96, y: 62,
        fill: colors.textPrimary,
        'font-family': typography.editorial.family,
        'font-size': 26,
        'letter-spacing': 5,
      }),

      // Separator line
      el('line', {
        class: 'line-draw',
        x1: PAD, y1: 96,
        x2: PAD + lineWidth, y2: 96,
        stroke: colors.borderSubtle,
        'stroke-width': 1,
        'stroke-dasharray': lineWidth,
      }),

      // Stat values
      ...buildStatText(statItems, variant, colors, typography),

      // Activity rate progress bar
      ...buildRateBar(stats.activityRate, colors, width),

      // Diagonal ink stroke (Opsi A)
      buildDiagonalStroke(width, height, colors),
    ]),

    el('rect', {
      class: 'border-fade',
      x: 1.5, y: 1.5,
      width: width - 3, height: height - 3,
      rx: 22.5,
      fill: 'none',
      stroke: colors.borderSubtle,
      'stroke-width': 3,
    }),
  ]));
}

export async function generateStatistics({ context, theme, config }) {
  const [contributions, fontCSS] = await Promise.all([
    fetchContributions(context.profile.username),
    buildFontCSS(theme),
  ]);

  if (!contributions.weeks.length) throw new Error('No contribution data. Is GITHUB_TOKEN set?');

  const stats = calculateStats(contributions.weeks);

  return {
    dark: buildVariant('dark', config, theme, stats, fontCSS),
    light: buildVariant('light', config, theme, stats, fontCSS),
  };
}

export { calculateStats };

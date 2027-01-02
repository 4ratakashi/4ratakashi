import { buildFontCSS } from '../design/typography.js';
import { fetchContributions } from '../data/github.js';
import { createDocument, serialize } from '../graphics/renderer.js';

const PAD = 48;
const GRID_X = 76;
const GRID_Y = 224;
const GAP = 5;
const DIGIT_H = 52;

const LEVEL_OPACITY = {
  FIRST_QUARTILE: 0.45,
  SECOND_QUARTILE: 0.65,
  THIRD_QUARTILE: 0.76,
  FOURTH_QUARTILE: 1,
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MOTION_CSS = `
.bg-fade { animation: bg-fade .6s ease-out both; }
.border-fade { animation: bg-fade .8s ease-out both; }
.header-draw { opacity: 0; animation: header-draw .7s ease-out .3s both; }
.line-draw { stroke-dashoffset: 1200; animation: line-draw .6s ease-out .5s both; }
.stat-block { animation: stat-fade .5s ease-out both; }
.ink { animation: ink-bleed .5s ease-out both; }
.ember { animation: ember 3.2s ease-in-out infinite; }
.ember-glow { animation: ember-glow 3.2s ease-in-out infinite; }
.roll { animation: roll 1.6s cubic-bezier(.2,.8,.2,1) both; }
.seal { transform-box: fill-box; transform-origin: center; animation: stamp .55s cubic-bezier(.3,1.6,.4,1) 2s both; }
.seal-spread { opacity: 0; transform-box: fill-box; transform-origin: center; animation: seal-spread .4s ease-out 2.45s both; }
.ripple { opacity: 0; transform-box: fill-box; transform-origin: center; animation: ripple 10.6s ease-out infinite; }
.ripple-lag { opacity: 0; transform-box: fill-box; transform-origin: center; animation: ripple-lag 10.6s ease-out infinite; }
.pulse-outline { opacity: 0; animation: pulse-outline 5.6s ease-in-out infinite; }

@keyframes bg-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes header-draw { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
@keyframes line-draw { to { stroke-dashoffset: 0; } }
@keyframes stat-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@keyframes ink-bleed { from { opacity: 0; transform: scaleX(0); } to { opacity: 1; transform: scaleX(1); } }
@keyframes ember { 50% { opacity: .55; } }
@keyframes ember-glow { 50% { opacity: .7; } }
@keyframes roll { from { transform: translateY(0); } }
@keyframes stamp { from { opacity: 0; transform: scale(2.4) rotate(-14deg); } to { opacity: 1; transform: scale(1) rotate(0deg); } }
@keyframes seal-spread { from { opacity: .35; transform: scale(1); } to { opacity: 0; transform: scale(1.5); } }
@keyframes ripple {
  0%, 24.5% { transform: scale(1); opacity: 0; }
  24.6% { transform: scale(1); opacity: .5; }
  43.4% { transform: scale(3.5); opacity: 0; }
  100% { transform: scale(3.5); opacity: 0; }
}
@keyframes ripple-lag {
  0%, 43.4% { transform: scale(1); opacity: 0; }
  43.5% { transform: scale(1); opacity: .5; }
  62.3% { transform: scale(3.5); opacity: 0; }
  100% { transform: scale(3.5); opacity: 0; }
}
@keyframes pulse-outline {
  0%, 46.4% { opacity: 0; }
  46.5% { opacity: .9; }
  73.2% { opacity: .2; }
  100% { opacity: .9; }
}

@media (prefers-reduced-motion: reduce) {
  .bg-fade, .border-fade, .header-draw, .line-draw, .stat-block,
  .ink, .ember, .ember-glow, .roll, .seal, .seal-spread {
    animation: none;
    opacity: 1;
    transform: none;
    stroke-dashoffset: 0;
  }
  .ripple, .ripple-lag { animation: none; opacity: 0; }
  .pulse-outline { animation: none; opacity: .9; }
}`;

const el = (tag, attrs, children = []) => ({ tag, attrs, children });
const label = (content, attrs) => el('text', attrs, [{ text: String(content) }]);

function summarize(days) {
  let longest = 0;
  let run = 0;
  for (const day of days) {
    run = day.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  let i = days.length - 1;
  if (days[i]?.count === 0) i--;
  let current = 0;
  while (i >= 0 && days[i].count > 0) {
    current++;
    i--;
  }

  return { longest, current, best: Math.max(0, ...days.map((d) => d.count)) };
}

function odometer(value, { x, y, id, fill, family, delay }) {
  const digits = [...String(value)];
  const step = 24;

  return el('g', { class: 'stat-block', style: `animation-delay: ${delay}s` }, [
    el('clipPath', { id }, [el('rect', { x, y: y - 40, width: digits.length * step, height: DIGIT_H })]),
    el('g', { 'clip-path': `url(#${id})`, 'font-family': family, 'font-size': 44, fill, 'text-anchor': 'middle' },
      digits.map((digit, i) =>
        el('g', {
          class: 'roll',
          style: `transform: translateY(${-Number(digit) * DIGIT_H}px); animation-delay: ${delay + i * 0.12}s`,
        }, Array.from({ length: 10 }, (_, n) => label(n, { x: x + i * step + step / 2, y: y + n * DIGIT_H })))
      )),
  ]);
}

function buildStats(items, variant, colors, typography) {
  return items.flatMap(([caption, value], i) => {
    const x = PAD + i * 230;
    const delay = 0.7 + i * 0.08;
    return [
      odometer(value, { x, y: 132, id: `odo-${variant}-${i}`, fill: colors.textPrimary, family: typography.editorial.family, delay }),
      el('g', { class: 'stat-block', style: `animation-delay: ${delay + 0.05}s` }, [
        label(caption, {
          x, y: 162, fill: colors.textSecondary, 'font-family': typography.functional.family,
          'font-size': 10, 'font-weight': 500, 'letter-spacing': 2,
        }),
      ]),
    ];
  });
}

function buildGrid(weeks, pitch, colors, bestCount) {
  const size = pitch - GAP;

  return weeks.map((week, w) =>
    el('g', {
      class: 'ink',
      style: `transform-origin: ${GRID_X + w * pitch}px ${GRID_Y}px; animation-delay: ${(0.9 + w * 0.022).toFixed(3)}s`,
    },
      week.days.map((day) => {
        const opacity = LEVEL_OPACITY[day.level];

        if (day.level !== 'FOURTH_QUARTILE') {
          return el('rect', {
            x: GRID_X + w * pitch,
            y: GRID_Y + new Date(day.date).getUTCDay() * pitch,
            width: size,
            height: size,
            rx: 3,
            fill: opacity ? colors.accentPrimary : colors.borderSubtle,
            opacity,
          });
        }

        return el('g', { class: 'ember', style: `animation-delay: ${(w % 8) * 0.4}s` }, [
          el('rect', {
            x: GRID_X + w * pitch - 2,
            y: GRID_Y + new Date(day.date).getUTCDay() * pitch - 2,
            width: size + 4,
            height: size + 4,
            rx: 4,
            fill: colors.accentPrimary,
            opacity: 0.35,
            filter: 'url(#glow-ember)',
            class: 'ember-glow',
            style: `animation-delay: ${(w % 8) * 0.4 + 0.2}s`,
          }),
          el('rect', {
            x: GRID_X + w * pitch,
            y: GRID_Y + new Date(day.date).getUTCDay() * pitch,
            width: size,
            height: size,
            rx: 3,
            fill: colors.accentPrimary,
            opacity,
          }),
        ]);
      })));
}

function buildRipples(weeks, pitch, colors, bestCount) {
  const size = pitch - GAP;
  const ripples = [];

  weeks.forEach((week, w) => {
    week.days.forEach((day) => {
      if (day.count !== bestCount) return;
      const cx = GRID_X + w * pitch + size / 2;
      const cy = GRID_Y + new Date(day.date).getUTCDay() * pitch + size / 2;
      ripples.push(
        el('g', {}, [
          el('circle', { cx, cy, r: size / 2, fill: 'none', stroke: colors.accentPrimary, 'stroke-width': 1.5, class: 'ripple' }),
          el('circle', { cx, cy, r: size / 2, fill: 'none', stroke: colors.accentPrimary, 'stroke-width': 1, class: 'ripple-lag' }),
        ])
      );
    });
  });

  return ripples;
}

function buildLastDayOutline(weeks, pitch, colors) {
  const size = pitch - GAP;
  let lastDay = null;
  let lastWeekIdx = -1;

  weeks.forEach((week, w) => {
    week.days.forEach((day) => {
      if (!lastDay || day.date > lastDay.date) {
        lastDay = day;
        lastWeekIdx = w;
      }
    });
  });

  if (!lastDay) return null;

  return el('rect', {
    x: GRID_X + lastWeekIdx * pitch,
    y: GRID_Y + new Date(lastDay.date).getUTCDay() * pitch,
    width: size,
    height: size,
    rx: 3,
    fill: 'none',
    stroke: colors.accentPrimary,
    'stroke-width': 1.5,
    class: 'pulse-outline',
  });
}

function buildFooter(weeks, pitch, colors, family, width, height) {
  const allDays = weeks.flatMap((w) => w.days).filter((d) => d.date);
  const dates = allDays.map((d) => d.date).sort();
  const first = new Date(dates[0]);
  const last = new Date(dates[dates.length - 1]);
  const rangeText = `${MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()} – ${MONTHS[last.getUTCMonth()]} ${last.getUTCFullYear()}`;

  const y = height - 20;
  const textAttrs = { fill: colors.textSecondary, 'font-family': family, 'font-size': 10, 'font-weight': 500, 'letter-spacing': 1 };
  const swatchSize = 8;
  const swatchGap = 4;
  const legendLevels = [0, LEVEL_OPACITY.FIRST_QUARTILE, LEVEL_OPACITY.SECOND_QUARTILE, LEVEL_OPACITY.THIRD_QUARTILE, LEVEL_OPACITY.FOURTH_QUARTILE];

  const lessText = label('Less', { ...textAttrs, y });
  const moreText = label('More', { ...textAttrs, y });

  const lessWidth = 26;
  const moreWidth = 28;
  const swatchesWidth = legendLevels.length * (swatchSize + swatchGap) - swatchGap;
  const legendWidth = lessWidth + swatchGap * 2 + swatchesWidth + swatchGap * 2 + moreWidth;
  const legendX = width - PAD - legendWidth;

  const swatches = legendLevels.map((opacity, i) =>
    el('rect', {
      x: legendX + lessWidth + swatchGap * 2 + i * (swatchSize + swatchGap),
      y: y - swatchSize + 1,
      width: swatchSize,
      height: swatchSize,
      rx: 2,
      fill: opacity ? colors.accentPrimary : colors.borderSubtle,
      opacity: opacity || 1,
    })
  );

  return [
    label(rangeText, { ...textAttrs, x: PAD, y }),
    el('g', {}, [
      label('Less', { ...textAttrs, x: legendX, y }),
      ...swatches,
      label('More', { ...textAttrs, x: legendX + lessWidth + swatchGap * 2 + swatchesWidth + swatchGap * 2, y }),
    ]),
  ];
}

function buildAxis(weeks, pitch, colors, family) {
  const attrs = { fill: colors.textSecondary, 'font-family': family, 'font-size': 10, 'font-weight': 500 };

  const starts = [];
  weeks.forEach((week, w) => {
    const month = new Date(week.days[0].date).getUTCMonth();
    if (starts.at(-1)?.month !== month) starts.push({ month, w });
  });

  const months = starts
    .filter(({ w }, i) => (starts[i + 1]?.w ?? weeks.length) - w >= 3)
    .map(({ month, w }) => label(MONTHS[month], { ...attrs, x: GRID_X + w * pitch, y: GRID_Y - 10 }));

  const days = [[1, 'M'], [3, 'W'], [5, 'F']].map(([row, name]) =>
    label(name, { ...attrs, x: PAD, y: GRID_Y + row * pitch + pitch / 2 }));

  return [...months, ...days];
}

function buildDefs(colors) {
  return el('defs', {}, [
    el('filter', { id: 'glow-ember', x: '-50%', y: '-50%', width: '200%', height: '200%' }, [
      el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 3, result: 'blur' }),
      el('feMerge', {}, [
        el('feMergeNode', { in: 'blur' }),
        el('feMergeNode', { in: 'blur' }),
        el('feMergeNode', { in: 'SourceGraphic' }),
      ]),
    ]),
    el('filter', { id: 'grain' }, [
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.65', numOctaves: 3, stitchTiles: 'stitch', result: 'noise' }),
      el('feColorMatrix', { type: 'saturate', values: 0, in: 'noise', result: 'gray' }),
      el('feBlend', { in: 'SourceGraphic', in2: 'gray', mode: 'overlay', result: 'blended' }),
      el('feComponentTransfer', { in: 'blended' }, [
        el('feFuncA', { type: 'linear', slope: 0.04 }),
      ]),
    ]),
  ]);
}

function buildVariant(variant, { width, height }, theme, contributions, fontCSS) {
  const colors = theme.tokens.modes[variant];
  const { typography } = theme;
  const weeks = contributions.weeks.filter((week) => week.days.length);
  const stats = summarize(weeks.flatMap((week) => week.days));
  const pitch = (width - GRID_X - PAD + GAP) / weeks.length;
  const chinese = typography.chinese.family ?? typography.editorial.family;
  const lineWidth = width - PAD * 2;
  const sealX = width - PAD - 60;

  const lastDayOutline = buildLastDayOutline(weeks, pitch, colors);

  return serialize(createDocument(width, height, [
    buildDefs(colors),
    el('style', {}, [{ text: `${fontCSS}\n${MOTION_CSS}` }]),
    el('clipPath', { id: `card-${variant}` }, [el('rect', { width, height, rx: 24 })]),
    el('g', { 'clip-path': `url(#card-${variant})` }, [
      el('rect', { class: 'bg-fade', width, height, fill: colors.background }),
      el('rect', { width, height, fill: colors.textPrimary, opacity: 0.03, filter: 'url(#grain)' }),
      label('足迹', {
        class: 'header-draw',
        x: PAD, y: 66,
        fill: colors.accentPrimary,
        'font-family': chinese,
        'font-size': 38,
      }),
      label('CONTRIBUTIONS', {
        class: 'header-draw',
        style: 'animation-delay: 0.38s',
        x: PAD + 96, y: 62,
        fill: colors.textPrimary,
        'font-family': typography.editorial.family,
        'font-size': 26,
        'letter-spacing': 5,
      }),
      ...buildStats([
        ['LAST 12 MONTHS', contributions.total],
        ['LONGEST STREAK', stats.longest],
        ['ACTIVE DAYS', stats.current],
        ['BEST DAY', stats.best],
      ], variant, colors, typography),
      el('line', {
        class: 'line-draw',
        x1: PAD, y1: 186,
        x2: PAD + lineWidth, y2: 186,
        stroke: colors.borderSubtle,
        'stroke-width': 1,
        'stroke-dasharray': lineWidth,
      }),
      ...buildAxis(weeks, pitch, colors, typography.functional.family),
      ...buildGrid(weeks, pitch, colors, stats.best),
      ...buildRipples(weeks, pitch, colors, stats.best),
      ...(lastDayOutline ? [lastDayOutline] : []),
      ...buildFooter(weeks, pitch, colors, typography.functional.family, width, height),
      el('g', { class: 'seal-spread' }, [
        el('rect', { x: sealX - 4, y: 36, width: 68, height: 68, rx: 8, fill: colors.accentPrimary }),
      ]),
      el('g', { class: 'seal' }, [
        el('rect', { x: sealX, y: 40, width: 60, height: 60, rx: 6, fill: colors.accentPrimary }),
        label('静', {
          x: sealX + 30, y: 85,
          fill: colors.background,
          'text-anchor': 'middle',
          'font-family': chinese,
          'font-size': 42,
        }),
      ]),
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

export async function generateContributions({ context, theme, config }) {
  const [contributions, fontCSS] = await Promise.all([
    fetchContributions(context.profile.username),
    buildFontCSS(theme),
  ]);
  if (!contributions.weeks.length) throw new Error('No contribution data. Is GITHUB_TOKEN set?');

  return {
    dark: buildVariant('dark', config, theme, contributions, fontCSS),
    light: buildVariant('light', config, theme, contributions, fontCSS),
  };
}

import { buildFontCSS } from '../design/typography.js';
import { fetchContributions } from '../data/github.js';
import { createDocument, serialize } from '../graphics/renderer.js';

const PAD = 48;
const GRID_X = 76;
const GRID_Y = 224;
const GAP = 5;
const DIGIT_H = 52;

const LEVEL_OPACITY = {
  FIRST_QUARTILE: 0.3,
  SECOND_QUARTILE: 0.52,
  THIRD_QUARTILE: 0.76,
  FOURTH_QUARTILE: 1,
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MOTION_CSS = `
.ink { animation: ink .7s ease-out both; }
.ember { animation: ember 3.2s ease-in-out infinite; }
.roll { animation: roll 1.6s cubic-bezier(.2,.8,.2,1) both; }
.ripple { opacity: 0; transform-box: fill-box; transform-origin: center; animation: ripple 6s ease-out infinite; }
.seal { transform-box: fill-box; transform-origin: center; animation: stamp .5s cubic-bezier(.3,1.4,.5,1) 2s both; }
@keyframes ink { from { opacity: 0; } }
@keyframes ember { 50% { opacity: .55; } }
@keyframes roll { from { transform: translateY(0); } }
@keyframes ripple { 0% { opacity: .5; transform: scale(.2); } 100% { opacity: 0; transform: scale(1); } }
@keyframes stamp { from { opacity: 0; transform: scale(2.2) rotate(-12deg); } }
@media (prefers-reduced-motion: reduce) {
  .ink, .ember, .roll, .ripple, .seal { animation: none; }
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

  // An empty today does not break the streak yet.
  let i = days.length - 1;
  if (days[i]?.count === 0) i--;
  let current = 0;
  while (i >= 0 && days[i].count > 0) {
    current++;
    i--;
  }

  return { longest, current, best: Math.max(0, ...days.map((d) => d.count)) };
}

function odometer(value, { x, y, id, fill, family }) {
  const digits = [...String(value)];
  const step = 24;

  return el('g', {}, [
    el('clipPath', { id }, [el('rect', { x, y: y - 40, width: digits.length * step, height: DIGIT_H })]),
    el('g', { 'clip-path': `url(#${id})`, 'font-family': family, 'font-size': 44, fill, 'text-anchor': 'middle' },
      digits.map((digit, i) =>
        el('g', {
          class: 'roll',
          style: `transform: translateY(${-Number(digit) * DIGIT_H}px); animation-delay: ${i * 0.12}s`,
        }, Array.from({ length: 10 }, (_, n) => label(n, { x: x + i * step + step / 2, y: y + n * DIGIT_H })))
      )),
  ]);
}

function buildStats(items, variant, colors, typography) {
  return items.flatMap(([caption, value], i) => {
    const x = PAD + i * 230;
    return [
      odometer(value, { x, y: 132, id: `odo-${variant}-${i}`, fill: colors.textPrimary, family: typography.editorial.family }),
      label(caption, {
        x, y: 162, fill: colors.textSecondary, 'font-family': typography.functional.family,
        'font-size': 10, 'font-weight': 500, 'letter-spacing': 2,
      }),
    ];
  });
}

function buildGrid(weeks, pitch, colors) {
  const size = pitch - GAP;

  return weeks.map((week, w) =>
    el('g', { class: 'ink', style: `animation-delay: ${(w * 0.025).toFixed(3)}s` },
      week.days.map((day) => {
        const opacity = LEVEL_OPACITY[day.level];
        const cell = el('rect', {
          x: GRID_X + w * pitch,
          y: GRID_Y + new Date(day.date).getUTCDay() * pitch,
          width: size,
          height: size,
          rx: 3,
          fill: opacity ? colors.accentPrimary : colors.borderSubtle,
          opacity,
        });
        if (day.level !== 'FOURTH_QUARTILE') return cell;
        return el('g', { class: 'ember', style: `animation-delay: ${(w % 8) * 0.4}s` }, [cell]);
      })));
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

function buildVariant(variant, { width, height }, theme, contributions, fontCSS) {
  const colors = theme.tokens.modes[variant];
  const { typography } = theme;
  const weeks = contributions.weeks.filter((week) => week.days.length);
  const stats = summarize(weeks.flatMap((week) => week.days));
  const pitch = (width - GRID_X - PAD + GAP) / weeks.length;
  const chinese = typography.chinese.family ?? typography.editorial.family;

  const ripples = [0, 2, 4].map((delay) =>
    el('circle', {
      class: 'ripple', style: `animation-delay: ${delay}s`,
      cx: 120, cy: 120, r: 110, fill: 'none', stroke: colors.accentPrimary, 'stroke-width': 1,
    }));

  return serialize(createDocument(width, height, [
    el('style', {}, [{ text: `${fontCSS}\n${MOTION_CSS}` }]),
    el('clipPath', { id: `card-${variant}` }, [el('rect', { width, height, rx: 24 })]),
    el('g', { 'clip-path': `url(#card-${variant})` }, [
      el('rect', { width, height, fill: colors.background }),
      ...ripples,
      label('足迹', { x: PAD, y: 66, fill: colors.accentPrimary, 'font-family': chinese, 'font-size': 38 }),
      label('CONTRIBUTIONS', {
        x: PAD + 96, y: 62, fill: colors.textPrimary,
        'font-family': typography.editorial.family, 'font-size': 26, 'letter-spacing': 5,
      }),
      ...buildStats([
        ['PAST YEAR', contributions.total],
        ['LONGEST STREAK', stats.longest],
        ['CURRENT STREAK', stats.current],
        ['BEST DAY', stats.best],
      ], variant, colors, typography),
      el('line', { x1: PAD, y1: 186, x2: width - PAD, y2: 186, stroke: colors.borderSubtle }),
      ...buildAxis(weeks, pitch, colors, typography.functional.family),
      ...buildGrid(weeks, pitch, colors),
      el('g', { class: 'seal' }, [
        el('rect', { x: width - PAD - 60, y: 40, width: 60, height: 60, rx: 6, fill: colors.accentPrimary }),
        label('静', {
          x: width - PAD - 30, y: 85, fill: colors.background, 'text-anchor': 'middle',
          'font-family': chinese, 'font-size': 42,
        }),
      ]),
    ]),
    el('rect', {
      x: 1.5, y: 1.5, width: width - 3, height: height - 3, rx: 22.5,
      fill: 'none', stroke: colors.borderSubtle, 'stroke-width': 3,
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
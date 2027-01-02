import { createDocument, serialize } from '../graphics/renderer.js';

const WATER = 300;
const el = (tag, attrs, children = []) => ({ tag, attrs, children });

// Angka acak ber-seed: bentuk pohon tetap sama di setiap generate.
function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function buildTree(colors) {
  const rand = seeded(11);
  const branches = [];
  const leaves = [];
  const reds = [colors.graphicRed, colors.graphicDarkRed, colors.accentPrimary];

  const leaf = (x, y, scale) =>
    el('path', {
      d: 'M0-7C5-4 5 3 0 7C-5 3-5-4 0-7Z',
      fill: reds[Math.floor(rand() * reds.length)],
      opacity: (0.65 + rand() * 0.35).toFixed(2),
      transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(rand() * 360)}) scale(${scale.toFixed(2)})`,
    });

  const grow = (x, y, angle, length, width, depth) => {
    const x2 = x + Math.cos(angle) * length;
    const y2 = y + Math.sin(angle) * length;
    branches.push(el('line', { x1: x.toFixed(1), y1: y.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), 'stroke-width': width.toFixed(1) }));

    if (depth <= 2) {
      for (let i = 0; i < 9; i++) {
        leaves.push(leaf(x2 + (rand() - 0.5) * 56, y2 + (rand() - 0.5) * 40, 0.7 + rand() * 0.7));
      }
    }
    if (depth === 0) return;

    for (const side of [-1, 1]) {
      grow(x2, y2, angle + side * (0.35 + rand() * 0.35), length * (0.72 + rand() * 0.1), width * 0.65, depth - 1);
    }
  };

  grow(1050, WATER, -Math.PI / 2 - 0.12, 82, 18, 5);

  return el('g', { id: 'tree' }, [
    el('g', { stroke: colors.graphicDarkRed, 'stroke-linecap': 'round' }, branches),
    el('g', { class: 'sway' }, leaves),
  ]);
}

function buildFallingLeaves(colors) {
  const rand = seeded(29);
  return Array.from({ length: 22 }, (_, i) => {
    const x = Math.round(420 + rand() * 780);
    const y = Math.round(60 + rand() * 120);
    const duration = (7 + rand() * 6).toFixed(1);
    const drift = Math.round(-220 + rand() * 160);

    return el('g', { transform: `translate(${x} ${y})` }, [
      el('g', {
        class: 'leaf',
        style: `--dx:${drift}px;--dy:${WATER - y + Math.round(rand() * 60)}px;animation-duration:${duration}s;animation-delay:-${(rand() * duration).toFixed(1)}s`,
      }, [
        el('path', { d: 'M0-7C5-4 5 3 0 7C-5 3-5-4 0-7Z', fill: i % 3 ? colors.graphicRed : colors.graphicDarkRed }),
      ]),
    ]);
  });
}

function buildStars(colors) {
  // [x jatuh, y jatuh, delay]
  return [[170, 330, 0], [520, 355, 2], [330, 318, 4]].flatMap(([x, y, delay]) => [
    el('g', { transform: `translate(${x} ${y}) rotate(45)` }, [
      el('g', { class: 'star', style: `animation-delay:${delay}s` }, [
        el('line', { x1: -80, y1: 0, x2: 0, y2: 0, stroke: colors.accentPrimary, 'stroke-width': 2, 'stroke-linecap': 'round' }),
        el('circle', { r: 3, fill: colors.textPrimary }),
      ]),
    ]),
    ...[0, 0.5].map((offset) =>
      el('ellipse', {
        class: 'ripple',
        style: `animation-delay:${delay + offset}s`,
        cx: x, cy: y, rx: 90, ry: 14,
        fill: 'none', stroke: colors.accentPrimary, 'stroke-width': 1.5,
      })),
  ]);
}

const MOTION_CSS = `
.sway{animation:sway 7s ease-in-out infinite alternate;transform-origin:1040px 180px}
.leaf{opacity:0;animation:leaf linear infinite}
.star{opacity:0;animation:star 6s linear infinite}
.ripple{opacity:0;transform-box:fill-box;transform-origin:center;animation:ripple 6s ease-out infinite}
.reflect{animation:reflect 5s ease-in-out infinite alternate}
@keyframes sway{from{transform:rotate(-.7deg)}to{transform:rotate(.7deg)}}
@keyframes leaf{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:1}50%{transform:translate(calc(var(--dx)*.3),calc(var(--dy)*.5)) rotate(200deg)}90%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) rotate(420deg);opacity:0}}
@keyframes star{0%{transform:translateX(-380px);opacity:0}4%{opacity:1}16%{transform:translateX(0);opacity:1}18%,100%{transform:translateX(0);opacity:0}}
@keyframes ripple{0%,16%{transform:scale(.1);opacity:0}17%{opacity:.8}55%,100%{transform:scale(1);opacity:0}}
@keyframes reflect{from{transform:translateX(-4px)}to{transform:translateX(4px)}}
@media (prefers-reduced-motion:reduce){.sway,.leaf,.star,.ripple,.reflect{animation:none}}
`;

function buildVariant(variant, { width, height }, theme) {
  const colors = theme.tokens.modes[variant];
  const clip = `closing-${variant}`;

  return serialize(createDocument(width, height, [
    el('style', {}, [{ text: MOTION_CSS }]),
    el('clipPath', { id: clip }, [el('rect', { width, height, rx: 24 })]),
    el('g', { 'clip-path': `url(#${clip})` }, [
      el('rect', { width, height, fill: colors.background }),
      el('circle', { cx: 1050, cy: 170, r: 135, fill: colors.graphicRed, opacity: 0.12 }),
      buildTree(colors),
      // Pantulan pohon di air
      el('g', { transform: `translate(0 ${WATER * 1.45}) scale(1 -.45)`, opacity: 0.2 }, [
        el('g', { class: 'reflect' }, [el('use', { href: '#tree' })]),
      ]),
      el('line', { x1: 0, y1: WATER, x2: width, y2: WATER, stroke: colors.borderSubtle }),
      ...buildStars(colors),
      ...buildFallingLeaves(colors),
    ]),
    el('rect', { x: 1.5, y: 1.5, width: width - 3, height: height - 3, rx: 22.5, fill: 'none', stroke: colors.borderSubtle, 'stroke-width': 3 }),
  ]));
}

export async function generateClosing({ theme, config }) {
  return {
    dark: buildVariant('dark', config, theme),
    light: buildVariant('light', config, theme),
  };
}
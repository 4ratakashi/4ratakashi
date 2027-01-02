import { createDocument, serialize } from '../graphics/renderer.js';

const W = 1280;
const H = 400;
const WATER_Y = 295;

const el = (tag, attrs, children = []) => ({ tag, attrs, children });
const css = (text) => el('style', {}, [{ text }]);

// ─── Seeded RNG ───────────────────────────────────────────────────────────────

function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807 + 0) % 2147483647) / 2147483647;
}

// ─── Hex helpers ─────────────────────────────────────────────────────────────

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function withAlpha(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a.toFixed(2)})`;
}

// ─── Bloom / glow helpers ─────────────────────────────────────────────────────

/**
 * Builds a static soft-glow circle using a feGaussianBlur filter.
 * filterUnits="userSpaceOnUse" with explicit x/y/width/height so the blur
 * region stays fixed in canvas space and never clips.
 * Only applied to static, non-animated elements.
 */
function buildGlow(cx, cy, r, color, blur, opacity, filterId) {
  const pad  = blur * 3;
  const x    = cx - r - pad;
  const y    = cy - r - pad;
  const size = (r + pad) * 2;

  return [
    el('defs', {}, [
      el('filter', {
        id: filterId,
        filterUnits: 'userSpaceOnUse',
        x: x.toFixed(0), y: y.toFixed(0),
        width: size.toFixed(0), height: size.toFixed(0),
      }, [
        el('feGaussianBlur', { stdDeviation: blur, result: 'blur' }),
        el('feMerge', {}, [
          el('feMergeNode', { in: 'blur' }),
          el('feMergeNode', { in: 'SourceGraphic' }),
        ]),
      ]),
    ]),
    el('circle', {
      cx, cy, r,
      fill: color,
      opacity: opacity.toFixed(2),
      filter: `url(#${filterId})`,
    }),
  ];
}

/**
 * Radial gradient halo for the flash ellipse — no filter, gradient only.
 * Returns a defs entry and a circle placed at (cx, cy).
 */
function buildFlashHalo(cx, cy, r, color, opacity, gradId) {
  return [
    el('defs', {}, [
      el('radialGradient', {
        id: gradId,
        cx: '50%', cy: '50%', r: '50%',
        gradientUnits: 'objectBoundingBox',
      }, [
        el('stop', { offset: '0%',   'stop-color': color, 'stop-opacity': opacity.toFixed(2) }),
        el('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': '0' }),
      ]),
    ]),
    el('ellipse', {
      cx, cy,
      rx: r, ry: Math.round(r * 0.35),
      fill: `url(#${gradId})`,
    }),
  ];
}

/**
 * Builds a tapered, slightly curved branch as an SVG path.
 * Returns a filled shape (two bezier curves forming the tapered branch silhouette).
 */
function branchPath(x1, y1, x2, y2, w1, w2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  // Slight curve via a single control point offset
  const cpx = (x1 + x2) / 2 + ny * len * 0.08;
  const cpy = (y1 + y2) / 2 - nx * len * 0.08;

  const ax = x1 + nx * w1;
  const ay = y1 + ny * w1;
  const bx = x1 - nx * w1;
  const by = y1 - ny * w1;
  const cx2 = x2 + nx * w2;
  const cy2 = y2 + ny * w2;
  const dx2 = x2 - nx * w2;
  const dy2 = y2 - ny * w2;

  return `M${ax.toFixed(1)},${ay.toFixed(1)} Q${cpx.toFixed(1)},${(cpy + ny * w1).toFixed(1)} ${cx2.toFixed(1)},${cy2.toFixed(1)} L${dx2.toFixed(1)},${dy2.toFixed(1)} Q${cpx.toFixed(1)},${(cpy - ny * w1 * 0.5).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)} Z`;
}

function buildTree({ seed, rootX, rootY, trunkLen, trunkWidth, depth, leafCount, colors, idPrefix }) {
  const rand = seeded(seed);
  const branches = [];
  const leavesBack = [];
  const leavesFront = [];
  const reds = [colors.graphicRed, colors.graphicDarkRed, colors.accentPrimary, colors.accentPrimaryMuted];

  function leafEl(x, y, scale, layer) {
    const col = reds[Math.floor(rand() * reds.length)];
    const op = layer === 'back'
      ? (0.25 + rand() * 0.25).toFixed(2)
      : (0.65 + rand() * 0.35).toFixed(2);
    const rot = Math.round(rand() * 360);
    return el('path', {
      d: 'M0-8C6-5 6 3 0 8C-6 3-6-5 0-8Z',
      fill: col,
      opacity: op,
      transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot}) scale(${scale.toFixed(2)})`,
    });
  }

  function grow(x, y, angle, length, width, d) {
    const x2 = x + Math.cos(angle) * length;
    const y2 = y + Math.sin(angle) * length;

    branches.push(el('path', {
      d: branchPath(x, y, x2, y2, width, Math.max(0.5, width * 0.55)),
      fill: colors.graphicDarkRed,
    }));

    if (d <= 2) {
      const count = leafCount + Math.floor(rand() * 4);
      for (let i = 0; i < count; i++) {
        const lx = x2 + (rand() - 0.5) * 70;
        const ly = y2 + (rand() - 0.5) * 50;
        const sc = 0.6 + rand() * 0.85;
        if (rand() > 0.45) {
          leavesFront.push(leafEl(lx, ly, sc, 'front'));
        } else {
          leavesBack.push(leafEl(lx, ly, sc * 0.8, 'back'));
        }
      }
    }

    if (d === 0) return;

    const spread = 0.32 + rand() * 0.28;
    const asymL = spread * (0.85 + rand() * 0.3);
    const asymR = spread * (0.85 + rand() * 0.3);

    for (const [side, sp] of [[-1, asymL], [1, asymR]]) {
      const newAngle = angle + side * sp + (rand() - 0.5) * 0.12;
      const newLen = length * (0.68 + rand() * 0.12);
      const newW = width * (0.58 + rand() * 0.08);
      grow(x2, y2, newAngle, newLen, newW, d - 1);
    }
  }

  const baseAngle = -Math.PI / 2 + (rand() - 0.5) * 0.18;
  grow(rootX, rootY, baseAngle, trunkLen, trunkWidth, depth);

  return {
    branches,
    leavesBack,
    leavesFront,
    groupId: `${idPrefix}-tree`,
  };
}

function treeGroup({ branches, leavesBack, leavesFront, groupId }, swayClass) {
  return el('g', { id: groupId }, [
    el('g', {}, branches),
    el('g', { class: `${swayClass}-back` }, leavesBack),
    el('g', { class: `${swayClass}-front` }, leavesFront),
  ]);
}

// ─── Falling leaves ───────────────────────────────────────────────────────────

function buildFallingLeaves(colors, rand, count, originX, originXSpread, originY, originYSpread, idPrefix) {
  const reds = [colors.graphicRed, colors.graphicDarkRed, colors.accentPrimary];
  return Array.from({ length: count }, (_, i) => {
    const x = Math.round(originX + (rand() - 0.5) * originXSpread);
    const y = Math.round(originY + rand() * originYSpread);
    const dur = (8 + rand() * 7).toFixed(1);
    const delay = -(rand() * parseFloat(dur)).toFixed(1);
    const dx = Math.round(-180 + rand() * 140);
    const dy = WATER_Y - y + Math.round(rand() * 40);
    const col = reds[i % 3];
    const sc = (0.65 + rand() * 0.7).toFixed(2);

    return el('g', { transform: `translate(${x},${y})` }, [
      el('g', {
        class: `${idPrefix}-leaf`,
        style: `--dx:${dx}px;--dy:${dy}px;--dur:${dur}s;animation-delay:${delay}s`,
      }, [
        el('path', {
          d: 'M0-8C6-5 6 3 0 8C-6 3-6-5 0-8Z',
          fill: col,
          transform: `scale(${sc})`,
        }),
      ]),
    ]);
  });
}

// ─── Stars ────────────────────────────────────────────────────────────────────

const STAR_DEFS = [
  // far
  { ix: 540, iy: 312, delay: 0.0, tail: 180, hw: 1.2, gw: 5.0, cycle: 9.5,  sc: 0.60, opMod: 0.65 },
  { ix: 540, iy: 312, delay: 5.2, tail: 180, hw: 1.2, gw: 5.0, cycle: 10.0, sc: 0.60, opMod: 0.65 },
  // mid
  { ix: 780, iy: 342, delay: 1.8, tail: 200, hw: 1.5, gw: 6.0, cycle: 10.5, sc: 0.85, opMod: 0.85 },
  { ix: 780, iy: 342, delay: 7.0, tail: 200, hw: 1.5, gw: 6.0, cycle: 11.0, sc: 0.85, opMod: 0.85 },
  // near
  { ix: 640, iy: 374, delay: 3.4, tail: 220, hw: 1.8, gw: 7.0, cycle: 9.5,  sc: 1.10, opMod: 1.0  },
  { ix: 640, iy: 374, delay: 8.6, tail: 220, hw: 1.8, gw: 7.0, cycle: 11.0, sc: 1.10, opMod: 1.0  },
];

// Shared defs (gradients) — emitted once, referenced by both sky and water layers.
function buildStarDefs(colors, variant) {
  const coreColor = variant === 'dark' ? colors.textPrimary     : colors.graphicDarkRed;
  const glowColor = variant === 'dark' ? colors.accentSecondary : colors.graphicGold;
  const flashColor = variant === 'dark' ? colors.textPrimary    : colors.accentPrimary;

  const waterClipId = `wc-${variant}`;
  const nodes = [];

  nodes.push(el('defs', {}, [
    el('clipPath', { id: waterClipId }, [
      el('rect', { x: 0, y: WATER_Y, width: W, height: H - WATER_Y }),
    ]),
  ]));

  STAR_DEFS.forEach(({ sc }, i) => {
    const suffix = `${i}-${variant}`;
    nodes.push(el('defs', {}, [
      el('linearGradient', { id: `gc${suffix}`, x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
        el('stop', { offset: '0%',   'stop-color': coreColor,  'stop-opacity': '0' }),
        el('stop', { offset: '55%',  'stop-color': coreColor,  'stop-opacity': '0.6' }),
        el('stop', { offset: '100%', 'stop-color': coreColor,  'stop-opacity': '1' }),
      ]),
      el('linearGradient', { id: `gg${suffix}`, x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
        el('stop', { offset: '0%',   'stop-color': glowColor, 'stop-opacity': '0' }),
        el('stop', { offset: '50%',  'stop-color': glowColor, 'stop-opacity': '0.18' }),
        el('stop', { offset: '100%', 'stop-color': glowColor, 'stop-opacity': '0.42' }),
      ]),
      el('radialGradient', { id: `gh${suffix}`, cx: '50%', cy: '50%', r: '50%' }, [
        el('stop', { offset: '0%',   'stop-color': glowColor, 'stop-opacity': '0.6' }),
        el('stop', { offset: '100%', 'stop-color': glowColor, 'stop-opacity': '0' }),
      ]),
      el('radialGradient', {
        id: `fh${suffix}`,
        cx: '50%', cy: '50%', r: '50%',
        gradientUnits: 'objectBoundingBox',
      }, [
        el('stop', { offset: '0%',   'stop-color': flashColor, 'stop-opacity': '0.55' }),
        el('stop', { offset: '100%', 'stop-color': flashColor, 'stop-opacity': '0' }),
      ]),
    ]));
  });

  return nodes;
}

// Sky layer: star bodies only (tail + head). Rendered before trees.
function buildStarBodies(colors, variant) {
  const coreColor = variant === 'dark' ? colors.textPrimary     : colors.graphicDarkRed;
  const glowColor = variant === 'dark' ? colors.accentSecondary : colors.graphicGold;

  return STAR_DEFS.map(({ ix, iy, delay, tail, hw, gw, cycle, sc, opMod }, i) => {
    const suffix  = `${i}-${variant}`;
    const travel  = Math.round(tail * sc + 380 + i * 15);
    const tailSc  = tail * sc;

    return el('g', {
      transform: `translate(${ix},${iy}) rotate(45)`,
      opacity: opMod,
    }, [
      el('g', {
        class: 'star-move',
        style: `--travel:${travel}px;animation-duration:${cycle}s;animation-delay:${delay}s`,
      }, [
        el('g', {
          class: 'star-tail',
          style: `animation-duration:${cycle}s;animation-delay:${delay}s`,
        }, [
          el('polygon', {
            points: `-${tailSc},${gw * sc} -${tailSc},-${gw * sc} 0,0`,
            fill: `url(#gg${suffix})`,
          }),
          el('polygon', {
            points: `-${tailSc},${hw * sc} -${tailSc},-${hw * sc} 0,0`,
            fill: `url(#gc${suffix})`,
          }),
          el('circle', { cx: -(tailSc * 0.12), cy: 0, r: (1.4 * sc).toFixed(2), fill: coreColor }),
          el('circle', { cx: -(tailSc * 0.22), cy: 0, r: (1.1 * sc).toFixed(2), fill: glowColor }),
          el('circle', { cx: -(tailSc * 0.36), cy: 0, r: (0.9 * sc).toFixed(2), fill: coreColor }),
        ]),
        el('ellipse', {
          class: 'star-head',
          cx: 0, cy: 0,
          rx: (10 * sc).toFixed(2), ry: (10 * sc).toFixed(2),
          fill: `url(#gh${suffix})`,
          style: `animation-duration:${cycle}s;animation-delay:${delay}s`,
        }),
        el('ellipse', {
          class: 'star-head-core',
          cx: 0, cy: 0,
          rx: (4 * sc).toFixed(2), ry: (2.5 * sc).toFixed(2),
          fill: coreColor,
          style: `animation-duration:${cycle}s;animation-delay:${delay}s`,
        }),
      ]),
    ]);
  });
}

// Water layer: flash, splash, ripple. Rendered after water overlay so
// they are never obscured by it.
function buildStarImpacts(colors, variant) {
  const flashColor = variant === 'dark' ? colors.textPrimary : colors.accentPrimary;
  const waterClipId = `wc-${variant}`;
  const nodes = [];

  STAR_DEFS.forEach(({ ix, iy, delay, tail, hw, gw, cycle, sc }, i) => {
    const suffix   = `${i}-${variant}`;
    const flashRx  = 28  * sc;
    const flashRy  = 5   * sc;
    const ripRx    = 68  * sc;
    const ripRy    = 10  * sc;
    const splashAngles = [-52, -80, -108];

    // Flash: halo + core ellipse
    nodes.push(
      el('g', { transform: `translate(${ix},${iy})` }, [
        el('g', { transform: `scale(${sc})` }, [
          el('ellipse', {
            class: 'star-flash',
            cx: 0, cy: 0,
            rx: (flashRx * 2.8).toFixed(2), ry: (flashRy * 3.5).toFixed(2),
            fill: `url(#fh${suffix})`,
            style: `animation-duration:${cycle}s;animation-delay:${delay}s`,
          }),
          el('ellipse', {
            class: 'star-flash',
            cx: 0, cy: 0,
            rx: flashRx.toFixed(2), ry: flashRy.toFixed(2),
            fill: flashColor,
            style: `animation-duration:${cycle}s;animation-delay:${delay}s`,
          }),
        ]),
      ])
    );

    // Splash
    nodes.push(
      el('g', { transform: `translate(${ix},${iy})` }, [
        el('g', { transform: `scale(${sc})` }, [
          el('g', {
            class: 'star-splash',
            style: `animation-duration:${cycle}s;animation-delay:${delay}s`,
          }, splashAngles.map((ang) => {
            const rad = (ang * Math.PI) / 180;
            const len = 12 + Math.abs(ang + 80) * 0.25;
            return el('line', {
              x1: 0, y1: 0,
              x2: (Math.cos(rad) * len).toFixed(1),
              y2: (Math.sin(rad) * len).toFixed(1),
              stroke: flashColor,
              'stroke-width': '1.4',
              'stroke-linecap': 'round',
            });
          })),
        ]),
      ])
    );

    // Ripples — clipped to water area
    nodes.push(
      el('g', { 'clip-path': `url(#${waterClipId})` }, [
        ...Array.from({ length: 3 }, (_, r) =>
          el('ellipse', {
            class: 'ripple',
            cx: ix, cy: iy,
            rx: ripRx.toFixed(2), ry: ripRy.toFixed(2),
            fill: 'none',
            stroke: colors.accentPrimary,
            'stroke-width': (1.1 * sc).toFixed(2),
            style: `animation-duration:${cycle}s;animation-delay:${(delay + r * 0.3).toFixed(1)}s`,
          })
        ),
      ])
    );
  });

  return nodes;
}

// ─── Reflection ───────────────────────────────────────────────────────────────

function buildReflection(rightId, leftId) {
  // Mirror Y about WATER_Y: scale(1,-1) then translate back
  return el('g', {
    transform: `translate(0,${WATER_Y * 2}) scale(1,-1)`,
    opacity: 0.18,
  }, [
    el('g', { class: 'reflect-right' }, [el('use', { href: `#${rightId}` })]),
    el('g', { class: 'reflect-left' },  [el('use', { href: `#${leftId}` })]),
  ]);
}

// ─── Water surface ────────────────────────────────────────────────────────────

function buildWaterSurface(colors) {
  return el('rect', {
    x: 0, y: WATER_Y,
    width: W, height: H - WATER_Y,
    fill: withAlpha(colors.background, 0.55),
  });
}

// ─── CSS ──────────────────────────────────────────────────────────────────────

function buildCSS() {
  return `
.sway-right-back{animation:sway-rb 9s ease-in-out infinite alternate;transform-origin:1080px 230px}
.sway-right-front{animation:sway-rf 6.5s ease-in-out infinite alternate;transform-origin:1080px 230px}
.sway-left-back{animation:sway-lb 11s ease-in-out infinite alternate;transform-origin:195px 260px}
.sway-left-front{animation:sway-lf 7.8s ease-in-out infinite alternate;transform-origin:195px 260px}
.reflect-right{animation:sway-rb 9s ease-in-out infinite alternate;transform-origin:1080px ${H * 2 - 230}px}
.reflect-left{animation:sway-lb 11s ease-in-out infinite alternate;transform-origin:195px ${H * 2 - 260}px}
@keyframes sway-rb{from{transform:rotate(-.5deg)}to{transform:rotate(.6deg)}}
@keyframes sway-rf{from{transform:rotate(-.8deg)}to{transform:rotate(.9deg)}}
@keyframes sway-lb{from{transform:rotate(.4deg)}to{transform:rotate(-.5deg)}}
@keyframes sway-lf{from{transform:rotate(.7deg)}to{transform:rotate(-.8deg)}}

.right-leaf,.left-leaf{opacity:0;animation:fall-leaf linear infinite}
.right-leaf{animation-duration:var(--dur)}
.left-leaf{animation-duration:var(--dur)}
@keyframes fall-leaf{
  0%  {transform:translate(0,0) rotate(0deg);opacity:0}
  8%  {opacity:.9}
  48% {transform:translate(calc(var(--dx)*.45),calc(var(--dy)*.5)) rotate(190deg);opacity:.75}
  88% {opacity:.6}
  100%{transform:translate(var(--dx),var(--dy)) rotate(400deg);opacity:0}
}

.star-move{
  opacity:0;
  animation:star-fly infinite;
}
@keyframes star-fly{
  0%{transform:translateX(calc(-1*var(--travel)));opacity:0;
     animation-timing-function:cubic-bezier(.45,0,.9,.7)}
  4%{opacity:1}
  20%{transform:translateX(0)}
  23%{opacity:1}
  24%,100%{transform:translateX(0);opacity:0}
}

.star-tail{
  transform-origin:0px 0px;
  animation:star-tail-scale infinite;
}
@keyframes star-tail-scale{
  0%       {transform:scaleX(.2)}
  20%      {transform:scaleX(1)}
  24%      {transform:scaleX(0)}
  24.1%,100%{transform:scaleX(0)}
}

.star-head,.star-head-core{
  opacity:0;
  animation:star-head-fade infinite;
}
@keyframes star-head-fade{
  0%,3.9%{opacity:0}
  4%     {opacity:1}
  20%    {opacity:1}
  24%,100%{opacity:0}
}

.star-flash{
  opacity:0;
  transform-box:fill-box;
  transform-origin:center;
  animation:flash-ellipse ease-out infinite;
}
@keyframes flash-ellipse{
  0%,20%  {opacity:0;transform:scaleX(.1)}
  21%     {opacity:.85;transform:scaleX(1)}
  27%,100%{opacity:0;transform:scaleX(1.5)}
}

.star-splash{
  opacity:0;
  transform-origin:0px 0px;
  animation:splash-lines ease-out infinite;
}
@keyframes splash-lines{
  0%,20%  {opacity:0;transform:scale(.1)}
  21%     {opacity:1;transform:scale(1)}
  27%,100%{opacity:0;transform:scale(1.05)}
}

.ripple{
  opacity:0;
  transform-box:fill-box;
  transform-origin:center;
  animation:ripple-anim ease-out infinite;
}
@keyframes ripple-anim{
  0%,20%   {transform:scale(.05);opacity:0}
  20.5%    {opacity:.7}
  40%,100% {transform:scale(1);opacity:0}
}

@media(prefers-reduced-motion:reduce){
  .sway-right-back,.sway-right-front,.sway-left-back,.sway-left-front,
  .reflect-right,.reflect-left,.right-leaf,.left-leaf,
  .star-move,.star-tail,.star-head,.star-head-core,
  .star-flash,.star-splash,.ripple{animation:none;opacity:0}
  .sway-right-back,.sway-right-front,.sway-left-back,.sway-left-front,
  .reflect-right,.reflect-left{opacity:1}
}
`.trim();
}

// ─── Variant builder ──────────────────────────────────────────────────────────

function buildVariant(variant, config, theme) {
  const colors  = theme.tokens.modes[variant];
  const { width, height } = config;
  const clipId  = `clip-animated-${variant}`;
  const isDark  = variant === 'dark';

  // Bloom opacity: dark full strength, light ~half.
  const bloomOp = isDark ? 0.13 : 0.06;

  // Static bloom circles — filter only on these non-animated elements.
  // Two overlapping circles: large soft halo + tighter brighter core.
  const glowLarge = buildGlow(1085, 185, 175, colors.graphicRed, 18, bloomOp,        `gl-lg-${variant}`);
  const glowCore  = buildGlow(1085, 185,  90, colors.graphicRed, 12, bloomOp * 1.6,  `gl-co-${variant}`);
  // Faint left-side accent glow
  const glowLeft  = buildGlow( 192, 240,  80, colors.graphicDarkRed, 14, bloomOp * 0.7, `gl-lt-${variant}`);

  // Right tree: large, close-up, tajuk boleh terpotong
  const rightTree = buildTree({
    seed: 11,
    rootX: 1085, rootY: WATER_Y,
    trunkLen: 105, trunkWidth: 20,
    depth: 5, leafCount: 9,
    colors,
    idPrefix: `r-${variant}`,
  });

  // Left tree: smaller, different shape, more muted
  const leftTree = buildTree({
    seed: 47,
    rootX: 192, rootY: WATER_Y,
    trunkLen: 68, trunkWidth: 12,
    depth: 5, leafCount: 6,
    colors,
    idPrefix: `l-${variant}`,
  });

  const rightGroup = treeGroup(rightTree, 'sway-right');
  const leftGroup  = treeGroup(leftTree,  'sway-left');

  // Left tree dimmed
  const leftGroupMuted = el('g', { opacity: 0.52 }, [leftGroup]);

  const leafRandRight = seeded(83);
  const leafRandLeft  = seeded(61);

  const rightLeaves = buildFallingLeaves(
    colors, leafRandRight, 16,
    1050, 340, 60, 90,
    'right'
  );
  const leftLeaves = buildFallingLeaves(
    colors, leafRandLeft, 9,
    195, 200, 80, 80,
    'left'
  );

  const starDefs  = buildStarDefs(colors, variant);
  const starBodies  = buildStarBodies(colors, variant);
  const starImpacts = buildStarImpacts(colors, variant);
  const reflected = buildReflection(rightTree.groupId, leftTree.groupId);
  const water     = buildWaterSurface(colors);

  return serialize(createDocument(width, height, [
    css(buildCSS()),
    el('defs', {}, [
      el('clipPath', { id: clipId }, [
        el('rect', { width, height, rx: 24 }),
      ]),
    ]),
    el('g', { 'clip-path': `url(#${clipId})` }, [
      // Background
      el('rect', { width, height, fill: colors.background }),

      // Bloom
      ...glowLarge,
      ...glowCore,
      ...glowLeft,

      // Shared star gradient defs + water clipPath
      ...starDefs,

      // Star bodies — behind trees, in the sky
      ...starBodies,

      // Left tree (muted, back)
      leftGroupMuted,

      // Right tree (dominant)
      rightGroup,

      // Water surface overlay
      water,

      // Star impacts (flash, splash, ripple) — above water overlay
      ...starImpacts,

      // Reflection
      reflected,

      // Water divider line
      el('line', {
        x1: 0, y1: WATER_Y, x2: width, y2: WATER_Y,
        stroke: colors.borderSubtle, 'stroke-width': 1,
      }),

      // Falling leaves
      ...rightLeaves,
      ...leftLeaves,
    ]),

    // Border frame
    el('rect', {
      x: 1.5, y: 1.5,
      width: width - 3, height: height - 3,
      rx: 22.5,
      fill: 'none',
      stroke: colors.borderSubtle,
      'stroke-width': 3,
    }),
  ]));
}

// ─── Export ───────────────────────────────────────────────────────────────────

export async function generateClosing({ theme, config }) {
  return {
    dark:  buildVariant('dark',  config, theme),
    light: buildVariant('light', config, theme),
  };
}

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

// ─── Tree builder ─────────────────────────────────────────────────────────────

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

// Debris: small sparks left behind the head, fading quickly.
function debrisEl(offset, r, col) {
  return el('circle', {
    class: 'debris',
    cx: -offset, cy: 0, r,
    fill: col,
  });
}

function buildStars(colors, variant) {
  // cycle: total period (flight + pause). flight phase = 0%–88% of cycle.
  // ix stays in the open sky corridor (roughly x 180–620).
  const starDefs = [
    { ix: 215, delay: 0.0,  tail: 200, hw: 2.8, gw: 7.0, cycle: 9.0  },
    { ix: 480, delay: 2.8,  tail: 180, hw: 2.2, gw: 5.5, cycle: 11.0 },
    { ix: 340, delay: 6.2,  tail: 230, hw: 3.2, gw: 8.0, cycle: 8.0  },
    { ix: 580, delay: 1.5,  tail: 190, hw: 2.5, gw: 6.2, cycle: 13.0 },
    { ix: 160, delay: 9.0,  tail: 210, hw: 2.9, gw: 7.4, cycle: 10.5 },
    { ix: 420, delay: 4.6,  tail: 260, hw: 3.5, gw: 9.0, cycle: 12.0 },
  ];

  // Flight occupies 0%–88% of the cycle; impact is at 80%.
  const FLIGHT_END  = 88;
  const IMPACT_PCT  = 80;

  // Color palette per variant.
  const coreColor  = variant === 'dark' ? colors.textPrimary      : colors.graphicDarkRed;
  const glowColor  = variant === 'dark' ? colors.accentSecondary  : colors.graphicGold;
  const flashColor = variant === 'dark' ? colors.textPrimary      : colors.accentPrimary;
  const rippleColor = colors.accentPrimary;

  const nodes = [];

  starDefs.forEach(({ ix, delay, tail, hw, gw, cycle }, i) => {
    const iy = WATER_Y;
    const suffix = `${i}-${variant}`;

    // travel: how far the head must move along local X to arrive from off-screen.
    // Group is rotated 45° at (ix, iy), so local-X=0 means head at (ix, iy).
    const travel = tail + 300 + i * 20;

    // Gradient IDs
    const gradCore = `gc${suffix}`;
    const gradGlow = `gg${suffix}`;

    nodes.push(el('defs', {}, [
      // Core gradient: transparent at pangkal (left) → coreColor at kepala (right)
      el('linearGradient', { id: gradCore, x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
        el('stop', { offset: '0%',   'stop-color': coreColor, 'stop-opacity': '0' }),
        el('stop', { offset: '60%',  'stop-color': coreColor, 'stop-opacity': '0.7' }),
        el('stop', { offset: '100%', 'stop-color': coreColor, 'stop-opacity': '1' }),
      ]),
      // Glow gradient: same direction, wider polygon, lower opacity
      el('linearGradient', { id: gradGlow, x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
        el('stop', { offset: '0%',   'stop-color': glowColor, 'stop-opacity': '0' }),
        el('stop', { offset: '55%',  'stop-color': glowColor, 'stop-opacity': '0.25' }),
        el('stop', { offset: '100%', 'stop-color': glowColor, 'stop-opacity': '0.5' }),
      ]),
    ]));

    // Star body: group rotated 45°, head at local (0,0) = canvas (ix, iy).
    // transform-origin at x=0 (the head) so scaleX elongates the tail leftward.
    nodes.push(
      el('g', { transform: `translate(${ix},${iy}) rotate(45)` }, [
        el('g', {
          class: 'star-move',
          style: `--travel:${travel}px;animation-duration:${cycle}s;animation-delay:${delay}s`,
        }, [
          // Glow layer: wide, semi-transparent
          el('polygon', {
            points: `-${tail},${gw} -${tail},-${gw} 0,0`,
            fill: `url(#${gradGlow})`,
            opacity: '0.38',
          }),
          // Core layer: thin, bright
          el('polygon', {
            points: `-${tail},${hw} -${tail},-${hw} 0,0`,
            fill: `url(#${gradCore})`,
          }),
          // Debris: 3 sparks behind the head, fade out quickly
          debrisEl(tail * 0.12, 1.4, coreColor),
          debrisEl(tail * 0.22, 1.1, glowColor),
          debrisEl(tail * 0.35, 0.9, coreColor),
        ]),
      ])
    );

    // Impact effects: all inside translate(ix, iy) so scale origin = impact point.
    // impactOffset = delay + cycle*(IMPACT_PCT/100) - cycle
    // Subtracting one cycle makes the first trigger coincide with the first flight.
    const impactOffset = (delay + cycle * (IMPACT_PCT / 100) - cycle).toFixed(2);

    // Flash: flat ellipse at water surface, animates only opacity + scaleX.
    nodes.push(
      el('g', { transform: `translate(${ix},${iy})` }, [
        el('ellipse', {
          class: 'star-flash',
          cx: 0, cy: 0, rx: 28, ry: 5,
          fill: flashColor,
          style: `animation-duration:${cycle}s;animation-delay:${impactOffset}s`,
        }),
      ])
    );

    // Splash: 3 lines from (0,0) inside translate container.
    const splashAngles = [-52, -80, -108];
    nodes.push(
      el('g', {
        transform: `translate(${ix},${iy})`,
        class: 'star-splash',
        style: `animation-duration:${cycle}s;animation-delay:${impactOffset}s`,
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
      }))
    );

    // Ripples: 3 ellipses staggered from impactOffset
    for (let r = 0; r < 3; r++) {
      const rDelay = (parseFloat(impactOffset) + r * 0.42).toFixed(2);
      nodes.push(
        el('ellipse', {
          class: 'ripple',
          cx: ix, cy: iy,
          rx: 68, ry: 10,
          fill: 'none',
          stroke: rippleColor,
          'stroke-width': 1.1,
          style: `animation-duration:${cycle}s;animation-delay:${rDelay}s`,
        })
      );
    }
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
  transform-origin:0px 0px;
  animation:star-fly cubic-bezier(.4,0,.8,1) infinite;
}
@keyframes star-fly{
  0%  {transform:translateX(calc(-1 * var(--travel))) scaleX(.12);opacity:0}
  4%  {opacity:1}
  60% {transform:translateX(calc(var(--travel)*-.18)) scaleX(.92);opacity:1}
  80% {transform:translateX(0) scaleX(1);opacity:1}
  88% {transform:translateX(0) scaleX(.28);opacity:0}
  100%{transform:translateX(0) scaleX(.28);opacity:0}
}

.debris{opacity:0;transform-origin:0px 0px;animation:debris-fade ease-out infinite}
@keyframes debris-fade{
  0%  {opacity:0}
  4%  {opacity:.75}
  22%,100%{opacity:0}
}

.star-flash{opacity:0;transform-box:fill-box;transform-origin:center;animation:flash-ellipse ease-out infinite}
@keyframes flash-ellipse{
  0%      {opacity:0;transform:scaleX(.15)}
  3%      {opacity:.85;transform:scaleX(1)}
  10%,100%{opacity:0;transform:scaleX(1.5)}
}

.star-splash{opacity:0;transform-box:fill-box;transform-origin:center;animation:splash-lines ease-out infinite}
@keyframes splash-lines{
  0%      {opacity:0;transform:scale(.2)}
  3%      {opacity:1;transform:scale(1)}
  11%,100%{opacity:0;transform:scale(1.05)}
}

.ripple{opacity:0;transform-box:fill-box;transform-origin:center;animation:ripple-anim ease-out infinite}
@keyframes ripple-anim{
  0%  {transform:scale(.05);opacity:0}
  2%  {opacity:.7}
  22%,100%{transform:scale(1);opacity:0}
}

@media(prefers-reduced-motion:reduce){
  .sway-right-back,.sway-right-front,.sway-left-back,.sway-left-front,
  .reflect-right,.reflect-left,.right-leaf,.left-leaf,
  .star-move,.debris,.star-flash,.star-splash,.ripple{animation:none;opacity:0}
  .sway-right-back,.sway-right-front,.sway-left-back,.sway-left-front,
  .reflect-right,.reflect-left{opacity:1}
}
`.trim();
}

// ─── Variant builder ──────────────────────────────────────────────────────────

function buildVariant(variant, config, theme) {
  const colors = theme.tokens.modes[variant];
  const { width, height } = config;
  const clipId = `clip-animated-${variant}`;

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

  const stars     = buildStars(colors, variant);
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

      // Subtle glow behind right tree
      el('circle', {
        cx: 1085, cy: 185, r: 160,
        fill: colors.graphicRed, opacity: 0.07,
      }),

      // Stars (behind trees so they appear in the sky gap)
      ...stars,

      // Left tree (muted, back)
      leftGroupMuted,

      // Right tree (dominant)
      rightGroup,

      // Water surface (darkens lower half)
      water,

      // Reflection (below water line, clipped by canvas)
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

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

/**
 * Each star travels at 45° (rotate 45 on its group).
 * Shape: tapered tail (wide at back, 0 at tip) with a radialGradient ekor,
 * plus a small glowing head circle.
 * Impact: flash rect + splash lines + ripples timed to arrive at water.
 */
function buildStars(colors, variant) {
  // [impactX, impactY, delay, tailLen, headR, duration]
  const starDefs = [
    { ix: 210, iy: WATER_Y, delay: 0.3,  tail: 115, head: 3.2, dur: 3.2 },
    { ix: 480, iy: WATER_Y, delay: 3.1,  tail: 90,  head: 2.6, dur: 2.8 },
    { ix: 340, iy: WATER_Y, delay: 6.5,  tail: 130, head: 3.8, dur: 3.6 },
  ];

  const nodes = [];
  const suffix = variant;

  starDefs.forEach(({ ix, iy, delay, tail, head, dur }, i) => {
    const gradId = `sg${i}-${suffix}`;
    const glowId = `glow${i}-${suffix}`;
    const splashId = `splash${i}-${suffix}`;
    const flashId  = `flash${i}-${suffix}`;

    // travel distance along 45° so star starts top-left and ends at impact
    // At 45° rotation on the group, local X axis maps to (1,1)/√2 in canvas.
    // We translate the group so that at translateX(0) the head sits at impact.
    const travel = Math.round(tail + 260 + i * 30);

    // Gradient: transparent at x=-tail → bright at x=0 (head)
    nodes.push(el('defs', {}, [
      el('linearGradient', { id: gradId, x1: '0%', y1: '0%', x2: '100%', y2: '0%' }, [
        el('stop', { offset: '0%',   'stop-color': colors.textPrimary, 'stop-opacity': '0' }),
        el('stop', { offset: '70%',  'stop-color': colors.accentSecondary, 'stop-opacity': '0.6' }),
        el('stop', { offset: '100%', 'stop-color': colors.textPrimary, 'stop-opacity': '1' }),
      ]),
      el('filter', { id: glowId, x: '-100%', y: '-100%', width: '300%', height: '300%' }, [
        el('feGaussianBlur', { stdDeviation: '2.5', result: 'blur' }),
        el('feMerge', {}, [
          el('feMergeNode', { in: 'blur' }),
          el('feMergeNode', { in: 'SourceGraphic' }),
        ]),
      ]),
    ]));

    // Star group: rotated 45°, positioned so head arrives at (ix, iy)
    nodes.push(
      el('g', { transform: `translate(${ix},${iy}) rotate(45)` }, [
        el('g', {
          class: `star-move`,
          style: `--travel:${travel}px;animation-duration:${dur}s;animation-delay:${delay}s`,
        }, [
          // Tail: tapered polygon from (-tail,−halfW) to (0,0)
          el('polygon', {
            points: `-${tail},-${(head * 0.4).toFixed(1)} -${tail},${(head * 0.4).toFixed(1)} 0,0`,
            fill: `url(#${gradId})`,
          }),
          // Glowing head
          el('circle', {
            r: head,
            fill: colors.textPrimary,
            filter: `url(#${glowId})`,
          }),
        ]),
      ])
    );

    // Impact effects fire when the star head arrives at water (82% of dur).
    // CSS keyframes for flash/splash/ripple use 0% as the impact moment,
    // so we offset their delay to: starDelay + dur * 0.82.
    // To keep the cycle in sync with the star, we subtract one full dur
    // so the first trigger lands exactly when the star does, then repeats.
    const impactOffset = (delay + dur * 0.82 - dur).toFixed(2);

    // Flash at impact point
    nodes.push(
      el('rect', {
        id: flashId,
        class: 'star-flash',
        x: ix - 18, y: iy - 18, width: 36, height: 36,
        rx: 18,
        fill: colors.textPrimary,
        style: `animation-duration:${dur}s;animation-delay:${impactOffset}s`,
      })
    );

    // Splash lines (3 lines radiating from impact)
    const splashAngles = [-55, -80, -105];
    nodes.push(
      el('g', {
        id: splashId,
        class: 'star-splash',
        style: `animation-duration:${dur}s;animation-delay:${impactOffset}s`,
      }, splashAngles.map((ang) => {
        const rad = (ang * Math.PI) / 180;
        const len = 14 + Math.abs(ang + 80) * 0.3;
        return el('line', {
          x1: ix, y1: iy,
          x2: (ix + Math.cos(rad) * len).toFixed(1),
          y2: (iy + Math.sin(rad) * len).toFixed(1),
          stroke: colors.textPrimary,
          'stroke-width': '1.5',
          'stroke-linecap': 'round',
        });
      }))
    );

    // Ripples: 3 ellipses staggered after impact
    for (let r = 0; r < 3; r++) {
      const rDelay = (parseFloat(impactOffset) + r * 0.38).toFixed(2);
      nodes.push(
        el('ellipse', {
          class: 'ripple',
          cx: ix, cy: iy,
          rx: 72, ry: 11,
          fill: 'none',
          stroke: colors.accentPrimary,
          'stroke-width': 1.2,
          style: `animation-duration:${dur}s;animation-delay:${rDelay}s`,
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
.reflect-right{animation:sway-rb 9s ease-in-out infinite alternate;transform-origin:1080px ${(H * 2 - 230)}px}
.reflect-left{animation:sway-lb 11s ease-in-out infinite alternate;transform-origin:195px ${(H * 2 - 260)}px}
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

.star-move{opacity:0;animation:star-fly ease-in infinite}
@keyframes star-fly{
  0%  {transform:translateX(calc(-1 * var(--travel)));opacity:0}
  5%  {opacity:1}
  82% {transform:translateX(0);opacity:1}
  83% {transform:translateX(0);opacity:0}
  100%{transform:translateX(0);opacity:0}
}

.star-flash{opacity:0;animation:star-flash-anim ease-out infinite}
@keyframes star-flash-anim{
  0%      {opacity:0;transform:scale(.1)}
  4%      {opacity:.9;transform:scale(1)}
  12%,100%{opacity:0;transform:scale(1.4)}
}

.star-splash{opacity:0;animation:star-splash-anim ease-out infinite}
@keyframes star-splash-anim{
  0%      {opacity:0;transform:scale(.2)}
  3%      {opacity:1;transform:scale(1)}
  12%,100%{opacity:0;transform:scale(1.1)}
}

.ripple{opacity:0;transform-box:fill-box;transform-origin:center;animation:ripple-anim ease-out infinite}
@keyframes ripple-anim{
  0%  {transform:scale(.05);opacity:0}
  2%  {opacity:.75}
  22%,100%{transform:scale(1);opacity:0}
}

@media(prefers-reduced-motion:reduce){
  .sway-right-back,.sway-right-front,.sway-left-back,.sway-left-front,
  .reflect-right,.reflect-left,.right-leaf,.left-leaf,
  .star-move,.star-flash,.star-splash,.ripple{animation:none;opacity:0}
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

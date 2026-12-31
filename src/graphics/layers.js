import { readFile, fileExists } from '../utils/fs.js';
import { encodeImage } from '../utils/fs.js';
import { resolveTokenValue } from '../design/tokens.js';

const SUPPORTED_TYPES = new Set(['circle', 'rect', 'text', 'image', 'icon']);
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };

function resolveFill(value, modeTokens) {
  if (!value) return 'none';
  return resolveTokenValue(value, modeTokens);
}

function flipTransform(x, y, width) {
  return `translate(${x + width}, ${y}) scale(-1, 1)`;
}

function buildLayerFilter(filterId, effects) {
  const { saturate, brightness, tint } = effects;
  const primitives = [];
  let lastResult = 'SourceGraphic';

  if (saturate !== undefined || brightness !== undefined) {
    const sat = saturate ?? 1;
    const bri = brightness ?? 1;
    primitives.push({
      tag: 'feColorMatrix',
      attrs: { in: lastResult, type: 'saturate', values: sat, result: 'saturated' },
    });
    lastResult = 'saturated';

    if (bri !== 1) {
      primitives.push({
        tag: 'feComponentTransfer',
        attrs: { in: lastResult, result: 'brightened' },
        children: [
          { tag: 'feFuncR', attrs: { type: 'linear', slope: bri } },
          { tag: 'feFuncG', attrs: { type: 'linear', slope: bri } },
          { tag: 'feFuncB', attrs: { type: 'linear', slope: bri } },
        ],
      });
      lastResult = 'brightened';
    }
  }

  if (tint) {
    const r = parseInt(tint.slice(1, 3), 16) / 255;
    const g = parseInt(tint.slice(3, 5), 16) / 255;
    const b = parseInt(tint.slice(5, 7), 16) / 255;
    primitives.push({
      tag: 'feColorMatrix',
      attrs: {
        in: lastResult,
        type: 'matrix',
        values: `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`,
        result: 'tinted',
      },
    });
  }

  if (primitives.length === 0) return null;

  return {
    tag: 'filter',
    attrs: { id: filterId, filterUnits: 'userSpaceOnUse', x: '-20%', y: '-20%', width: '140%', height: '140%' },
    children: primitives,
  };
}

function buildShadowFilter(filterId, shadow, flipX, modeTokens) {
  const { dx = 0, dy = 0, color = '#000000' } = shadow;

  let resolvedColor = color;
  if (modeTokens && color && !color.startsWith('#')) {
    resolvedColor = resolveTokenValue(color, modeTokens);
  }

  const rawAlpha = resolvedColor.length === 9 ? resolvedColor.slice(7, 9) : 'ff';
  const shadowOpacity = (parseInt(rawAlpha, 16) / 255).toFixed(3);
  const shadowColor = resolvedColor.slice(0, 7);

  return {
    tag: 'filter',
    attrs: {
      id: filterId,
      filterUnits: 'objectBoundingBox',
      x: '-5%',
      y: '-5%',
      width: '110%',
      height: '110%',
    },
    children: [
      { tag: 'feFlood', attrs: { 'flood-color': shadowColor, 'flood-opacity': shadowOpacity, result: 'flood' } },
      { tag: 'feComposite', attrs: { in: 'flood', in2: 'SourceAlpha', operator: 'in', result: 'shadow' } },
    ],
  };
}

async function loadIconPaths(name) {
  const filePath = `assets/decorations/icons/${name}.svg`;
  if (!(await fileExists(filePath))) {
    throw new Error(`Icon not found: ${filePath}`);
  }
  const raw = await readFile(filePath);
  const matches = [...raw.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*\/?>/g)];
  if (matches.length === 0) throw new Error(`No path data found in icon: ${filePath}`);
  return matches.map((m) => m[1]);
}

function validateLayer(layer, index) {
  const { type, only, flipX } = layer;

  if (!type) throw new Error(`Layer ${index}: missing required "type".`);
  if (!SUPPORTED_TYPES.has(type)) throw new Error(`Layer ${index}: unknown type "${type}". Supported: ${[...SUPPORTED_TYPES].join(', ')}.`);
  if (only !== undefined && only !== 'dark' && only !== 'light') {
    throw new Error(`Layer ${index}: "only" must be "dark" or "light", got "${only}".`);
  }
  if (flipX !== undefined && typeof flipX !== 'boolean') {
    throw new Error(`Layer ${index}: "flipX" must be a boolean, got ${JSON.stringify(flipX)}.`);
  }
  if (flipX && type !== 'image' && type !== 'icon') {
    throw new Error(`Layer ${index}: "flipX" is only supported on "image" and "icon" types.`);
  }
}

function buildFloat(float, index) {
  const options = float === true ? {} : float;
  const { distance = 30, duration = 4 + (index % 4), delay = (index * 1.7) % duration } = options;

  return {
    tag: 'animateTransform',
    attrs: {
      attributeName: 'transform',
      type: 'translate',
      values: `0 0; 0 ${-distance}; 0 0`,
      keyTimes: '0;0.5;1',
      calcMode: 'spline',
      keySplines: '0.45 0 0.55 1;0.45 0 0.55 1',
      dur: `${duration}s`,
      begin: `-${delay.toFixed(2)}s`,
      repeatCount: 'indefinite',
    },
  };
}

async function buildLayer(layer, index, variant, modeTokens) {
  validateLayer(layer, index);

  const { type, only, effects = {}, flipX = false } = layer;

  if (only && only !== variant) return null;

  const filterId = `lyr-${variant}-${index}-fx`;
  const filterDef = Object.keys(effects).length > 0 ? buildLayerFilter(filterId, effects) : null;
  const filterAttr = filterDef ? { filter: `url(#${filterId})` } : {};

  let element;

  if (type === 'circle') {
    element = {
      tag: 'circle',
      attrs: { cx: layer.cx ?? 0, cy: layer.cy ?? 0, r: layer.r ?? 0, fill: resolveFill(layer.fill, modeTokens), ...filterAttr },
    };
  } else if (type === 'rect') {
    const attrs = { x: layer.x ?? 0, y: layer.y ?? 0, width: layer.width ?? 0, height: layer.height ?? 0, fill: resolveFill(layer.fill, modeTokens), ...filterAttr };
    if (layer.rx !== undefined) attrs.rx = layer.rx;
    element = { tag: 'rect', attrs };
  } else if (type === 'text') {
    element = {
      tag: 'text',
      attrs: {
        x: layer.x ?? 0,
        y: layer.y ?? 0,
        'font-size': layer.fontSize ?? 14,
        'font-family': layer.fontFamily ?? 'sans-serif',
        'font-weight': layer.fontWeight,
        'letter-spacing': layer.letterSpacing,
        'text-anchor': layer.textAnchor,
        fill: resolveFill(layer.fill, modeTokens),
        ...filterAttr,
      },
      children: [{ text: String(layer.content ?? '') }],
    };
  } else if (type === 'image') {
    const src = layer.src;
    if (!src) throw new Error(`Layer ${index}: image type requires "src".`);
    if (!(await fileExists(src))) throw new Error(`Layer image not found: ${src}`);

    const ext = src.split('.').pop().toLowerCase();
    if (!MIME[ext]) throw new Error(`Layer ${index}: unsupported image format ".${ext}".`);

    const dataUri = await encodeImage(src);
    const ix = layer.x ?? 0;
    const iy = layer.y ?? 0;
    const iw = layer.width;
    const ih = layer.height;
    const par = layer.preserveAspectRatio ?? 'xMidYMid meet';

    const { shadow, ...otherEffects } = effects;
    const hasOtherEffects = Object.keys(otherEffects).length > 0;
    const otherFilterDef = hasOtherEffects ? buildLayerFilter(filterId, otherEffects) : null;

    const baseTransform = flipX ? flipTransform(ix, iy, iw) : undefined;

    const imageAttrs = flipX
      ? { x: 0, y: 0, width: iw, height: ih, href: dataUri, preserveAspectRatio: par, transform: baseTransform }
      : { x: ix, y: iy, width: iw, height: ih, href: dataUri, preserveAspectRatio: par };
    if (hasOtherEffects && otherFilterDef) imageAttrs.filter = `url(#${filterId})`;

    if (shadow) {
      const shadowFilterId = `${filterId}-shd`;
      const { dx = 0, dy = 0 } = shadow;

      const shadowImageAttrs = flipX
        ? { x: 0, y: 0, width: iw, height: ih, href: dataUri, preserveAspectRatio: par, transform: flipTransform(ix - dx, iy + dy, iw), filter: `url(#${shadowFilterId})` }
        : { x: ix + dx, y: iy + dy, width: iw, height: ih, href: dataUri, preserveAspectRatio: par, filter: `url(#${shadowFilterId})` };
      element = {
        tag: 'g',
        attrs: {},
        children: [
          { tag: 'image', attrs: shadowImageAttrs },
          { tag: 'image', attrs: imageAttrs },
        ],
      };

      return {
        element,
        filterDef: buildShadowFilter(shadowFilterId, shadow, flipX, modeTokens),
        extraFilterDefs: otherFilterDef ? [otherFilterDef] : [],
      };
    }

    element = { tag: 'image', attrs: imageAttrs };
  } else if (type === 'icon') {
    const name = layer.name;
    if (!name) throw new Error(`Layer ${index}: icon type requires "name".`);
    const paths = await loadIconPaths(name);
    const size = layer.size ?? 24;
    const ix = layer.x ?? 0;
    const iy = layer.y ?? 0;
    const scale = size / 24;

    const baseTransform = flipX
      ? `translate(${ix + size}, ${iy}) scale(-${scale}, ${scale})`
      : `translate(${ix}, ${iy}) scale(${scale})`;

    const pad = layer.padding ?? Math.round(size * 0.33);
    const backdrop = layer.tile
      ? [{
          tag: 'rect',
          attrs: { x: ix - pad, y: iy - pad, width: size + pad * 2, height: size + pad * 2, rx: pad, fill: resolveFill(layer.tile, modeTokens) },
        }]
      : [];

    element = {
      tag: 'g',
      attrs: { opacity: layer.opacity, ...filterAttr },
      children: [
        ...backdrop,
        ...(layer.float ? [buildFloat(layer.float, index)] : []),
        {
          tag: 'g',
          attrs: { transform: baseTransform },
          children: paths.map((d) => ({ tag: 'path', attrs: { d, fill: resolveFill(layer.fill, modeTokens) } })),
        },
      ],
    };
  }

  return { element, filterDef };
}

export async function drawLayers(layersDef, variant, theme) {
  if (!layersDef || layersDef.length === 0) return { elements: [], filterDefs: [] };

  const modeTokens = theme.tokens.modes[variant];
  if (!modeTokens) throw new Error(`No token mode found for variant: "${variant}"`);

  const results = await Promise.all(
    layersDef.map((layer, i) => buildLayer(layer, i, variant, modeTokens))
  );

  const elements = [];
  const filterDefs = [];

  for (const result of results) {
    if (!result) continue;
    if (result.filterDef) filterDefs.push(result.filterDef);
    if (result.extraFilterDefs) filterDefs.push(...result.extraFilterDefs);
    elements.push(result.element);
  }

  return { elements, filterDefs };
}
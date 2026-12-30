import { readFile, fileExists } from '../utils/fs.js';
import { encodeImage } from '../utils/fs.js';
import { resolveTokenValue } from '../design/tokens.js';

const SUPPORTED_TYPES = new Set(['circle', 'rect', 'text', 'image', 'icon']);
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };

function resolveFill(value, modeTokens) {
  if (!value) return 'none';
  return resolveTokenValue(value, modeTokens);
}

function buildLayerFilter(filterId, effects) {
  const { saturate, brightness, tint, shadow } = effects;

  // Build a feComponentTransfer chain for saturate/brightness,
  // feFlood+feComposite for tint, feDropShadow for shadow.
  const primitives = [];
  let lastResult = 'SourceGraphic';

  if (shadow) {
    const { dx = 0, dy = 0, blur = 0, color = '#000000' } = shadow;
    // Parse color to rgb components for feDropShadow flood-color
    primitives.push({
      tag: 'feDropShadow',
      attrs: {
        dx,
        dy,
        stdDeviation: blur,
        'flood-color': color,
        result: 'shadowed',
      },
    });
    lastResult = 'shadowed';
  }

  if (saturate !== undefined || brightness !== undefined) {
    const sat = saturate ?? 1;
    const bri = brightness ?? 1;
    primitives.push({
      tag: 'feColorMatrix',
      attrs: {
        in: lastResult,
        type: 'saturate',
        values: sat,
        result: 'saturated',
      },
    });
    lastResult = 'saturated';

    if (bri !== 1) {
      const v = bri;
      primitives.push({
        tag: 'feComponentTransfer',
        attrs: { in: lastResult, result: 'brightened' },
        children: [
          { tag: 'feFuncR', attrs: { type: 'linear', slope: v } },
          { tag: 'feFuncG', attrs: { type: 'linear', slope: v } },
          { tag: 'feFuncB', attrs: { type: 'linear', slope: v } },
        ],
      });
      lastResult = 'brightened';
    }
  }

  if (tint) {
    // Parse hex to r,g,b floats in [0,1]
    const r = parseInt(tint.slice(1, 3), 16) / 255;
    const g = parseInt(tint.slice(3, 5), 16) / 255;
    const b = parseInt(tint.slice(5, 7), 16) / 255;
    // Multiply each channel by the tint color (simple multiply blend)
    primitives.push({
      tag: 'feColorMatrix',
      attrs: {
        in: lastResult,
        type: 'matrix',
        values: `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`,
        result: 'tinted',
      },
    });
    lastResult = 'tinted';
  }

  if (primitives.length === 0) return null;

  return {
    tag: 'filter',
    attrs: {
      id: filterId,
      filterUnits: 'userSpaceOnUse',
      x: '-20%',
      y: '-20%',
      width: '140%',
      height: '140%',
    },
    children: primitives,
  };
}

async function loadIconPaths(name) {
  const filePath = `assets/decorations/icons/${name}.svg`;
  if (!(await fileExists(filePath))) {
    throw new Error(`Icon not found: ${filePath}`);
  }
  const raw = await readFile(filePath);
  // Extract all <path d="..."/> elements from the icon SVG
  const matches = [...raw.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*\/?>/g)];
  if (matches.length === 0) throw new Error(`No path data found in icon: ${filePath}`);
  return matches.map((m) => m[1]);
}

async function buildLayer(layer, index, variant, modeTokens) {
  const { type, only, effects = {} } = layer;

  if (only && only !== variant) return null;
  if (!SUPPORTED_TYPES.has(type)) throw new Error(`Unknown layer type: "${type}"`);

  const filterId = `lyr-${variant}-${index}-fx`;
  const filterDef = Object.keys(effects).length > 0 ? buildLayerFilter(filterId, effects) : null;
  const filterAttr = filterDef ? { filter: `url(#${filterId})` } : {};

  let element;

  if (type === 'circle') {
    const fill = resolveFill(layer.fill, modeTokens);
    element = {
      tag: 'circle',
      attrs: {
        cx: layer.cx ?? 0,
        cy: layer.cy ?? 0,
        r: layer.r ?? 0,
        fill,
        ...filterAttr,
      },
    };
  } else if (type === 'rect') {
    const fill = resolveFill(layer.fill, modeTokens);
    element = {
      tag: 'rect',
      attrs: {
        x: layer.x ?? 0,
        y: layer.y ?? 0,
        width: layer.width ?? 0,
        height: layer.height ?? 0,
        rx: layer.rx ?? undefined,
        fill,
        ...filterAttr,
      },
    };
  } else if (type === 'text') {
    const fill = resolveFill(layer.fill, modeTokens);
    element = {
      tag: 'text',
      attrs: {
        x: layer.x ?? 0,
        y: layer.y ?? 0,
        'font-size': layer.fontSize ?? 14,
        'font-family': layer.fontFamily ?? 'sans-serif',
        fill,
        ...filterAttr,
      },
      children: [{ text: String(layer.content ?? '') }],
    };
  } else if (type === 'image') {
    const src = layer.src;
    if (!src) throw new Error(`Layer ${index}: image type requires "src".`);
    if (!(await fileExists(src))) throw new Error(`Layer image not found: ${src}`);

    const ext = src.split('.').pop().toLowerCase();
    const mime = MIME[ext];
    if (!mime) throw new Error(`Layer ${index}: unsupported image format ".${ext}".`);

    const dataUri = await encodeImage(src);
    const ix = layer.x ?? 0;
    const iy = layer.y ?? 0;
    const iw = layer.width;
    const ih = layer.height;
    const par = layer.preserveAspectRatio ?? 'xMidYMid meet';

    const { shadow, ...otherEffects } = effects;
    const hasOtherEffects = Object.keys(otherEffects).length > 0;

    // Rebuild filterDef without shadow (shadow is handled via layer duplication below)
    if (shadow) {
      const rebuiltFilter = hasOtherEffects ? buildLayerFilter(filterId, otherEffects) : null;
      // Mutate the filterDef reference by replacing it; we return a composite group instead
      const { dx = 0, dy = 0, color = '#000000' } = shadow;

      // Shadow filter: takes the image, strips color to black, applies configured opacity
      const shadowFilterId = `${filterId}-shd`;
      const rawAlpha = color.length === 9 ? color.slice(7, 9) : 'ff';
      const shadowOpacity = (parseInt(rawAlpha, 16) / 255).toFixed(3);
      const shadowColor = color.slice(0, 7);

      const shadowFilter = {
        tag: 'filter',
        attrs: {
          id: shadowFilterId,
          filterUnits: 'userSpaceOnUse',
          x: ix + Math.min(0, dx) - 1,
          y: iy + Math.min(0, dy) - 1,
          width: iw + Math.abs(dx) + 2,
          height: ih + Math.abs(dy) + 2,
        },
        children: [
          // Flood with shadow color, masked by the image alpha
          { tag: 'feFlood', attrs: { 'flood-color': shadowColor, 'flood-opacity': shadowOpacity, result: 'flood' } },
          { tag: 'feComposite', attrs: { in: 'flood', in2: 'SourceAlpha', operator: 'in', result: 'shadow' } },
        ],
      };

      const imageAttrs = { x: ix, y: iy, width: iw, height: ih, href: dataUri, preserveAspectRatio: par };
      if (hasOtherEffects && rebuiltFilter) {
        imageAttrs.filter = `url(#${filterId})`;
      }

      element = {
        tag: 'g',
        attrs: {},
        children: [
          // Shadow copy: same image shifted by dx/dy, rendered through shadow filter
          { tag: 'image', attrs: { x: ix + dx, y: iy + dy, width: iw, height: ih, href: dataUri, preserveAspectRatio: par, filter: `url(#${shadowFilterId})` } },
          // Original image on top
          { tag: 'image', attrs: imageAttrs },
        ],
      };

      return {
        element,
        filterDef: shadowFilter,
        extraFilterDefs: hasOtherEffects && rebuiltFilter ? [rebuiltFilter] : [],
      };
    }

    element = {
      tag: 'image',
      attrs: {
        x: ix,
        y: iy,
        width: iw,
        height: ih,
        href: dataUri,
        preserveAspectRatio: par,
        ...filterAttr,
      },
    };
  } else if (type === 'icon') {
    const name = layer.name;
    if (!name) throw new Error(`Layer ${index}: icon type requires "name".`);
    const fill = resolveFill(layer.fill, modeTokens);
    const paths = await loadIconPaths(name);
    const size = layer.size ?? 24;
    const ix = layer.x ?? 0;
    const iy = layer.y ?? 0;
    const scale = size / 24;

    const pathElements = paths.map((d) => ({
      tag: 'path',
      attrs: { d, fill },
    }));

    element = {
      tag: 'g',
      attrs: {
        transform: `translate(${ix}, ${iy}) scale(${scale})`,
        ...filterAttr,
      },
      children: pathElements,
    };
  }

  return { element, filterDef };
}

/**
 * Draws decoration layers for one variant.
 *
 * @param {Array} layersDef - The "layers" array from generator config.
 * @param {string} variant - "dark" or "light".
 * @param {object} theme - Resolved theme (from resolveTheme).
 * @returns {Promise<{ elements: Array, filterDefs: Array }>}
 */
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

export function rect({ x = 0, y = 0, width, height, fill, stroke, strokeWidth, rx, opacity } = {}) {
  const attrs = { x, y, width, height };
  if (fill !== undefined) attrs.fill = fill;
  if (stroke !== undefined) attrs.stroke = stroke;
  if (strokeWidth !== undefined) attrs['stroke-width'] = strokeWidth;
  if (rx !== undefined) attrs.rx = rx;
  if (opacity !== undefined) attrs.opacity = opacity;
  return { tag: 'rect', attrs };
}

export function text({
  x = 0,
  y = 0,
  content = '',
  fontFamily,
  fontSize,
  fontWeight,
  fill,
  textAnchor,
  dominantBaseline,
  opacity,
  letterSpacing,
} = {}) {
  const attrs = { x, y };
  if (fontFamily !== undefined) attrs['font-family'] = fontFamily;
  if (fontSize !== undefined) attrs['font-size'] = fontSize;
  if (fontWeight !== undefined) attrs['font-weight'] = fontWeight;
  if (fill !== undefined) attrs.fill = fill;
  if (textAnchor !== undefined) attrs['text-anchor'] = textAnchor;
  if (dominantBaseline !== undefined) attrs['dominant-baseline'] = dominantBaseline;
  if (opacity !== undefined) attrs.opacity = opacity;
  if (letterSpacing !== undefined) attrs['letter-spacing'] = letterSpacing;
  return { tag: 'text', attrs, children: [{ text: String(content) }] };
}

export function line({ x1 = 0, y1 = 0, x2 = 0, y2 = 0, stroke, strokeWidth, opacity } = {}) {
  const attrs = { x1, y1, x2, y2 };
  if (stroke !== undefined) attrs.stroke = stroke;
  if (strokeWidth !== undefined) attrs['stroke-width'] = strokeWidth;
  if (opacity !== undefined) attrs.opacity = opacity;
  return { tag: 'line', attrs };
}

export function image({ x = 0, y = 0, width, height, href, preserveAspectRatio, clipPath } = {}) {
  const attrs = { x, y, width, height, href };
  if (preserveAspectRatio !== undefined) attrs.preserveAspectRatio = preserveAspectRatio;
  if (clipPath !== undefined) attrs['clip-path'] = clipPath;
  return { tag: 'image', attrs };
}

export function group({ id, transform, opacity, clipPath } = {}, children = []) {
  const attrs = {};
  if (id !== undefined) attrs.id = id;
  if (transform !== undefined) attrs.transform = transform;
  if (opacity !== undefined) attrs.opacity = opacity;
  if (clipPath !== undefined) attrs['clip-path'] = clipPath;
  return { tag: 'g', attrs, children };
}

export function clipPath({ id } = {}, children = []) {
  return { tag: 'clipPath', attrs: { id }, children };
}

export function defs(children = []) {
  return { tag: 'defs', attrs: {}, children };
}

export function style(css = '') {
  return { tag: 'style', attrs: {}, children: [{ text: css }] };
}

export function polyline({ points = '', stroke, strokeWidth, fill = 'none', opacity } = {}) {
  const attrs = { points, fill };
  if (stroke !== undefined) attrs.stroke = stroke;
  if (strokeWidth !== undefined) attrs['stroke-width'] = strokeWidth;
  if (opacity !== undefined) attrs.opacity = opacity;
  return { tag: 'polyline', attrs };
}

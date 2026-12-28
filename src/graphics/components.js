import { line, group } from './primitives.js';

export function decorativeLine({
  x = 0,
  y = 0,
  width = 100,
  stroke,
  strokeWidth = 1,
  opacity = 1,
} = {}) {
  return line({ x1: x, y1: y, x2: x + width, y2: y, stroke, strokeWidth, opacity });
}

export function statBlock({ label = '', value = '', x = 0, y = 0, theme } = {}) {
  // Implemented in Phase 05 when the statistics generator is built.
  void label; void value; void x; void y; void theme;
  return group({}, []);
}

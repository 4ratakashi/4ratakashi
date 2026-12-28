import { group } from './primitives.js';

export function row(children = [], { x = 0, y = 0, gap = 0, id } = {}) {
  let cursor = x;
  const positioned = children.map((child) => {
    const width = child.attrs?.width ?? 0;
    const placed = group({ transform: `translate(${cursor}, ${y})` }, [child]);
    cursor += width + gap;
    return placed;
  });
  return group({ id }, positioned);
}

export function column(children = [], { x = 0, y = 0, gap = 0, id } = {}) {
  let cursor = y;
  const positioned = children.map((child) => {
    const height = child.attrs?.height ?? 0;
    const placed = group({ transform: `translate(${x}, ${cursor})` }, [child]);
    cursor += height + gap;
    return placed;
  });
  return group({ id }, positioned);
}

export function stack(children = [], { x = 0, y = 0, id } = {}) {
  const positioned = children.map((child) =>
    group({ transform: `translate(${x}, ${y})` }, [child])
  );
  return group({ id }, positioned);
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const XLINK_NAMESPACE = 'http://www.w3.org/1999/xlink';

// Tags whose content must be preserved as-is (not escaped)
const RAW_CONTENT_TAGS = new Set(['style']);

// Tags that must always use an explicit closing tag, never self-close
const NEVER_SELF_CLOSE = new Set(['svg']);

export function createDocument(width, height, children = []) {
  return {
    tag: 'svg',
    attrs: {
      xmlns: SVG_NAMESPACE,
      'xmlns:xlink': XLINK_NAMESPACE,
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
    },
    children,
  };
}

export function serialize(document) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serializeNode(document)}`;
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeText(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function attrsToString(attrs) {
  return Object.entries(attrs)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}="${escapeAttr(v)}"`)
    .join(' ');
}

function serializeNode(node) {
  if (node.text !== undefined) {
    return node.raw ? node.text : escapeText(node.text);
  }

  const { tag, attrs = {}, children = [] } = node;
  const attrStr = attrsToString(attrs);
  const openTag = attrStr ? `<${tag} ${attrStr}` : `<${tag}`;

  if (children.length === 0) {
    return NEVER_SELF_CLOSE.has(tag) ? `${openTag}></${tag}>` : `${openTag}/>`;
  }

  const isRaw = RAW_CONTENT_TAGS.has(tag);
  const inner = children
    .map((child) => {
      if (child.text !== undefined) {
        return isRaw ? child.text : escapeText(child.text);
      }
      return serializeNode(child);
    })
    .join('');

  return `${openTag}>${inner}</${tag}>`;
}

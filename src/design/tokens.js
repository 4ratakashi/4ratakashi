const DEFAULTS = {
  colors: {
    background: '#0d1117',
    surface: '#161b22',
    accentPrimary: '#8b0000',
    accentSecondary: '#a83232',
    textPrimary: '#ffffff',
    textSecondary: '#8b949e',
    border: '#30363d',
  },
};

export function resolveTokens(themeConfig) {
  const colors = { ...DEFAULTS.colors };

  if (themeConfig?.colors) {
    for (const key of Object.keys(colors)) {
      if (themeConfig.colors[key]) {
        colors[key] = themeConfig.colors[key];
      }
    }
  }

  const spacing = {
    base: themeConfig?.spacing?.base ?? 8,
  };

  const modes = {
    dark: Object.freeze({ ...(themeConfig?.themes?.dark ?? {}) }),
    light: Object.freeze({ ...(themeConfig?.themes?.light ?? {}) }),
  };

  return Object.freeze({
    colors: Object.freeze(colors),
    spacing: Object.freeze(spacing),
    modes: Object.freeze(modes),
  });
}

/**
 * Resolves a fill value to a concrete color string.
 *
 * Accepts:
 *   - "none"       → returned as-is
 *   - "#rrggbb"    → returned as-is
 *   - token name   → looked up in modeTokens; throws if unknown
 *
 * @param {string} value - Fill value or token name.
 * @param {object} modeTokens - Token map for the active variant (tokens.modes.dark/light).
 * @returns {string}
 */
export function resolveTokenValue(value, modeTokens) {
  if (!value || value === 'none') return value;
  if (value.startsWith('#')) return value;
  if (Object.prototype.hasOwnProperty.call(modeTokens, value)) return modeTokens[value];
  throw new Error(`Unknown theme token: "${value}"`);
}

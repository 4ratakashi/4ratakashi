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

  return Object.freeze({ colors: Object.freeze(colors), spacing: Object.freeze(spacing) });
}

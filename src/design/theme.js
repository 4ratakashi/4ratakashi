import { resolveTokens } from './tokens.js';

export function resolveTheme(themeConfig) {
  const tokens = resolveTokens(themeConfig);

  const typography = {
    editorial: {
      family: themeConfig?.typography?.editorial?.family ?? 'serif',
      file: themeConfig?.typography?.editorial?.file ?? null,
    },
    chinese: {
      family: themeConfig?.typography?.chinese?.family ?? null,
      file: themeConfig?.typography?.chinese?.file ?? null,
    },
    functional: {
      family: themeConfig?.typography?.functional?.family ?? 'sans-serif',
      files: {
        medium: themeConfig?.typography?.functional?.file?.medium ?? null,
        bold: themeConfig?.typography?.functional?.file?.bold ?? null,
      },
    },
  };

  return { tokens, typography };
}

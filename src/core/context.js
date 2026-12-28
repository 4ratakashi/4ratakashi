import { readFile } from '../utils/fs.js';
import { resolveTheme } from '../design/theme.js';

async function loadConfig(filePath) {
  const raw = await readFile(filePath);
  return JSON.parse(raw);
}

export async function createContext() {
  const [profile, themeConfig, generators] = await Promise.all([
    loadConfig('config/profile.json'),
    loadConfig('config/theme.json'),
    loadConfig('config/generators.json'),
  ]);

  const theme = resolveTheme(themeConfig);

  return { profile, theme, generators };
}

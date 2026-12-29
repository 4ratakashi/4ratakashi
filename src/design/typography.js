import { readBinary } from '../utils/fs.js';
import { fileExists } from '../utils/fs.js';

async function encodeFontFile(filePath) {
  if (!filePath) return null;
  if (!(await fileExists(filePath))) return null;

  const buffer = await readBinary(filePath);
  return buffer.toString('base64');
}

function fontFaceBlock(family, weight, base64) {
  return [
    `@font-face {`,
    `  font-family: '${family}';`,
    `  font-weight: ${weight};`,
    `  src: url('data:font/truetype;base64,${base64}') format('truetype');`,
    `}`,
  ].join('\n');
}

export async function buildFontCSS(theme) {
  const blocks = [];

  const editorialBase64 = await encodeFontFile(theme.typography.editorial.file);
  if (editorialBase64) {
    blocks.push(fontFaceBlock(theme.typography.editorial.family, 'normal', editorialBase64));
  }

  const chineseBase64 = await encodeFontFile(theme.typography.chinese?.file);
  if (chineseBase64) {
    blocks.push(fontFaceBlock(theme.typography.chinese.family, 'normal', chineseBase64));
  }

  const mediumBase64 = await encodeFontFile(theme.typography.functional.files.medium);
  if (mediumBase64) {
    blocks.push(fontFaceBlock(theme.typography.functional.family, '500', mediumBase64));
  }

  const boldBase64 = await encodeFontFile(theme.typography.functional.files.bold);
  if (boldBase64) {
    blocks.push(fontFaceBlock(theme.typography.functional.family, '700', boldBase64));
  }

  return blocks.join('\n\n');
}

import { promises as fs } from 'fs';
import { dirname } from 'path';

export async function readFile(filePath) {
  return fs.readFile(filePath, 'utf8');
}

export async function readBinary(filePath) {
  return fs.readFile(filePath);
}

export async function writeFile(filePath, content) {
  await ensureDirectory(dirname(filePath));
  return fs.writeFile(filePath, content, 'utf8');
}

export async function ensureDirectory(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function encodeImage(filePath) {
  if (!filePath) return null;
  if (!(await fileExists(filePath))) {
    throw new Error(`Image not found: ${filePath}`);
  }
  const buffer = await readBinary(filePath);
  const ext = filePath.split('.').pop().toLowerCase();
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

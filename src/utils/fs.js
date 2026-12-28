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

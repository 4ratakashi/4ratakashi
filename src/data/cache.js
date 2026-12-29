import { readFile, writeFile, fileExists } from '../utils/fs.js';
import path from 'path';

const CACHE_DIR = '.cache';
const TTL_MS = 60 * 60 * 1000; // 1 hour

function cachePath(key) {
  return path.join(CACHE_DIR, `${key}.json`);
}

export async function get(key) {
  const file = cachePath(key);
  if (!(await fileExists(file))) return null;

  const raw = await readFile(file);
  const { timestamp, data } = JSON.parse(raw);

  if (Date.now() - timestamp > TTL_MS) return null;
  return data;
}

export async function set(key, data) {
  await writeFile(cachePath(key), JSON.stringify({ timestamp: Date.now(), data }, null, 2));
}

import { randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

export function existing(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export function checkPath(path) {
  const parts = relative(process.cwd(), path).split(sep);
  let current = process.cwd();
  for (const part of parts) {
    current = join(current, part);
    const stat = existing(current);
    if (stat?.isSymbolicLink()) throw new Error(`Refusing to write through symlink: ${current}`);
    if (stat && current !== path && !stat.isDirectory()) throw new Error(`Not a directory: ${current}`);
  }
}

export function atomicWrite(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, content, { flag: 'wx' });
    renameSync(temp, path);
  } finally {
    if (existing(temp)) unlinkSync(temp);
  }
}

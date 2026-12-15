#!/usr/bin/env node
import { createHash, randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../skills/', import.meta.url));
const target = resolve('.github/skills');
const manifestName = '.ember-a11y-skills.json';
const hash = (content) => createHash('sha256').update(content).digest('hex');

function filesIn(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesIn(path);
    if (!entry.isFile()) throw new Error(`Unexpected entry in skill package: ${path}`);
    return [relative(source, path)];
  });
}

function existing(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function checkPath(path) {
  const parts = relative(process.cwd(), path).split(sep);
  let current = process.cwd();
  for (const part of parts) {
    current = join(current, part);
    const stat = existing(current);
    if (stat?.isSymbolicLink()) throw new Error(`Refusing to write through symlink: ${current}`);
    if (stat && current !== path && !stat.isDirectory()) throw new Error(`Not a directory: ${current}`);
  }
}

function atomicWrite(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, content, { flag: 'wx' });
    renameSync(temp, path);
  } finally {
    if (existing(temp)) unlinkSync(temp);
  }
}

function install() {
  const manifestPath = join(target, manifestName);
  checkPath(manifestPath);
  const old = existing(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { files: {} };
  if (!old || typeof old.files !== 'object' || !old.files || Array.isArray(old.files)) throw new Error(`Invalid skill manifest: ${manifestPath}`);
  const files = filesIn(source);
  const updates = [];
  const next = { ...old.files };
  for (const name of files) {
    const destination = join(target, name);
    checkPath(destination);
    const content = readFileSync(join(source, name));
    const nextHash = hash(content);
    const stat = existing(destination);
    if (stat && !stat.isFile()) throw new Error(`Not a file: ${destination}`);
    const currentHash = stat ? hash(readFileSync(destination)) : null;
    if (currentHash && currentHash !== nextHash && currentHash !== old.files[name]) {
      throw new Error(`Refusing to overwrite modified or unmanaged file: ${destination}`);
    }
    if (currentHash !== nextHash) updates.push({ destination, content });
    next[name] = nextHash;
  }
  for (const update of updates) atomicWrite(update.destination, update.content);
  atomicWrite(manifestPath, `${JSON.stringify({ files: next }, null, 2)}\n`);
  console.log(`Installed a11y-config and wcag-audit in ${target}.`);
}

if (process.argv.length > 2) {
  if (process.argv.length === 3 && ['--help', '-h'].includes(process.argv[2])) {
    console.log('Usage: ember-a11y-install-skills\n\nInstall or update the bundled skills in .github/skills of the current directory.');
  } else {
    console.error('Usage: ember-a11y-install-skills');
    process.exitCode = 2;
  }
} else {
  try {
    install();
  } catch (error) {
    console.error(`Could not install skills: ${error.message}`);
    process.exitCode = 1;
  }
}

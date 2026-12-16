#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atomicWrite, checkPath, existing } from '../lib/install-files.js';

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

function install({ dryRun = false } = {}) {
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
  if (dryRun) {
    console.log(updates.length ? 'Skill files to install or update:' : 'Skill files are up to date.');
    for (const update of updates) console.log(`  ${relative(process.cwd(), update.destination)}`);
    console.log(`Skill manifest: ${relative(process.cwd(), manifestPath)}`);
    return;
  }
  for (const update of updates) atomicWrite(update.destination, update.content);
  atomicWrite(manifestPath, `${JSON.stringify({ files: next }, null, 2)}\n`);
  console.log(`Installed a11y-config and wcag-audit in ${target}.`);
}

if (process.argv.length > 2 && process.argv[2] !== '--dry-run') {
  if (process.argv.length === 3 && ['--help', '-h'].includes(process.argv[2])) {
    console.log('Usage: ember-a11y-install-skills [--dry-run]\n\nInstall or update the bundled skills in .github/skills of the current directory.');
  } else {
    console.error('Usage: ember-a11y-install-skills [--dry-run]');
    process.exitCode = 2;
  }
} else {
  try {
    if (process.argv.length > 3) throw new Error('Usage: ember-a11y-install-skills [--dry-run]');
    install({ dryRun: process.argv[2] === '--dry-run' });
  } catch (error) {
    console.error(`Could not install skills: ${error.message}`);
    process.exitCode = 1;
  }
}

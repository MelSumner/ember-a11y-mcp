import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, test } from 'vitest';

const bin = fileURLToPath(new URL('../bin/ember-a11y-install-skills.js', import.meta.url));
let dir;
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd: dir, encoding: 'utf8' });

beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'ea11y-skills-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('dry run lists changes without writing and detects conflicts', () => {
  const preview = run('--dry-run');
  expect(preview.status, preview.stderr).toBe(0);
  expect(preview.stdout).toMatch(/a11y-config\/SKILL\.md/);
  expect(existsSync(join(dir, '.github'))).toBe(false);
  mkdirSync(join(dir, '.github/skills/wcag-audit'), { recursive: true });
  writeFileSync(join(dir, '.github/skills/wcag-audit/SKILL.md'), 'Existing skill\n');
  expect(run('--dry-run').stderr).toMatch(/unmanaged file/);
  expect(existsSync(join(dir, '.github/skills/a11y-config'))).toBe(false);
});

test('installs both skills and their shared references and can run again', () => {
  expect(run().status).toBe(0);
  const skills = join(dir, '.github/skills');
  expect(readFileSync(join(skills, 'a11y-config/SKILL.md'), 'utf8')).toMatch(/eslint-plugin-ember/);
  expect(readFileSync(join(skills, 'wcag-audit/SKILL.md'), 'utf8')).toMatch(/eslint-plugin-ember/);
  expect(readFileSync(join(skills, 'shared/issue-format.md'), 'utf8')).toBeTruthy();
  expect(run().status).toBe(0);
});

test('updates an unchanged managed file but refuses a locally edited file', () => {
  expect(run().status).toBe(0);
  const skills = join(dir, '.github/skills');
  const file = join(skills, 'wcag-audit/SKILL.md');
  const manifestFile = join(skills, '.ember-a11y-skills.json');
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const previous = 'An older installed version\n';
  writeFileSync(file, previous);
  manifest.files['wcag-audit/SKILL.md'] = createHash('sha256').update(previous).digest('hex');
  writeFileSync(manifestFile, JSON.stringify(manifest));
  expect(run().status).toBe(0);
  expect(readFileSync(file, 'utf8')).toMatch(/eslint-plugin-ember/);
  writeFileSync(file, 'Local changes\n');
  const result = run();
  expect(result.status).not.toBe(0);
  expect(result.stderr).toMatch(/wcag-audit\/SKILL\.md/);
  expect(readFileSync(file, 'utf8')).toBe('Local changes\n');
});

test('refuses to write through a skill directory symlink', () => {
  const outside = join(dir, 'outside');
  mkdirSync(outside);
  mkdirSync(join(dir, '.github/skills'), { recursive: true });
  symlinkSync(outside, join(dir, '.github/skills/a11y-config'));
  expect(run().status).not.toBe(0);
});

test('does not replace unmanaged files or partially install on conflict', () => {
  const skills = join(dir, '.github/skills');
  mkdirSync(join(skills, 'wcag-audit'), { recursive: true });
  writeFileSync(join(skills, 'wcag-audit/SKILL.md'), 'Existing skill\n');
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/unmanaged file/);
  expect(readFileSync(join(skills, 'wcag-audit/SKILL.md'), 'utf8')).toBe('Existing skill\n');
  expect(existsSync(join(skills, 'a11y-config/SKILL.md'))).toBe(false);
});

test('installed skill links resolve to bundled references', () => {
  expect(run().status).toBe(0);
  const skills = join(dir, '.github/skills');
  for (const name of ['a11y-config', 'wcag-audit', 'shared']) {
    for (const entry of readdirSync(join(skills, name))) {
      if (!entry.endsWith('.md')) continue;
      const file = join(skills, name, entry);
      const text = readFileSync(file, 'utf8');
      if (entry === 'SKILL.md') {
        expect(text).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription:`));
      }
      for (const match of text.matchAll(/\]\((\.\.?\/[^)#]+)(?:#[^)]*)?\)/g)) {
        expect(existsSync(resolve(dirname(file), match[1])), `${file}: ${match[1]}`).toBe(true);
      }
    }
  }
});

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, test } from 'vitest';

const bin = fileURLToPath(new URL('../bin/ember-a11y-init.js', import.meta.url));
let dir;
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd: dir, encoding: 'utf8' });

beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'ea11y-init-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('previews the MCP configuration and skill files without writing', () => {
  const result = run();
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toMatch(/\.vscode\/mcp\.json/);
  expect(result.stdout).toMatch(/a11y-config\/SKILL\.md/);
  expect(result.stdout).toMatch(/--apply/);
  expect(existsSync(join(dir, '.vscode'))).toBe(false);
  expect(existsSync(join(dir, '.github'))).toBe(false);
});

test('applies setup without changing other MCP servers and can be repeated', () => {
  mkdirSync(join(dir, '.vscode'));
  const file = join(dir, '.vscode/mcp.json');
  writeFileSync(file, JSON.stringify({ inputs: [{ id: 'existing' }], servers: { other: { command: 'other' } } }));
  const result = run('--apply');
  expect(result.status, result.stderr).toBe(0);
  const config = JSON.parse(readFileSync(file, 'utf8'));
  expect(config.inputs).toEqual([{ id: 'existing' }]);
  expect(config.servers.other).toEqual({ command: 'other' });
  expect(config.servers['ember-a11y']).toEqual({
    command: 'npx',
    args: ['--yes', '--package=ember-a11y-mcp', 'ember-a11y-mcp'],
    env: { EMBER_A11Y_ROOT: '${workspaceFolder}' },
  });
  expect(readFileSync(join(dir, '.github/skills/wcag-audit/SKILL.md'), 'utf8')).toMatch(/eslint-plugin-ember/);
  expect(run('--apply').status).toBe(0);
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(config);
});

test('rejects a conflicting MCP server before installing skills', () => {
  mkdirSync(join(dir, '.vscode'));
  const file = join(dir, '.vscode/mcp.json');
  const original = JSON.stringify({ servers: { 'ember-a11y': { command: 'custom' } } });
  writeFileSync(file, original);
  const result = run('--apply');
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/ember-a11y.*already/i);
  expect(readFileSync(file, 'utf8')).toBe(original);
  expect(existsSync(join(dir, '.github'))).toBe(false);
});

test('rejects skill conflicts before writing MCP configuration', () => {
  mkdirSync(join(dir, '.github/skills/a11y-config'), { recursive: true });
  writeFileSync(join(dir, '.github/skills/a11y-config/SKILL.md'), 'My skill');
  const result = run('--apply');
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/unmanaged file/);
  expect(existsSync(join(dir, '.vscode'))).toBe(false);
});

test('rejects malformed configuration and symlinked destinations', () => {
  mkdirSync(join(dir, '.vscode'));
  writeFileSync(join(dir, '.vscode/mcp.json'), '{ // keep this comment\n }');
  expect(run('--apply').stderr).toMatch(/JSON/);
  expect(existsSync(join(dir, '.github'))).toBe(false);
  rmSync(join(dir, '.vscode/mcp.json'));
  rmSync(join(dir, '.vscode'), { recursive: true });
  mkdirSync(join(dir, 'outside'));
  symlinkSync(join(dir, 'outside'), join(dir, '.vscode'));
  expect(run('--apply').stderr).toMatch(/symlink/);
  expect(existsSync(join(dir, 'outside/mcp.json'))).toBe(false);
});

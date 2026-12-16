#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { atomicWrite, checkPath, existing } from '../lib/install-files.js';

const server = {
  command: 'npx',
  args: ['--yes', '--package=ember-a11y-mcp', 'ember-a11y-mcp'],
  env: { EMBER_A11Y_ROOT: '${workspaceFolder}' },
};
const configPath = resolve('.vscode/mcp.json');
const installer = fileURLToPath(new URL('./ember-a11y-install-skills.js', import.meta.url));

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function configPlan() {
  checkPath(configPath);
  const stat = existing(configPath);
  if (stat && !stat.isFile()) throw new Error(`Not a file: ${configPath}`);
  const original = stat ? readFileSync(configPath, 'utf8') : null;
  let config;
  try {
    config = original === null ? {} : JSON.parse(original);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new Error(`${configPath} is not valid JSON. Preserve comments and edit it manually.`);
  }
  if (!isObject(config) || (config.servers !== undefined && !isObject(config.servers))) {
    throw new Error(`${configPath} must contain a JSON object with a servers object.`);
  }
  const servers = config.servers ?? {};
  if (Object.hasOwn(servers, 'ember-a11y')) {
    if (!isDeepStrictEqual(servers['ember-a11y'], server)) throw new Error('An ember-a11y server already exists with different settings; edit it manually.');
    return { original, content: null };
  }
  return { original, content: `${JSON.stringify({ ...config, servers: { ...servers, 'ember-a11y': server } }, null, 2)}\n` };
}

function runInstaller(dryRun) {
  const result = spawnSync(process.execPath, [installer, ...(dryRun ? ['--dry-run'] : [])], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || `Skill installer exited with ${result.status ?? result.signal}.`);
  return result.stdout.trimEnd();
}

function setup(apply) {
  const config = configPlan();
  const skills = runInstaller(true);
  console.log(`${config.content ? 'MCP configuration to add' : 'MCP configuration already present'}: ${relative(process.cwd(), configPath)}`);
  console.log(JSON.stringify({ 'ember-a11y': server }, null, 2));
  console.log(skills);
  if (!apply) {
    console.log('\nNo files were changed. To apply this plan, run:\n  npx --yes --package=ember-a11y-mcp ember-a11y-init --apply');
    return;
  }
  try {
    console.log(runInstaller(false));
    checkPath(configPath);
    const stat = existing(configPath);
    if ((stat ? readFileSync(configPath, 'utf8') : null) !== config.original) {
      throw new Error(`${configPath} changed during setup; no MCP configuration was written. Re-run setup.`);
    }
    if (config.content) atomicWrite(configPath, config.content);
  } catch (error) {
    throw new Error(`${error.message}\nSkill files may have been installed or updated; review them before retrying.`);
  }
  console.log('Setup complete. Restart your agent to load the MCP server and skills.');
}

const args = process.argv.slice(2);
if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
  console.log('Usage: ember-a11y-init [--apply]\n\nPreview VS Code MCP configuration and project skills. Use --apply to write them.');
} else if (args.length > 1 || (args.length === 1 && args[0] !== '--apply')) {
  console.error('Usage: ember-a11y-init [--apply]');
  process.exitCode = 2;
} else {
  try {
    setup(args[0] === '--apply');
  } catch (error) {
    console.error(`Could not complete setup: ${error.message}`);
    process.exitCode = 1;
  }
}

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { rules } from '../lib/lint/index.js';

const readme = readFileSync(fileURLToPath(new URL('../README.md', import.meta.url)), 'utf8');

test.each([['LF', '\n'], ['CRLF', '\r\n']])('README provides copyable prompt blocks with %s line endings', (_, newline) => {
  const source = readme.replace(/\r?\n/g, newline);
  expect(source).toMatch(/#### Copy an MCP prompt/);
  expect(source).toMatch(/```text\r?\nCheck this Ember project's accessibility tooling setup\./);
  expect(source).toMatch(/```text\r?\nBuild an accessible Ember \(Glimmer, \.gjs\) component/);

  const examplePrompts = [
    'Use ember-a11y to check this project',
    'Audit app/components/user-menu.hbs',
    'Which ARIA pattern should a tabs component follow',
    'Generate an accessibility test for my disclosure component',
  ];

  for (const prompt of examplePrompts) {
    expect(source).toContain(prompt);
  }
});

test('README reference includes the registered MCP tools and linter rules', () => {
  const server = readFileSync(fileURLToPath(new URL('../index.js', import.meta.url)), 'utf8');
  const toolsSection = readme.split('### Tools\n')[1].split('### Project setup audit')[0];
  const rulesSection = readme.split('### Rules\n')[1].split('## Limitations')[0];
  const tools = [...server.matchAll(/server\.registerTool\('([^']+)'/g)].map((match) => match[1]);
  const documentedTools = [...toolsSection.matchAll(/^\| `([^`]+)` \|/gm)].map((match) => match[1]);
  expect(documentedTools.sort()).toEqual(tools.sort());
  const documentedRules = new Map();
  for (const row of rulesSection.split('\n').filter((line) => line.startsWith('| `'))) {
    const [names, wcag] = row.slice(1).split('|');
    const criteria = [...wcag.matchAll(/\b\d+\.\d+\.\d+\b/g)].map((match) => match[0]).sort();
    for (const match of names.matchAll(/`([^`]+)`/g)) documentedRules.set(match[1], criteria);
  }
  expect([...documentedRules.keys()].sort()).toEqual(rules.map((rule) => rule.id).sort());
  for (const rule of rules) {
    expect(documentedRules.get(rule.id), rule.id).toEqual(rule.wcag.map((w) => w.match(/\d+\.\d+\.\d+/)[0]).sort());
  }
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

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

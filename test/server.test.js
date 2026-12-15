import { describe, expect, test, beforeAll, afterAll } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../index.js';

let client;
const text = (r) => r.content.map((c) => c.text).join('\n');
const call = (name, args = {}) => client.callTool({ name, arguments: args });

beforeAll(async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createServer().connect(serverTransport);
  client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientTransport);
});
afterAll(() => client?.close());

describe('MCP server', () => {
  test('advertises all tools as read-only with input schemas', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      'audit_ember_template', 'audit_project_setup', 'generate_ember_a11y_tests', 'get_apg_example', 'get_apg_pattern', 'get_aria_attribute', 'get_aria_role',
      'get_ember_example', 'get_html_aam_mapping', 'get_html_element_info', 'get_html_element_rules', 'get_related_files', 'get_wcag_criterion', 'get_wcag_technique', 'list_a11y_todos', 'list_apg_patterns', 'list_wcag_criteria', 'search_a11y_guidance',
    ]);
    for (const t of tools) {
      expect(t.description.length, t.name).toBeGreaterThan(40);
      expect(t.inputSchema.type).toBe('object');
      expect(t.annotations?.readOnlyHint, t.name).toBe(true);
    }
  });

  test.each([
    ['get_aria_role', { role: 'tab' }, /tablist/],
    ['get_aria_attribute', { attribute: 'aria-description' }, /allows it on any element/],
    ['get_html_element_rules', { element: 'a' }, /link/],
    ['get_html_aam_mapping', { query: 'button' }, /button.*role/s],
    ['get_html_aam_mapping', { query: 'checked', kind: 'attribute' }, /aria-checked.*true/s],
    ['get_html_aam_mapping', { query: 'button', kind: 'computation' }, /subtree/],
    ['get_html_element_info', { element: 'dt', attribute: 'autofocus' }, /valid HTML attribute/],
    ['list_apg_patterns', {}, /dialog-modal/],
    ['get_apg_pattern', { pattern: 'tabs' }, /Ember reference implementations/],
    ['get_apg_example', { example: 'tabs-manual' }, /Keyboard support/],
    ['get_ember_example', { pattern: 'tabs', kind: 'accessibility' }, /Conformant/],
    ['get_wcag_criterion', { criterion: '2.4.7' }, /Focus Visible \(Level AA\)/],
    ['list_wcag_criteria', { level: 'A' }, /Level A\)/],
    ['get_wcag_technique', { technique: 'H44' }, /label/],
    ['search_a11y_guidance', { query: 'skip link' }, /2\.4\.1/],
    ['generate_ember_a11y_tests', { pattern: 'disclosure' }, /a11yAudit/],
  ])('%s returns content', async (name, args, re) => {
    const r = await call(name, args);
    expect(r.isError ?? false).toBe(false);
    expect(text(r)).toMatch(re);
  });

  test('audit_ember_template returns structured findings', async () => {
    const r = await call('audit_ember_template', { source: '<template><img src="a.png"></template>', filename: 'x.gjs' });
    expect(r.structuredContent.findings).toEqual([expect.objectContaining({ ruleId: 'accessible-name', severity: 'error', line: 1, column: 11 })]);
  });

  test('template audit exposes empty-scope coverage', async () => {
    const r = await call('audit_ember_template', { path: 'data' });
    expect(text(r)).toMatch(/no .*templates found/i);
    expect(r.structuredContent.coverage).toEqual({ totalFiles: 0, auditedFiles: 0, offset: 0, nextOffset: null });
  });

  test('template audit exposes pages through MCP', async () => {
    const root = mkdtempSync(join(tmpdir(), 'ea11y-mcp-pages-'));
    const previous = process.env.EMBER_A11Y_ROOT;
    try {
      process.env.EMBER_A11Y_ROOT = root;
      for (let i = 0; i < 201; i++) writeFileSync(join(root, `${String(i).padStart(3, '0')}.hbs`), '<img src="x">');
      const first = await call('audit_ember_template', { path: '.' });
      expect(first.structuredContent.coverage).toEqual({ totalFiles: 201, auditedFiles: 200, offset: 0, nextOffset: 200 });
      const last = await call('audit_ember_template', { path: '.', offset: 200 });
      expect(last.structuredContent.coverage).toEqual({ totalFiles: 201, auditedFiles: 1, offset: 200, nextOffset: null });
      expect(last.structuredContent.findings.every((f) => f.file === '200.hbs')).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.EMBER_A11Y_ROOT;
      else process.env.EMBER_A11Y_ROOT = previous;
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('tool errors are reported, not thrown', async () => {
    const r = await call('audit_ember_template', { path: '../../../etc' });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/inside/);
  });

  test('invalid arguments are rejected by the schema', async () => {
    const r = await call('list_wcag_criteria', { level: 'AAAA' }).catch((e) => ({ isError: true, content: [{ text: e.message }] }));
    expect(r.isError).toBe(true);
  });

  test('resource and prompt', async () => {
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toContain('ember-a11y://guide');
    const res = await client.readResource({ uri: 'ember-a11y://guide' });
    expect(res.contents[0].text).toMatch(/unique-id/);
    const p = await client.getPrompt({ name: 'build_accessible_component', arguments: { pattern: 'tabs' } });
    expect(p.messages[0].content.text).toMatch(/get_ember_example[\s\S]*audit_ember_template[\s\S]*get_wcag_criterion/);
    const setup = await client.getPrompt({ name: 'check_a11y_setup', arguments: { path: 'packages/app' } });
    expect(setup.messages[0].content.text).toMatch(/audit_project_setup\(\{ path: "packages\/app" \}\)[\s\S]*until I confirm/);
    expect(setup.messages[0].content.text).toMatch(/project\.templateDirs/);
    expect(setup.messages[0].content.text).not.toContain('app/components and app/templates');
  });

  test('project audit prompt discovers paths and requires complete coverage', async () => {
    const prompts = await client.listPrompts();
    expect(prompts.prompts.map((p) => p.name)).toContain('audit_project');
    const prompt = await client.getPrompt({ name: 'audit_project', arguments: { path: 'packages/ui' } });
    const content = prompt.messages[0].content.text;
    expect(content).toContain('packages/ui');
    expect(content).toMatch(/audit_project_setup[\s\S]*templateDirs/);
    expect(content).toMatch(/audit_ember_template[\s\S]*nextOffset/);
    expect(content).toMatch(/manual/i);
    expect(content).toMatch(/do not.*(install|edit)/i);
  });

  test('instructions recommend audit_project_setup as the first step', () => {
    expect(client.getInstructions()).toMatch(/first step[\s\S]*audit_project_setup/);
  });
});

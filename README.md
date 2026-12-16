# ember-a11y-mcp

Accessibility help for Ember.js apps, built on the W3C specs. It has two parts:

- **An [MCP](https://modelcontextprotocol.io) server** for AI coding agents (GitHub Copilot, Claude and others). Your agent can check your project's accessibility setup, audit templates, look up WCAG, ARIA and APG guidance, and generate accessibility tests.
- **`ember-a11y-lint`**, a command-line linter for `.hbs`, `.gjs` and `.gts` templates. Findings include WCAG and spec references where available and, where possible, show a fix.

Runtime lookups run locally and offline. The guidance is pre-extracted from WCAG 2.2, WAI-ARIA 1.2, the WHATWG HTML Living Standard, HTML-AAM 1.0, ARIA in HTML, the ARIA Authoring Practices Guide (APG) and the [Helios Design System](https://helios.hashicorp.design) (HDS) Ember components, plus Ember-specific guidance. Installing with `npx` may require network access; refreshing the HTML Standard snapshot also requires it.

> Automated checks find only some accessibility issues. Keep testing with a keyboard, a screen reader, zoom and contrast tools. This tool's output is not a conformance determination.

## Quick start

### 1. Check the prerequisites

- Node.js 22 or later (`node --version`).
- npm (included with Node.js); pnpm is optional for the project-install step below.

### 2. Connect it to your agent

The MCP runs through `npx`; no repository clone or project dependency is required. Set `EMBER_A11Y_ROOT` to the Ember app or monorepo being analyzed; if omitted, the server uses its working directory. File-path inputs and template companion scripts are checked against this root, and inline template filenames are resolved relative to it.

Related-file discovery, component resolution and workspace-glob discovery check project metadata and traversed workspace paths against the root; metadata links outside it cause an error. If a workspace spans multiple directories, set `EMBER_A11Y_ROOT` to a trusted common parent containing them; this trusts the entire selected root. The CLI uses its working directory as the root, so run it from that parent.

**Security limitation:** Do not rely on `EMBER_A11Y_ROOT` as a complete filesystem boundary or OS sandbox for untrusted workspaces. Filesystem paths can change during an audit, and other operations may have different restrictions. Use only trusted workspaces.

The commands below use the published package, which may not include changes in this repository since its latest release.

**Guided VS Code setup:** from the root of your Ember app, preview the MCP configuration and bundled skills:

```sh
npx --yes --package=ember-a11y-mcp ember-a11y-init
```

To apply the preview, run the same command with `--apply`. This adds the `ember-a11y` server to `.vscode/mcp.json` and installs the skills in `.github/skills`. It preserves other JSON settings, but refuses a conflicting server, modified or unmanaged skill files, symlinks, and invalid or commented JSON. Resolve conflicts or edit the configuration manually before retrying. If a write fails, some skill files may already have changed; review them before retrying. Restart your agent to load the configuration and skills.

**VS Code (GitHub Copilot):** create `.vscode/mcp.json` in your Ember app:

```json
{
  "servers": {
    "ember-a11y": {
      "command": "npx",
      "args": ["--yes", "--package=ember-a11y-mcp", "ember-a11y-mcp"],
      "env": { "EMBER_A11Y_ROOT": "${workspaceFolder}" }
    }
  }
}
```

**GitHub Copilot CLI:** add this to `~/.copilot/mcp-config.json`, or to `.mcp.json` at the root of your app (or run `/mcp add` in the CLI):

```json
{
  "mcpServers": {
    "ember-a11y": {
      "type": "local",
      "command": "npx",
      "args": ["--yes", "--package=ember-a11y-mcp", "ember-a11y-mcp"],
      "env": { "EMBER_A11Y_ROOT": "/path/to/your-ember-app" },
      "tools": ["*"]
    }
  }
}
```

**Other MCP clients** (Claude Desktop, Claude Code, Cursor and so on): use the same `command`, `args` and `env` in that client's MCP configuration. Most use an `mcpServers` object.

### 3. Try it

Open your Ember app and copy a prompt into your agent:

**Check the project setup**

```text
Use ember-a11y to check this project's accessibility setup.
```

Ask the agent to run `audit_project_setup`, a read-only check of your lint and test configuration. Start here.

**Audit a template**

```text
Audit app/components/user-menu.hbs for accessibility issues.
```

Ask the agent to run `audit_ember_template`.

**Look up an ARIA pattern**

```text
Which ARIA pattern should a tabs component follow, and what keyboard support does it need?
```

**Generate an accessibility test**

```text
Generate an accessibility test for my disclosure component.
```

#### Copy an MCP prompt

The server also provides these prompts directly in MCP clients that support prompt selection. Copy one of these full prompts when a client needs the prompt text instead:

**Check the accessibility setup**

```text
Check this Ember project's accessibility tooling setup.

1. Call audit_project_setup with the project path. If it reports that the directory isn't an Ember package and lists candidates, ask me which one to use and run it again.
2. Summarize the failing checks first, then the warnings, as a short prioritized fix list using the fixes the tool returns.
3. Don't install packages or edit files until I confirm. When I do, make one change at a time and re-run audit_project_setup to verify it.
4. Once the setup passes, suggest running audit_ember_template on each path in the returned project.templateDirs. If no paths are returned, report that templates could not be located.
```

**Audit an Ember project**

```text
Audit this Ember project's accessibility.

1. Call audit_project_setup. If it lists one Ember package, call it again for that package. If it lists multiple packages, ask me which one to audit. If no package can be identified, report the gap and stop. Use the returned project.templateDirs; do not guess paths.
2. Call audit_ember_template for each discovered template directory, even if setup checks fail. Follow coverage.nextOffset until it is null. Record empty directories, failed calls, or incomplete pages as coverage gaps.
3. Call list_a11y_todos for the selected package. Include deferred violations in the report without counting them twice.
4. Summarize setup failures, template findings, deferred violations, and coverage gaps. Separate automated findings from manual follow-up for keyboard, screen reader, contrast, and zoom checks. Do not claim WCAG conformance.
5. Do not install packages, run external lint scripts, or edit files without my confirmation.
```

**Build an accessible Ember component**

```text
Build an accessible Ember (Glimmer, .gjs) component implementing the APG "tabs" pattern.
Requirements: Describe what the component needs to do.

Process:
1. Call get_apg_pattern("tabs"). If a native HTML element satisfies the requirements, use it and stop adding ARIA.
2. Call get_ember_example({ pattern: "tabs", kind: "accessibility" }) and, if useful, kind "implementation" to study a production Ember implementation (HashiCorp Helios). If the app already uses that design system, prefer its component.
3. Implement with tracked state, {{on}} modifiers, {{unique-id}} for ids, ...attributes on the primary interactive element, and keyboard handling exactly per the APG keyboard table.
4. Call audit_ember_template with the component source and fix every error and warning.
5. Call generate_ember_a11y_tests("tabs") and complete the TODOs.
6. For each WCAG 2.2 A/AA criterion the component touches (at least 1.3.1, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 4.1.2), call get_wcag_criterion and list what still needs manual verification (screen reader announcements, focus visibility, contrast, zoom/reflow).
```

To confirm it's connected, check that the agent's reply comes from an `ember-a11y` tool call. Many clients can also invoke the `check_a11y_setup` prompt directly.

#### Optional: install agent skills

From your Ember project's root, install the bundled `a11y-config` and `wcag-audit` skills for agents that support `.github/skills`:

```sh
npx --yes --package=ember-a11y-mcp ember-a11y-install-skills
```

The command also installs their shared reference files. Run it again after updating the package to update unchanged installed files. It refuses to overwrite locally modified files or different unmanaged files. Review and reconcile those files before retrying. It does not modify user-wide skills. The bundled skills were adapted from [a11y-ai-skills](https://github.com/MelSumner/a11y-ai-skills).

Add `--dry-run` to preview skill changes and check for conflicts without writing files.

### 4. Optional: add it to your app

Install the package as a devDependency to run the linter from your app's scripts or use the [focus visibility test helper](#focus-visibility-test-helper):

```sh
pnpm add -D ember-a11y-mcp
pnpm exec ember-a11y-lint app
```

With npm:

```sh
npm install --save-dev ember-a11y-mcp
npx ember-a11y-lint app
```

## Using the CLI linter

Run it from your app's root after step 4. Without installing the package, run it with `npx --yes --package=ember-a11y-mcp ember-a11y-lint app`.

```sh
pnpm exec ember-a11y-lint app/components            # errors and warnings, human-readable
pnpm exec ember-a11y-lint app --format json --min-severity info
pnpm exec ember-a11y-lint app --rule no-autofocus=off --rule prefer-native-element=warning
pnpm exec ember-a11y-lint --list-rules
pnpm exec ember-a11y-lint app --fix                 # apply safe fixes, then report the rest
```

Findings can include a `help` hint and a `fix` with `before` and `after` text. Fixes are shown as `- before` / `+ after` in the CLI, as a diff in `audit_ember_template` and as a `fix` object in JSON. WCAG labels and available reference URLs are included in JSON and MCP results, not in the CLI's human-readable output; parse errors and other diagnostic findings may have neither.

`--fix` applies edits marked safe by the linter, including suggested role and `aria-*` spelling corrections, lowercased token values, some redundant or deprecated roles and attributes, and changing positive `tabindex` to `0`. These edits can affect behavior or meaning: for example, changing `tabindex` changes focus order, and a spelling suggestion may not match your intent. Changes requiring more judgement (labels, alt text, restructuring, `aria-hidden`, autofocus) remain suggestions. Commit or stash first and review the diff.

Exit codes: `0` no errors and within the warning limit, `1` errors (or too many warnings with `--max-warnings`), `2` bad arguments, no default source directory, or a fatal operation error. A file that can't be parsed is reported as a `parse-error` finding. During linting, an unexpected failure on one file is reported as `internal-error`, and the other files are still linted; an error during `--fix` can abort the command.

To lint in CI, add a script such as `"lint:a11y": "ember-a11y-lint app"` to your app's package.json.

### Inline disables

```hbs
{{! ember-a11y-disable-next-line accessible-name }}
<button {{on "click" this.close}}><Icon @name="x" /></button>

{{! ember-a11y-disable no-autofocus }}
<input autofocus aria-label="Search" />
{{! ember-a11y-enable no-autofocus }}
```

Disables are scoped the way ember-template-lint scopes `template-lint-disable`. At the top level or inside a `{{#block}}`, `ember-a11y-disable` lasts until the matching `ember-a11y-enable` (a bare enable closes every open disable) or the end of the file. Inside an element's body, it also ends when that element closes. Inside an opening tag (`<li {{! ember-a11y-disable rule }} …>`) it covers only that element, and `ember-a11y-disable-tree` covers the element and its descendants. A disable with no matching enable is reported as an `unmatched-disable` warning that says how far it reaches, even when its element closes it; opening-tag disables don't need one.

## Focus visibility test helper

axe doesn't test 2.4.7 Focus Visible, and template lint can't see CSS. `ember-a11y-mcp/test-support/focus.js` checks it in your browser tests, with no keyboard needed:

```js
import { a11yFocusAudit, assertFocusVisible } from 'ember-a11y-mcp/test-support/focus.js';

test('settings page shows focus', async function (assert) {
  await visit('/settings');
  const { warnings } = await a11yFocusAudit(); // throws on failures
  assert.deepEqual(warnings, []);
  await assertFocusVisible('[data-test-save]');
});
```

`a11yFocusAudit({ root, exclude, strict })` programmatically focuses its detected tabbable descendants under `root` (default `#ember-testing`, or `document.body` if absent) in an approximation of tab order; it does not simulate pressing Tab. For each one, it compares computed styles before and after focus, with transitions turned off. It looks at the element, its `::before` and `::after` (and `::file-selector-button` on file inputs), its labels, its next sibling, its `aria-activedescendant` target and up to three ancestors (`:focus-within`). It throws when:

- no supported focus-related style change is detected (2.4.7), for example when an outline is removed with no replacement
- none of the sampled points on the focused element is hit-testable, for example because of a sticky header or its position outside the viewport (an approximation of 2.4.11)

Changes to only color, background color, weight, opacity, transform or filter are returned as `warnings`; verify the indicator visually, including its contrast where applicable (1.4.11). `::before` and `::after` indicators without a strong other indicator are also warnings: their painted visibility cannot be determined from computed styles, so check them after focus. When only those pseudo-elements change, `focusIndicator` returns `visible: null` (inconclusive), and `assertFocusVisible` throws instead of claiming visibility. Possible coverage by an element with `pointer-events: none` is also a warning: check it visually, because hit-testing can't determine whether it is painted. Pass `strict: true` to make warnings fail. Elements that disappear while the audit runs, such as a menu that closes on `focusout`, are skipped. iframes are left out, so audit their content separately. Lower-level functions are `auditFocusVisible` (returns `results`, `skipped`, `failures` and `warnings`), `focusIndicator` and `tabbableElements`.

It can't measure contrast or size, as a screenshot comparison could, and it can't see indicators drawn on unrelated elements, so a person should still check a sample with the keyboard. Ember apps import it through ember-auto-import or Embroider, with `ember-a11y-mcp` installed as a devDependency ([step 4](#4-optional-add-it-to-your-app)).

## Reference

### Tools

| Tool | Purpose |
|---|---|
| `audit_project_setup` | **Start here.** Read-only check of a11y packages, template-lint and ember-a11y-testing config, inline disables, deferred lint todos and route test coverage |
| `get_related_files` | Files that explain what a source file is for: its class/template or route family, imports (several levels), invoked components and helpers, styles, tests and the files that use it |
| `list_a11y_todos` | A11y violations deferred as ember-template-lint or eslint todos (`.lint-todo`), filterable by rule, file and status (hidden, past warn or error date, no due date) |
| `get_wcag_criterion` | WCAG 2.2 SC text, Understanding (brief, intent, benefits), Ember guidance, how to verify (lint rules, axe, ACT rules, manual), techniques and failures |
| `list_wcag_criteria` | A/AA/AAA checklist with automated-coverage columns |
| `get_wcag_technique` | Technique or failure (e.g. `ARIA14`, `H44`, `F65`): description, examples, test procedure |
| `get_aria_role` | ARIA 1.2 role: superclass, required context and owned elements, required, supported and prohibited attributes, name from |
| `get_aria_attribute` | ARIA 1.2 attribute: value type, allowed values, default, roles that use it |
| `get_html_element_rules` | ARIA in HTML rules for an element: implicit role, allowed roles and allowed `aria-*` |
| `get_html_aam_mapping` | HTML-AAM element and attribute mappings to WAI-ARIA, computed roles and platform accessibility APIs, plus HTML accessible-name/description computations |
| `get_html_element_info` | WHATWG HTML element definition, applicable global/element-specific content attributes, direct attribute validity checks, and focus/`tabindex` rules |
| `list_apg_patterns` | All APG patterns and practices |
| `get_apg_pattern` | APG pattern keyboard and ARIA tables, the native HTML alternative, Ember notes and HDS reference components |
| `get_apg_example` | Keyboard and attribute tables for a specific APG example |
| `get_ember_example` | HDS Ember code: usage snippets, accessibility docs (conformance, keyboard, WCAG), or implementation source |
| `search_a11y_guidance` | Full-text search over all of the above |
| `audit_ember_template` | Lint `.hbs`/`.gjs`/`.gts` source or a page of up to 200 files per path request. Returns findings, deferred a11y lint todos, and coverage in `structuredContent` |
| `generate_ember_a11y_tests` | Scaffold a QUnit `.gjs` rendering test: `a11yAudit`, role and attribute assertions, and keyboard test skeletons. Tab and unsupported keys are comments; keyboard behavior assertions are TODOs. Required roles must be exposed, not hidden-only; visibility is an approximation |

The server also provides the resource `ember-a11y://guide` (Ember accessibility essentials) and three prompts: `check_a11y_setup`, `audit_project`, and `build_accessible_component`.

For a directory audit, `coverage` reports `totalFiles`, `auditedFiles`, `offset`, and `nextOffset`. Repeat the request with `offset` set to `nextOffset` until it is `null`. You can set `maxFiles` from 1 to 200. An empty path result is reported explicitly. Keep the file list unchanged between pages, or restart the audit to avoid missing files.

### Project setup audit

`audit_project_setup` is read-only; the `check_a11y_setup` prompt asks the agent to run it. Its static, best-effort checks cover:

- Either `ember-template-lint` or `eslint-plugin-ember` is a dependency, alongside `ember-a11y-testing` and `@ember/test-helpers`.
- `.template-lintrc` extends `recommended` and doesn't turn off or downgrade any a11y rule. Commented-out rules are ignored. Rules in `overrides` are reported with their `files` scope: as info when every glob is under `tests/`, otherwise as a warning. For ESLint, the audit looks for `template-lint-migration` and weakened `ember/template-*` rules in the nearest configuration. It cannot resolve imported configurations or prove which rules apply to each file.
- Templates have no inline a11y rule disables (`template-lint-disable`, `eslint-disable`, or `ember-a11y-disable`). The audit checks matching enables for template-lint and ember-a11y-lint disables. ESLint suppressions are detected heuristically and their scope is not checked.
- No a11y violations are deferred as lint todos in `.lint-todo`, and a11y todos have due dates (todo decay isn't turned off).
- The test helper calls `setupGlobalA11yHooks`, and tests don't disable axe rules in `rules: { … }` run options.
- Routes in `app/router` and discoverable mounted Ember engines (`this.mount`, read from `addon/routes.{js,ts}` or `src/routes.{js,ts}`), against acceptance tests that appear to run axe. See [route coverage](#route-coverage) below.
- A package.json script runs the configured template linter. The audit also suggests an optional `ember-a11y-lint` script.

Each check is pass, warn, fail or info; some include a suggested fix. Results are also returned as `structuredContent`. The server does not run either external linter. The `wcag-audit` skill runs configured lint commands separately and reports coverage gaps. Some lists are capped at 25 entries and end with "…and N more". Suggested template paths are relative to the server root; package installation and lint commands should be run in the relevant package directory. HTML Validate checks are left out for now.

**Monorepos and addons:**

- At a monorepo root, it lists the Ember apps, engines and addons with UI so you can pass `path`. It finds them from `pnpm-workspace.yaml` or package.json `workspaces`, otherwise with a shallow search. Build-only addons are left out.
- An addon without its own `tests/test-helper`, whose tests live in a workspace app that depends on it (or in the host app of an in-repo addon), gets an info pointing at that app instead of failures for ember-a11y-testing.
- For an app, it lists in-repo addons (`ember-addon.paths`) as has UI, build-only or engine, and also scans the templates of in-repo addons that live outside the app directory.

#### Route coverage

A test counts when it calls `a11yAudit` (or the test helper calls `setupGlobalA11yHooks`) and passes a URL literal to `visit` or a `visitXxx` helper such as `visitWithRedirect`, directly or through a variable initialised with one. Page objects count too: URLs in `visitable('/x/:id')`, or in `visit` calls inside the page object, are covered when such a test imports that page object (whether or not it calls its `visit`). Calls and imports in comments or string text are ignored. If a relevant test, helper, or page object cannot be parsed, the audit warns that coverage is incomplete. This is static analysis, not proof that the calls execute, so treat the result as a guide.

### A11y lint todos

ember-template-lint's [todos](https://github.com/ember-template-lint/ember-template-lint/blob/main/docs/todos.md) (`--update-todo`), and eslint's through `@lint-todo/eslint-formatter-todo`, hide existing violations from lint output until their warn/error dates. That's useful for rolling out rules, but an a11y todo is a known barrier that may be missed. The server reads `.lint-todo` (never `.lint-todorc.js` as code) and reports recognized template-lint a11y rules and their `ember/template-*` eslint equivalents in three places: a summary in `audit_project_setup`, `list_a11y_todos`, and per file in `audit_ember_template`. Text output is capped; `list_a11y_todos` returns the full filtered list in `structuredContent`. Legacy directory-format todos are reported but not read.

### Related files

A template rarely tells the whole story. `get_related_files` gathers the files that show what a component, route, helper or util is meant to do, so findings and fixes can take them into account:

- The rest of its unit: template and class; route, controller and route template; a classic addon's `app/` re-export.
- What it imports, including utilities, helpers and other shared abstractions. Imports are resolved through the app's module prefix, in-repo addons and workspace packages, up to 3 levels deep (`depth`). Other packages are listed by name.
- Components and dashed helpers or modifiers invoked in its `.hbs` template. `.gjs`/`.gts` templates are covered by their imports.
- Style files named after the component, or that define its static class names. Discovery reflects files created, edited or deleted since the previous call.
- Its tests, including tests in another workspace app (for example an addon's test app).
- The files that import or invoke it.

It reads files only and runs nothing. Pods and classic `app/templates/components/` layouts are not supported.

### Rules

The rules draw on the specs and include WCAG labels and reference URLs where available. Analysis is static and uses heuristics: it can inspect some possible dynamic values and local component templates, but cannot resolve every runtime value, component or yield. Verify findings in the rendered application.

| Rule | WCAG |
|---|---|
| `no-invalid-role`, `no-deprecated-role`, `no-invalid-aria-attribute`, `aria-attribute-value`, `no-deprecated-aria-attribute` | 4.1.2 |
| `aria-role-attributes` (prohibited or unsupported for the role), `aria-required-attributes` | 4.1.2 |
| `html-aria-allowed-role`, `html-aria-no-aria-attributes`, `html-aria-attribute-rules`, `native-aria-conflict` | 4.1.2 |
| `no-aria-hidden-on-focusable` | 4.1.2, 1.3.1 |
| `presentation-role-conflict` | 4.1.2 |
| `accessible-name` | 4.1.2, 1.1.1, 2.4.4, 3.3.2 |
| `aria-required-context`, `aria-required-owned` | 1.3.1 |
| `keyboard-accessible-click`, `no-nested-interactive` | 2.1.1, 4.1.2 |
| `list-children` | 1.3.1 |
| `no-positive-tabindex`, `no-noninteractive-tabindex`, `no-autofocus` | 2.4.3 |
| `no-duplicate-id`, `aria-idref-exists`, `prefer-unique-id` | 1.3.1, 4.1.2 |
| `prefer-native-element` (info) | 4.1.2 |
| `destructive-action-confirmation` | 3.3.4, 3.3.6 |

`destructive-action-confirmation` heuristically flags controls that may permanently destroy data or state (delete, purge, revoke, "dismiss permanently", "don't show again", and HDS `@color="critical"`) when it cannot identify a confirmation step. It examines the `.gjs`/`.gts` source or a co-located `.js`/`.ts` for `.hbs`; for a route template it also looks for a controller. It recognizes patterns including:

- **Modal confirmation:** the control is inside a `<dialog>`, a `role="dialog"`/`"alertdialog"` element or a `*Modal`/`*Dialog` component (e.g. `<HdsModal>`), or its handler opens one (`showModal()`, `this.showDeleteModal = true`).
- **Inline confirmation:** the control is rendered by `{{#if this.isConfirming}}…`, or its handler arms state used by a branch containing a dialog or another actionable control.
- **Native confirm:** `window.confirm()` in the handler.
- **Confirm-named handler:** for example `confirmDelete`, `askToRemove`, `requestDeletion` or `openDeleteModal`.
- **Undo:** the handler offers undo or restore, so the action isn't permanent.

Links (`<a href>`, `<LinkTo>`) are excluded without checking their destination. Delegated handlers (`@onDelete`), handlers yielded by an enclosing component (`CF.delete`) and row removal while editing a form can be reported as `info`. The rule cannot prove an action is destructive, reversible or confirmed; review its findings and omissions.

The linter treats `aria-description` as allowed on any element as a project policy; this is not a statement of conformance to ARIA 1.2. Other recognized ARIA 1.3 draft roles and attributes (e.g. `role="mark"`, `aria-braillelabel`) are generally reported as warnings rather than errors; a draft role followed by a fallback is reported as info.

## Limitations

- The MCP template audit and CLI linter don't measure rendered color contrast. The tests scaffolded by `generate_ember_a11y_tests` already call `a11yAudit()` from `ember-a11y-testing`, which uses axe to catch some text contrast failures (WCAG 1.4.3). Run the audit in a browser with your app's styles loaded for each relevant theme and interaction state. Manually check cases axe can't reliably assess, such as text over images or gradients, and non-text contrast such as focus indicators (WCAG 1.4.11).
- Focus visibility, reflow, motion, timing and content quality cannot be checked from templates. For focus visibility, use the [test helper](#focus-visibility-test-helper). `get_wcag_criterion` lists manual verification steps.
- For `no-nested-interactive` in Ember named blocks (such as `<:editLink>`), audit the template by path so the linter can resolve local component templates and check where `{{yield to="editLink"}}` renders. A possible nesting it cannot verify (for example, with an external component or a dynamic yield) is reported as informational; verify it in the rendered DOM.
- HDS code is a reference for patterns. Prefer your own design system's components where they exist.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for rebuilding the bundled data, running the tests and CI.

## License

MIT for this project's code. The bundled data and excerpts keep their original licenses; see [NOTICE.md](NOTICE.md).

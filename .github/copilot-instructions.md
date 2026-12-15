# ember-a11y-mcp

## Project purpose

This is a Node.js ESM package with two entry points:

- `index.js` starts the MCP server and registers tools and prompts.
- `bin/ember-a11y-lint.js` runs the template linter.

Core implementation is under `lib/`: MCP tool handlers and setup audits are in `lib/tools.js` and `lib/setup-audit.js`, lint parsing/rules/fixes are under `lib/lint/`, and related-file discovery is in `lib/related-files.js`. Browser focus testing is in `test-support/focus.js`.

`data/` contains extracted WCAG, ARIA, HTML, APG, and HDS reference data. Treat files in `data/` as generated output: source data is rebuilt with `scripts/build-data/` rather than hand-edited.

## Setup and validation

Use Node.js 22 or newer; Node.js 24 is needed for the HDS showcase suite.

```sh
corepack enable
pnpm install
pnpm test
pnpm test:coverage
pnpm test:e2e
```

Run one unit test file directly:

```sh
pnpm exec vitest run test/tools.test.js
pnpm exec vitest run test/lint.test.js
pnpm exec vitest run test/readme.test.js
```

Run one E2E test file:

```sh
pnpm exec vitest run --config vitest.e2e.config.js test/e2e/stdio.test.js
```

Relevant unit suites include `lint.test.js` for template behavior, `tools.test.js` and `server.test.js` for MCP handlers and transport, `cli.test.js` for CLI behavior, and `readme.test.js` for README accuracy checks. E2E coverage is in `test/e2e/`; `hds-showcase.test.js` requires Node.js 24 and a neighboring HDS checkout.

## Data rebuild workflow

```sh
pnpm clone-sources
pnpm build:data
pnpm build:data --only wcag,hds
pnpm clone-sources --latest
pnpm build:data
```

Use `--sources <dir>` or `A11Y_SOURCES_DIR` when source clones are outside the repository. Review generated diffs and run the relevant data tests after rebuilding.

## Documentation accuracy

Before changing public README or CLI/MCP documentation, verify claims against the implementation and tests. In particular:

- Confirm tool names, arguments, defaults, output shapes, and MCP prompt behavior in `index.js` and `lib/tools.js`.
- Confirm CLI options and exit codes in `bin/ember-a11y-lint.js` and `test/cli.test.js`.
- Confirm lint behavior and inline disable syntax in `lib/lint/` and `test/lint.test.js`.
- Run `pnpm exec vitest run test/readme.test.js` after README changes.
- Do not describe static heuristics or approximations as definitive rendered accessibility results.

# Findings JSON (Machine-Readable Output)

Every run of `html-validate` and `wcag-audit` writes a findings JSON file next to its Markdown report, in **both** developer and auditor modes. The Markdown report is for people. The JSON is for tools: regression evals, CI, dashboards, and a possible future MCP.

## File Name

`<project-name>-<skill-suffix>.findings.json` in the project root, following the same `_NN` numbering as the report it belongs to. See [report naming](./report-naming.md).

Examples: `nomad-a11y-audit.findings.json`, `nomad-html-validate_01.findings.json`.

## Format

```json
{
  "schemaVersion": 1,
  "skill": "wcag-audit",
  "mode": "developer",
  "project": "nomad",
  "generatedAt": "2026-10-21T14:00:00Z",
  "commit": "abc1234",
  "scope": ["app/components", "app/templates"],
  "toolsRun": [
    { "tool": "ember-template-lint", "status": "executed", "command": "pnpm lint:hbs" },
    { "tool": "ember-a11y-testing", "status": "skipped", "reason": "not installed" }
  ],
  "outcome": "fail",
  "findings": [
    {
      "id": "F001",
      "tool": "ember-template-lint",
      "ruleId": "require-input-label",
      "wcag": ["1.3.1", "4.1.2"],
      "severity": "critical",
      "validatorSeverity": null,
      "blocking": true,
      "file": "app/components/search.hbs",
      "line": 12,
      "column": 3,
      "message": "Input is missing an accessible label",
      "status": "open"
    }
  ],
  "falsePositives": [
    { "ruleId": "1.4.3", "file": "app/components/nav.hbs", "line": null, "reason": "Disabled control", "added": "2026-06-01", "stale": false }
  ],
  "acceptedExceptions": [
    { "findingId": "F007", "owner": "team-ui", "expires": "2026-12-31", "expired": false, "reason": "Third-party widget; vendor fix pending" }
  ]
}
```

## Field Rules

| Field | Rule |
|---|---|
| `schemaVersion` | Always `1`. |
| `skill` | `html-validate` or `wcag-audit`. |
| `mode` | `developer` or `auditor`. |
| `commit` | Output of `git rev-parse --short HEAD`, or `null` if not a git repo. |
| `toolsRun[].status` | `executed` or `skipped`. A skipped tool must include a `reason`. |
| `outcome` | `pass`, `conditional-pass`, or `fail`. This reflects automated checks only. |
| `findings[].id` | `F001`, `F002`, … in the same order as the report's numbered rows. |
| `findings[].tool` | `ember-template-lint`, `eslint`, `ember-a11y-testing`, `html-validate`, or `static-analysis`. |
| `findings[].ruleId` | The tool's rule ID. For criterion-only findings, use the WCAG SC ID (e.g. `1.4.3`). |
| `findings[].wcag` | Array of WCAG 2.2 SC IDs. Use an empty array if none apply. |
| `findings[].severity` | `critical`, `serious`, `major`, `minor`, or `null`. `html-validate` sets it only in auditor mode. Record html-validate's "Moderate" as `major` (both map to the `a11y-sev:moderate` label). |
| `findings[].validatorSeverity` | `error` or `warning` for `html-validate`. Otherwise `null`. |
| `findings[].blocking` | `true` when `severity` is `critical` or `serious`. Otherwise `false`. |
| `findings[].file` / `line` / `column` | Repo-relative path. Use `null` for line and column when unknown. |
| `findings[].status` | `open`, `mitigated`, or `closed`. |
| `falsePositives` | Registry entries matched this run (`stale: false`) or not matched (`stale: true`). Never list them in `findings`. |
| `acceptedExceptions` | See [accepted exceptions](./false-positive-registry.md#accepted-exceptions). |

## Rules

- The JSON and the Markdown report must describe the same findings, with the same IDs and counts.
- Write valid JSON only, with no comments or trailing commas.
- Do not put manual-check results in this file. Manual follow-up items belong in the Markdown report only.

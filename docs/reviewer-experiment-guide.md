# Reviewer experiment guide

This repo demonstrates a PatternFly-based investing dashboard and a standalone Governance Review (GR) surface backed by automated visual/component and content rules.

The goal of this exercise is to let reviewers make small intentional changes locally, run the checks, and see the results without opening a pull request.

## Setup

Open the repo in VS Code, then open a terminal from `Terminal > New Terminal`.

Use either:

- Windows: PowerShell in VS Code
- macOS: zsh or bash in VS Code

From the repo root, run:

```bash
npm install
npm run governance:check
```

Expected current result:

```text
Visual/components ........ PASS_WITH_APPROVED_EXCEPTIONS
Content .................. PASS
Overall: PASS_WITH_APPROVED_EXCEPTIONS
```

The visual result is not ordinary `PASS` because the demo currently includes an approved exception for the bright pink Trade CTA.

## Commands

Run the visual/design-system checker:

```bash
npm run ds:check
```

Run the content checker:

```bash
npm run content:check
```

Run the aggregate governance checker:

```bash
npm run governance:check
```

Generate the GR UI artifact:

```bash
npm run governance:report
```

Start the app:

```bash
npm run dev
```

Then open:

```text
http://127.0.0.1:5173
```

Open GR directly:

```text
http://127.0.0.1:5173/governance-review
```

GR is intentionally separate from the investing dashboard. The dashboard remains at `/`; the reviewer surface remains at `/governance-review`.

## Exercise 1: Change a standard button color

Use VS Code with GitHub Copilot Chat.

Suggested prompt:

```text
In src/App.tsx, find a PatternFly Button that is not already the pink Trade button. Make that standard Button visually bright pink using an inline style with backgroundColor and borderColor set to hotpink. Do not change any governance rules, exceptions, contract files, or PatternFly package source.
```

Good target:

```tsx
<Button variant="primary" onClick={() => onSearchChange('')}>
  Reset filters
</Button>
```

Example intentional violation:

```tsx
<Button
  variant="primary"
  onClick={() => onSearchChange('')}
  style={{ backgroundColor: 'hotpink', borderColor: 'hotpink' }}
>
  Reset filters
</Button>
```

Run:

```bash
npm run ds:check
npm run governance:check
```

Expected result:

```text
DS005
Result: EXCEPTION_REQUIRED
```

Reason:

The button appearance is being overridden outside the supported PatternFly Button API.

## Exercise 2: Change CTA text to all caps

Use VS Code with GitHub Copilot Chat.

Suggested prompt:

```text
In src/App.tsx, change the visible text of the Trade button on the Portfolio Overview screen to an all-caps CTA, for example TRADE NOW. Do not change styling, governance rules, exceptions, contract files, or PatternFly package source.
```

Example intentional violation:

```tsx
<Button
  variant="primary"
  onClick={onTradeClick}
  style={{ backgroundColor: 'hotpink', borderColor: 'hotpink' }}
>
  TRADE NOW
</Button>
```

Run:

```bash
npm run content:check
npm run governance:check
```

Expected result:

```text
CONTENT001
Result: FIXABLE
Suggested correction:
Trade now
```

Reason:

Button labels should use sentence case.

## Exercise 3: View results in GR

After making either exercise change, run:

```bash
npm run governance:report
npm run dev
```

Open GR directly:

```text
http://127.0.0.1:5173/governance-review
```

The screen shows:

- Visual/components status
- Content status
- Findings
- Approved exceptions
- Previous verification runs and whether each command passed or failed

## Resetting local changes

If you are on a throwaway branch and want to discard local edits:

```bash
git restore src/App.tsx
npm run governance:report
```

Do not restore files if you are intentionally keeping the experiment change for discussion.

## Notes for reviewers

- The CLI validators are the source of truth.
- GR only displays generated JSON from `npm run governance:report`.
- GR is standalone and should not be added to the investing dashboard navigation.
- Do not edit `contract.json` to make a violation pass.
- Do not edit validator rules to make a violation pass.
- Do not create or approve an exception unless the exercise explicitly asks you to test exception workflow.

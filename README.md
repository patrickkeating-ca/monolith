# Governance Review experiment

This project is a small proof of concept for testing how coding work and product standards can meet in one workflow.

The app is intentionally simple: it contains a mock investing dashboard, a standalone Governance Review screen, and automated checks that look for design-system and content-standard issues. The goal is not to build a real investing product. The goal is to make standards visible and testable while someone is changing code.

## What this demonstrates

Many teams have standards for design and content, but those standards often live in documents that are separate from day-to-day coding. This repo explores a different approach:

- Designers, content reviewers, and engineers define standards in human-readable documents.
- Machine-readable governance files turn some of those standards into checks.
- A developer or AI coding assistant can make a change.
- The governance checks report whether the change follows the standards.
- The standalone Governance Review screen shows the current result in a reviewer-friendly way.

## What is in the repo

- `src/`
  The mock PatternFly investing dashboard and the standalone Governance Review UI.

- `design-system-governance/`
  The machine-readable rules, exceptions, reports, and checker scripts.

- `design-system-governance.md`
  A human-readable design-system governance document.

- `policy-decisions.md`
  Notes about policy choices and governance decisions used by the experiment.

- `docs/reviewer-experiment-guide.md`
  Step-by-step instructions for running the experiment and intentionally creating standards violations.

## How to try it

Install dependencies:

```bash
npm install
```

Run the governance checks:

```bash
npm run governance:check
```

Generate the Governance Review report:

```bash
npm run governance:report
```

Start the app:

```bash
npm run dev
```

Open the dashboard:

```text
http://127.0.0.1:5173/
```

Open Governance Review:

```text
http://127.0.0.1:5173/governance-review
```

For the full guided walkthrough, use [docs/reviewer-experiment-guide.md](docs/reviewer-experiment-guide.md).

## Important idea

Governance Review does not define the standards. It only displays the generated results.

The source of truth is split between:

- Human-readable standards and policy docs
- Machine-readable governance contracts and content guidelines
- Automated checker scripts

That separation is intentional. It lets reviewers understand the standards, lets tools enforce the parts that can be checked automatically, and keeps the dashboard experience separate from the governance review experience.

## Current expected result

The current project is expected to report:

```text
Visual/components ........ PASS_WITH_APPROVED_EXCEPTIONS
Content .................. PASS
Overall: PASS_WITH_APPROVED_EXCEPTIONS
```

The approved exception is intentional. It covers the bright pink Trade button used by the proof of concept.

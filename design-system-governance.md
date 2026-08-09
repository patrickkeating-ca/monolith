# Automated Design-System Governance for AI-Assisted Frontend Development

## Executive Summary

This document describes a practical way to reduce or eliminate routine frontend/design-system review meetings by making design-system compliance **machine-checkable**.

The core idea is simple:

1. Use a mature, existing design system such as PatternFly.
2. Build applications from a starter project that already includes:
   - the design-system dependency,
   - governance rules,
   - deterministic validation,
   - CI checks,
   - exception handling.
3. Allow designers, developers, and AI coding agents to work quickly.
4. Automatically validate every change.
5. Auto-pass compliant work.
6. Auto-fix known deterministic violations where safe.
7. Escalate only genuine exceptions or unknown cases to a human governance group.

The human council no longer reviews every screen or implementation. It reviews only the small number of cases that cannot be resolved automatically.

The important architectural distinction is:

```text
Design system = what components/tokens are approved
Governance    = how compliance is proven
Starter repo  = how new teams begin
CI            = where enforcement happens automatically
Exceptions    = how intentional deviations are approved
```

A mature implementation centralizes the design system and governance tooling as versioned packages. Individual applications consume those packages and validate themselves automatically in GitHub or another CI system.

---

## Prompts to Understand or Explain the System

These are intended to be copied into ChatGPT, Microsoft Copilot, or another assistant.

### 1. Explain the whole architecture

> Explain this architecture to me in plain English: an application uses a centralized versioned design-system package and a centralized design-governance package. Every pull request runs a deterministic design-system check in CI. Compliant changes pass automatically; known violations may be auto-fixed; intentional deviations require an approved exception; unknown cases go to human review. Explain why this reduces frontend council meetings.

### 2. Explain the starter project

> Explain how a starter repository works for frontend teams. Include what `git clone`, `cd`, `npm install`, and `npm run dev` do, and explain which files come from the starter versus which dependencies are installed from npm.

### 3. Explain PatternFly and node_modules

> Explain whether `@patternfly/*` inside `node_modules` is the full local installed design-system package or just a pointer. Explain how npm, `package.json`, and `package-lock.json` control which PatternFly version the application actually runs.

### 4. Explain design-system upgrades

> Explain what happens when a centralized design system changes, for example a CTA padding changing from 10px to 11px. Explain why existing projects do not automatically change, how version upgrades work, and how Dependabot or Renovate can create controlled upgrade pull requests.

### 5. Explain the exception workflow

> Explain this design-system governance workflow using a hot-pink button as the example: developer makes the change, local validation flags it, GitHub CI blocks the PR, a design-system exception is requested, governance approves or rejects it, and CI reruns. Explain why an approved exception is not the same as ordinary compliance.

### 6. Explain the role of AI coding agents

> Explain how Codex or another AI coding agent should work with this architecture. Distinguish between agent instructions such as `AGENTS.md` or `SKILL.md` and deterministic enforcement such as TypeScript, lint rules, token checks, tests, and CI.

### 7. Explain the enterprise version

> Explain how to evolve from a single application that contains its own governance scripts into an enterprise architecture with centralized `@company/design-system` and `@company/design-governance` packages consumed by many applications.

---

# 1. Bootstrap Architecture

The bootstrap version is designed to get a new team productive quickly.

A starter repository may look like:

```text
fintech-app-template/
├── src/
├── package.json
├── package-lock.json
├── vite.config.ts
├── tsconfig.json
│
├── design-system-governance/
│   ├── AGENTS.md
│   ├── contract.json
│   ├── adapters/
│   ├── rules/
│   ├── exceptions/
│   └── reports/
│
├── .github/
│   └── workflows/
│       └── design-system-check.yml
│
└── tests/
```

A team begins with:

```bash
git clone company/fintech-app-template my-new-app
cd my-new-app
npm install
npm run dev
```

What each command does:

```text
git clone ...
    Copy the starter repository into a new local project folder.

cd my-new-app
    Move the terminal into that project.

npm install
    Read package.json/package-lock.json and install dependencies
    into node_modules.

npm run dev
    Start the project's local development server, usually Vite.
```

For example:

```text
Browser
   |
   v
http://localhost:5173
   |
   v
Local development application
```

The starter provides the **project structure and governance plumbing**. Dependencies such as PatternFly are installed from a package registry.

---

# 2. How the Design System Is Consumed

For PatternFly, the application declares dependencies such as:

```json
{
  "dependencies": {
    "@patternfly/react-core": "6.6.0"
  }
}
```

After:

```bash
npm install
```

the project contains a local installed copy:

```text
my-new-app/
└── node_modules/
    └── @patternfly/
        ├── react-core/
        ├── react-table/
        ├── react-charts/
        ├── react-icons/
        └── ...
```

This is not merely a pointer.

It is the local package code used by the application.

The centralized source is the package registry:

```text
npm registry
    |
    | npm install
    v
node_modules/@patternfly/*
    |
    v
Application
```

The application's installed version is controlled by `package.json` and the dependency lockfile.

---

# 3. Design-System Changes and Versioning

Suppose:

```text
PatternFly 6.6
CTA padding = 10px
```

PatternFly later releases:

```text
PatternFly 6.7
CTA padding = 11px
```

An existing application does **not** automatically change.

```text
Central registry
PatternFly 6.7
      |
      |
      +------ App A: 6.6 -> still 10px
      |
      +------ App B: 6.7 -> now 11px
```

App A changes only when its dependency is upgraded.

Example:

```bash
npm install @patternfly/react-core@6.7.0
```

This is desirable because design-system changes become controlled software releases rather than silent visual drift.

---

# 4. Automated Governance

The application includes a deterministic validator:

```bash
npm run ds:check
```

Typical result:

```text
DESIGN SYSTEM REVIEW

Components ................ PASS
Colors .................... PASS
Spacing ................... PASS
Component APIs ............ PASS
Overrides ................. PASS
Source integrity .......... PASS
Exceptions ................ PASS

Overall: PASS
```

The validator should use deterministic mechanisms wherever possible:

```text
TypeScript definitions
CSS/token inspection
AST/static analysis
Lint rules
Component imports
Approved API values
Exception records
Tests
```

The validator should not depend on an LLM deciding whether code "looks compliant."

---

# 5. Pull-Request Enforcement

Developers should not have to remember to run governance manually.

Local checks provide fast feedback:

```text
Developer / Designer / AI
          |
          v
      ds:check
```

But CI is authoritative:

```text
Change
  |
  v
Pull Request
  |
  v
GitHub Actions
  |
  v
npm run ds:check
  |
  +-------------------+
  |                   |
 PASS                FAIL
  |                   |
 merge          violation / exception
```

Typical policy:

```text
PASS
    -> merge allowed

FIXABLE
    -> fix automatically or request correction

EXCEPTION_REQUIRED
    -> merge blocked until approved exception exists

UNKNOWN
    -> human decision required
```

---

# 6. Example: The Hot-Pink Button

A developer changes:

```tsx
<Button
  variant="primary"
  style={{
    backgroundColor: "hotpink",
    borderColor: "hotpink"
  }}
>
  Trade
</Button>
```

The application may still compile and run.

Governance detects:

```text
DS005
PatternFly visual override

Result:
EXCEPTION_REQUIRED
```

CI blocks the pull request.

The system does **not** silently:

- modify PatternFly,
- add "pink" as a standard variant,
- weaken the rule,
- approve the exception.

Instead an exception request is created.

Example:

```text
DS-EXCEPTION-017

Project:
fintech-dashboard

Component:
Button

Area:
Portfolio Overview / Trade CTA

Rule:
DS005

Requested deviation:
Hot-pink background

Status:
REQUESTED
```

The governance group now has a small decision:

```text
Approve
Reject
Request design-system change
```

If approved:

```text
status: APPROVED
expiresAt: 2026-09-30
```

CI reruns:

```text
DS005 violation
      +
matching approved exception
      |
      v
PASS_WITH_APPROVED_EXCEPTIONS
```

This is intentionally different from ordinary `PASS`.

---

# 7. Role of the Frontend Council / FEC

The governance group should not review every implementation.

Old model:

```text
Designer
   |
Engineer
   |
Design crit
   |
Frontend council
   |
Changes
   |
Another review
   |
Merge
```

Target model:

```text
Designer + Engineer + AI
          |
          v
       Build
          |
          v
 Automated governance
      /        \
     /          \
  PASS        Exception/Unknown
   |                |
 merge              v
                 FEC review
```

The FEC's responsibilities become:

```text
1. Own the rules.
2. Approve supported design-system versions.
3. Review true exceptions.
4. Resolve UNKNOWN cases.
5. Convert repeated decisions into reusable rules.
```

The objective is not necessarily to eliminate governance.

It is to eliminate **routine governance meetings**.

---

# 8. Starter Repository vs. Centralized Enterprise Architecture

## Bootstrap model

For a proof of concept or small organization:

```text
fintech-dashboard/
├── application
├── PatternFly dependency
├── governance scripts
├── rules
├── exceptions
└── CI workflow
```

Advantages:

- easy to understand;
- easy to demo;
- minimal infrastructure;
- everything lives together.

Disadvantage:

- governance logic can diverge across projects.

---

# 9. Enterprise Mature Architecture

At enterprise scale, separate three concerns.

```text
1. STARTER
   How teams begin.

2. DESIGN SYSTEM
   Which components and tokens exist.

3. GOVERNANCE
   How compliance is validated.
```

Recommended architecture:

```text
                    CENTRAL

              Design System
          @company/design-system
                    |
                    |
            Design Governance
         @company/design-governance
                    |
          +---------+---------+
          |         |         |
          v         v         v
        App A     App B     App C
```

The company design-system package may itself wrap or extend a third-party system such as PatternFly.

Applications consume versioned packages:

```json
{
  "dependencies": {
    "@company/design-system": "4.2.0"
  },
  "devDependencies": {
    "@company/design-governance": "2.3.0"
  },
  "scripts": {
    "ds:check": "design-governance check",
    "ds:inspect": "design-governance inspect"
  }
}
```

This allows governance rules to improve centrally.

Instead of copying a validator into 40 repositories:

```text
Update governance package
         |
         v
@company/design-governance 2.4
         |
   +-----+-----+
   |     |     |
 App A App B App C
```

---

# 10. Centralized Design-System Upgrade Flow

When the design system changes:

```text
New design-system release
          |
          v
Design-system/FEC team validates it once
          |
          v
Approved version policy updated
          |
          v
Automated dependency PRs
          |
          v
Each project runs:
  ds:check
  tests
  visual regression
          |
          v
Merge
```

Example:

```text
PR: Upgrade design system 4.1 -> 4.2

Changes:
- CTA padding 10px -> 11px
- 2 deprecated props
- 4 token changes

ds:check ........ PASS
tests ........... PASS
visual tests .... PASS
```

Tools such as Dependabot or Renovate can automate dependency update pull requests.

---

# 11. Version Policy

Governance can enforce an approved range.

Example:

```text
Installed:
PatternFly 6.6.0

Approved minimum:
PatternFly 6.7.0
```

Validator output:

```text
DS010 — Design-system version outdated

Installed: 6.6.0
Required: >=6.7.0 <7.0.0

Result:
UPDATE_REQUIRED
```

This prevents teams from drifting indefinitely onto old versions.

---

# 12. AI Coding Agents

AI agents such as Codex should receive instructions describing how to work with the system.

Example responsibilities:

```text
Use existing design-system components.
Do not invent variants.
Do not modify design-system source.
Do not weaken governance rules.
Do not automatically approve exceptions.
Use UNKNOWN instead of guessing.
```

These instructions may live in:

```text
AGENTS.md
SKILL.md
```

But instructions are not enforcement.

The important distinction is:

```text
AGENTS.md / SKILL.md
        |
        v
"How the agent should behave"

TypeScript / lint / ds:check / CI
        |
        v
"What the repository will actually permit"
```

The second layer is authoritative.

---

# 13. Governance Result Model

Recommended result states:

```text
PASS

The implementation is demonstrably compliant.
```

```text
FIXABLE

A deterministic violation exists and there is
an unambiguous correction.
```

```text
EXCEPTION_REQUIRED

The requested behavior intentionally falls
outside the approved system.
```

```text
UNKNOWN

The system cannot determine compliance reliably.
Human judgment is required.
```

```text
PASS_WITH_APPROVED_EXCEPTIONS

The implementation contains a known deviation,
but a matching active human-approved exception exists.
```

Never treat `UNKNOWN` as `PASS`.

Never treat an approved exception as ordinary compliance.

---

# 14. Suggested Ownership Model

```text
Application team owns:

src/
features/
business logic/
domain components/
tests/
```

```text
Design-system/governance team owns:

design-system package
governance package
rules
exception schema
version policy
CI policy
```

If governance files exist inside the application repository, use repository protections such as `CODEOWNERS`.

Example:

```text
/design-system-governance/   @frontend-governance
```

This prevents a product team from weakening the validator simply to make a pull request pass.

---

# 15. Target End State

The enterprise system should behave like:

```text
Projects scanned:               34
Pull requests checked:         127

Automatically compliant:       118
Automatically corrected:         5

Human decisions required:        4
```

The governance dashboard shows only:

```text
#421 fintech-dashboard
     Pink Trade CTA

#880 account-opening
     Unknown modal composition

#192 advisor-console
     New table interaction

#713 mobile-investing
     Requested spacing exception
```

The governance group reviews four decisions, not 127 implementations.

---

# Glossary

**AGENTS.md**  
Repository instructions for AI coding agents. Useful for defining expected behavior, but not a substitute for technical enforcement.

**CI / Continuous Integration**  
Automated checks that run when code changes, typically on a pull request. Examples include tests, linting, builds, and `ds:check`.

**Codex**  
An AI coding agent that can inspect, modify, build, and test a software repository.

**Component**  
A reusable UI building block such as Button, Card, Table, Modal, or Input.

**Design System**  
A versioned collection of components, tokens, patterns, accessibility requirements, and usage guidance.

**Design Token**  
A named design value such as color, spacing, typography, radius, or shadow. Example: `--pf-t--global--spacer--md`.

**Design-System Contract**  
A normalized machine-readable description of components, tokens, rules, and allowed behaviors used by governance tooling.

**Deterministic Validation**  
A check that produces the same answer from the same code without relying on subjective AI interpretation.

**Exception**  
A documented, intentional deviation from the design system.

**FEC / Frontend Council**  
A human governance group responsible for frontend standards, design-system decisions, and exceptions.

**Git**  
Version-control software used to track source-code changes.

**GitHub Actions**  
GitHub's CI automation system.

**npm**  
The Node.js package manager and associated package ecosystem.

**node_modules**  
The local directory containing installed JavaScript/TypeScript dependencies for a project.

**package.json**  
A project's dependency and script manifest.

**package-lock.json**  
The lockfile that records the exact dependency tree installed for reproducible builds.

**PatternFly**  
An open-source enterprise design system with React components, design tokens, accessibility guidance, and related tooling.

**Pull Request / PR**  
A proposed set of source-code changes submitted for automated checks and review before merging.

**Renovate / Dependabot**  
Tools that automatically create pull requests when dependency updates are available.

**SKILL.md**  
A structured instruction file that can teach an AI agent how to perform a task or comply with a workflow. It should complement, not replace, deterministic enforcement.

**Starter Repository / Template**  
A preconfigured project teams copy when beginning a new application.

**Vite**  
A frontend build and development tool commonly used with React.

---

# Appendix A — Minimal Bootstrap Commands

```bash
git clone company/fintech-app-template my-new-app
cd my-new-app
npm install
npm run dev
```

Validation:

```bash
npm run ds:inspect
npm run ds:check
npm test
npm run lint
```

---

# Appendix B — Recommended CI Flow

```text
git push
   |
   v
Pull Request
   |
   v
+-----------------------------+
| GitHub Actions              |
|                             |
| npm install / npm ci        |
| npm run lint                |
| npm test                    |
| npm run ds:check            |
+-----------------------------+
   |
   +-------------+--------------------+
   |             |                    |
 PASS         FIXABLE          EXCEPTION/UNKNOWN
   |             |                    |
 merge       correct code         human decision
```

---

# Appendix C — Recommended Evolution

```text
PHASE 1
One governed application

        |
        v

PHASE 2
Reusable starter repository

        |
        v

PHASE 3
Central governance package

        |
        v

PHASE 4
Central company design-system package

        |
        v

PHASE 5
Automated dependency upgrades +
central exception registry +
governance dashboard
```

---

# Appendix D — Architectural Principle

The most important principle is:

```text
Figma, Codex, Copilot, or any other creation tool
should be an adapter/client of the governance system,
not the authority that determines compliance.
```

A durable enterprise implementation should be able to run its complete compliance check from a source-code checkout without requiring a designer, an AI model, or a live Figma session.


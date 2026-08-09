# Policy Decisions: Prototype Freedom and Production Design-System Governance

## Executive Summary

Design-system governance should apply primarily to **code entering development and production**, not to exploratory prototypes.

The policy is:

> **Prototype freely; govern what ships.**

Designers may explore in Figma, Figma Make, code prototypes, or other tools without triggering formal frontend governance review.

The authoritative control point is the production code path:

```text
Prototype / Design
      |
      v
Development implementation
      |
      v
Pull Request / CI
      |
      v
Automated design-system validation
      |
      +----------------------+----------------------+
      |                      |                      |
     PASS                 FIXABLE          EXCEPTION / UNKNOWN
      |                      |                      |
    Merge                 Correct              Human decision
```

A compliant implementation does not require FEC review.

A non-compliant implementation is automatically blocked or corrected.

Only intentional exceptions or genuinely unresolved design-system questions require human governance.

---

# 1. Policy Decision

## Prototype Review Is Not a Mandatory Governance Gate

A prototype is an exploratory artifact.

It may be:

- a Figma file;
- a Figma Make prototype;
- a coded prototype;
- a wireframe;
- a visual concept;
- a throwaway proof of concept.

The prototype may follow the production design system precisely, partially, or not at all.

Formal design-system governance is not required merely because the prototype exists.

This avoids introducing process around exploratory work that may never ship.

---

# 2. Production Code Is the Enforcement Boundary

The authoritative design-system check occurs when implementation code enters the development workflow.

Recommended control point:

```text
Developer / AI agent
        |
        v
Source-code change
        |
        v
Pull Request
        |
        v
CI
        |
        v
npm run ds:check
```

CI is authoritative because:

- it runs consistently;
- it does not depend on someone remembering to review;
- it evaluates the code that will actually ship;
- it applies equally to code produced by humans or AI;
- it can block merge automatically.

---

# 3. Compliant Work Requires No FEC Review

If the implementation passes:

```text
DESIGN SYSTEM REVIEW

Overall: PASS
```

then no additional design-system council approval is required.

The machine result is the routine approval.

Policy:

> **PASS means no FEC involvement.**

This is one of the primary mechanisms for reducing recurring frontend review meetings.

---

# 4. Designer Is Compliant, Developer Deviates

Example:

The designer specifies a standard PatternFly primary button.

```text
DESIGN

PatternFly Button
variant = primary
```

A developer later adds:

```tsx
<Button
  variant="primary"
  style={{ backgroundColor: "hotpink" }}
>
  Trade
</Button>
```

The developer does not need to attend a scheduled FEC review.

Instead:

```text
Developer change
      |
      v
Pull Request
      |
      v
ds:check
      |
      v
DS005
EXCEPTION_REQUIRED
      |
      v
Merge blocked
```

The developer can:

```text
Option 1
Remove the deviation
      |
      v
PASS
      |
      v
Merge


Option 2
Keep the deviation intentionally
      |
      v
Request exception
      |
      v
Human governance decision
```

The FEC becomes involved only in Option 2.

---

# 5. Designer Creates a Non-Compliant Prototype

Example:

A designer creates a hot-pink CTA in Figma Make.

At prototype time:

```text
Figma Make
    |
    v
Hot-pink CTA
```

No formal exception is required simply because the design exists.

If early design-system feedback is available, the system may provide an advisory warning:

```text
ADVISORY

This treatment is outside the approved production
design system.

If implemented in production, an exception will
be required.
```

This is useful feedback, but it is not a production governance decision.

The authoritative decision happens when the treatment is implemented:

```text
Prototype
   |
   v
Production implementation
   |
   v
CI validation
   |
   v
EXCEPTION_REQUIRED
```

---

# 6. Advisory vs. Authoritative Validation

## Design-Time Validation

Design-time validation should be advisory.

Possible environments:

- Figma;
- Figma Make;
- design plugins;
- prototype tooling;
- AI design assistants.

Example:

```text
WARNING

Requested Button treatment is not represented
by an approved design-system variant.

Production implementation may require an exception.
```

Purpose:

- give designers early feedback;
- prevent surprises during development;
- encourage use of approved patterns;
- preserve exploration.

It should generally not block exploratory work.

---

## Production-Time Validation

Production validation is authoritative.

Possible mechanisms:

- TypeScript;
- ESLint;
- design-system validator;
- token validation;
- visual regression;
- automated accessibility tests;
- GitHub Actions or equivalent CI.

Example:

```text
DS005

PatternFly Button appearance overridden outside
supported API.

Result:
EXCEPTION_REQUIRED

Merge:
BLOCKED
```

---

# 7. Role of the FEC

The FEC should not function as a routine review gate.

Its role changes from:

```text
REVIEW EVERYTHING
```

to:

```text
DECIDE EXCEPTIONS AND POLICY
```

Recommended responsibilities:

1. Approve or reject intentional design-system exceptions.
2. Resolve UNKNOWN cases.
3. Approve design-system version changes.
4. Add or revise governance rules.
5. Convert repeated exceptions into deliberate system decisions.
6. Retire unnecessary rules or components.

The FEC does not need to review:

- ordinary compliant screens;
- normal component usage;
- standard design-system implementations;
- every pull request;
- every prototype.

---

# 8. Governance Decision Flow

```text
Implementation
     |
     v
Automated validation
     |
     +------------------------------+
     |                              |
    PASS                           FAIL
     |                              |
     v                              v
   Merge                    Can machine fix?
                                  |
                         +--------+--------+
                         |                 |
                        YES               NO
                         |                 |
                         v                 v
                      FIXABLE      Intentional deviation?
                         |                 |
                         v           +-----+-----+
                      Correct       |           |
                                    NO         YES
                                    |           |
                                    v           v
                                 UNKNOWN     EXCEPTION
                                    |           |
                                    +-----+-----+
                                          |
                                          v
                                         FEC
```

---

# 9. Core Policy Statements

## Policy 1

> Prototypes do not require formal design-system approval merely because they exist.

## Policy 2

> Production-bound implementation must pass automated design-system validation.

## Policy 3

> A successful automated compliance check is sufficient for routine design-system approval.

## Policy 4

> No exception request means no FEC involvement.

## Policy 5

> Intentional deviations require explicit human approval before merge.

## Policy 6

> UNKNOWN is not equivalent to PASS.

## Policy 7

> Approved exceptions remain visible as exceptions and are not reclassified as normal compliance.

## Policy 8

> Design tools are advisory clients of the governance system; production CI is the authoritative enforcement point.

---

# 10. Tool Independence

This model should not depend on Figma.

Design work may originate in:

```text
Figma
Figma Make
Sketch
coded prototype
whiteboard
screenshot
AI-generated prototype
no prototype
```

Production governance remains:

```text
Source repository
      |
      v
CI
      |
      v
Design-system contract
      |
      v
PASS / FIXABLE / EXCEPTION / UNKNOWN
```

Therefore:

> **The artifact that ships is governed, regardless of the tool used to create the idea.**

---

# 11. Recommended Enterprise Principle

The durable enterprise architecture should separate:

```text
CREATION

Figma / Figma Make / AI / developer
          |
          v
        ideas


ENFORCEMENT

Git repository
      |
      v
CI
      |
      v
Design-system validator
      |
      v
Production decision
```

This preserves creative freedom while preventing implementation drift.

---

# 12. Target Operating Model

A mature organization should aim for:

```text
100 implementation changes
          |
          v
automated governance
          |
    +-----+-------------------+
    |                         |
   96 PASS                   4 unresolved
    |                         |
   merge                      v
                        governance queue
                              |
                        exception/unknown
```

The human council handles four decisions, not one hundred implementations.

---

# 13. Summary

The recommended policy is:

```text
Explore freely.
Implement normally.
Validate automatically.
Fix deterministic violations automatically.
Escalate only intentional exceptions or unknowns.
```

Or, more simply:

> **Prototype freely; govern what ships.**

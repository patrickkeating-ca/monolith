# Cost model: the pink CTA

This note uses a small design change, making one call-to-action button pink, to show the hidden cost of a design-system exception.

The point is not that pink is good or bad. The point is that a small visual change can become expensive when standards, prototypes, review, and implementation are handled as separate workflows.

## The scenario

A team decides to make one CTA visually distinct by changing it to bright pink.

In code, the change may be tiny:

```tsx
style={{ backgroundColor: 'hotpink', borderColor: 'hotpink' }}
```

If that color is not part of the approved design-system pattern, the real cost is not the CSS. The real cost is the work needed to justify, review, approve, document, and later revisit the exception.

## Estimated cost

### Direct implementation

- Developer makes the change: 5-15 minutes
- Developer runs local checks: 10-20 minutes
- Commit, push, and PR mechanics: 5-15 minutes

Estimated subtotal: 20-50 minutes

### Design and review

- Designer updates the prototype: 15-45 minutes
- Designer explains or annotates the intent: 10-30 minutes
- Developer translates the prototype into code: 10-20 minutes
- Reviewer asks why the design-system standard was bypassed: 10-30 minutes
- Follow-up discussion: 15-60 minutes

Estimated subtotal: 60-185 minutes

### Governance

- Exception is written or updated: 10-30 minutes
- Exception is reviewed and approved: 10-30 minutes
- Governance report is regenerated and checked: 5-15 minutes
- Exception is revisited later when it expires or when standards change: 15-45 minutes

Estimated subtotal: 40-120 minutes

## Total cost

One small CTA exception can reasonably cost:

```text
Low estimate:    2 hours
Medium estimate: 3-4 hours
High estimate:   5+ hours
```

At an estimated loaded cost of `$100/hour`, that is roughly:

```text
Low estimate:    $200
Medium estimate: $300-$400
High estimate:   $500+
```

The numbers are illustrative, not universal. The pattern is the important part: the work around the change can easily cost more than the change itself.

## Why this matters

Many teams ask designers to update a prototype and then ask developers to recreate that work in code.

That creates duplicated effort:

- The prototype expresses intent.
- The code is what actually ships.
- Reviewers must compare the two.
- Standards are often checked after the fact.

When those workflows are disconnected, a small exception can become a meeting, a comment thread, a manual review, and a future maintenance task.

## What this experiment is testing

This repo tests whether standards can move closer to the implementation workflow.

The goal is not to remove designers from the process. The goal is to reduce translation work and make standards visible where code changes happen.

In this model:

- Human-readable standards explain the rule.
- Machine-readable governance files enforce the rule.
- The code change is checked automatically.
- Governance Review shows the result.
- Exceptions are explicit, documented, and time-bound.

The practical question is:

> Can a project make standards clear enough that a developer or coding agent can follow them without requiring every small decision to be reinterpreted from a prototype?

If yes, designers can spend more time defining reusable standards and reviewing meaningful product decisions, and less time redrawing details that must still be implemented somewhere else.

# Design System Governance Instructions

PatternFly remains the authoritative design system for this project.

1. Always prefer an existing PatternFly component over creating a local equivalent.
2. Do not invent PatternFly component variants.
3. Do not modify PatternFly package source.
4. Do not silently use arbitrary colors or visual overrides to achieve a requested appearance.
5. Do not alter `contract.json` merely to make an implementation pass validation.
6. If a request conflicts with the known design system, identify the conflict and suggest the closest compliant alternative.
7. If the requester explicitly wants the deviation, classify it as `EXCEPTION_REQUIRED`.
8. Never approve or create a design-system exception without explicit human instruction.
9. If the system cannot determine whether something is allowed, classify it as `UNKNOWN` rather than guessing.
10. Normal compliant implementation changes may be made autonomously.

Compliance result types:

- `PASS`: The implementation is demonstrably compliant.
- `FIXABLE`: The implementation violates a known deterministic rule and an unambiguous correction exists.
- `EXCEPTION_REQUIRED`: The implementation intentionally requests something outside the design system.
- `UNKNOWN`: The available design-system information is insufficient to determine compliance.

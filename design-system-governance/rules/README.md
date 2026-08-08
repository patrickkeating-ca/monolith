# Deterministic Validator Rules

`npm run ds:check` runs the Phase 3 PatternFly governance validator.

Exit codes:

- `0`: `PASS` or `PASS_WITH_APPROVED_EXCEPTIONS`
- `1`: `FIXABLE` deterministic violation or `UNKNOWN`
- `2`: `EXCEPTION_REQUIRED`
- `3`: validator/internal failure reserved for future use

For this proof of concept, `UNKNOWN` is explicit and returns exit code `1`; it is not treated as compliance.

# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches and the change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra. The spec files the change affects are updated in the same change, and `docs/spec.md` still matches them.
- **Follows STANDARDS.md:** the change follows `docs/STANDARDS.md`. Name the guideline each finding breaks.
- **Not in the spec:** flag any code whose behavior `docs/spec.md` and the area files in `docs/specs/` don't describe. Either the spec is updated to describe it, or the code goes.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
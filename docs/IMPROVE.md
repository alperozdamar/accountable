# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

0. Check that the review's Important findings are fixed (`git status`, `git diff main --stat`). If not, stop and say so: there is nothing reliable to learn from yet.
1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. Only for a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date, such as stale lines in `docs/STATUS.md` or a rule a tool now enforces.
4. Report what you changed and what you chose not to, so the person can judge it. Improve this file, so that the next round makes a better change. Keep this as the last step.

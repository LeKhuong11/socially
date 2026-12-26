---
name: kl-fix
description: Handle a fix request - review findings, pull request comments, a bug report, a failing test, or a CI failure. Verifies each request against the code, proves the root cause before changing anything, fixes it with a regression test, and re-verifies.
user-invocable: true
category: workflow
---

# Fix

Step 5 of the flow: brainstorm -> plan -> implement -> review -> **fix** -> git.

## Language
- Talk to the user in Vietnamese: questions, progress updates, reports, plans, and review findings.
- Write code, identifiers, code comments, commit messages, and PR titles in English.

## Input

- **A. Feedback:** a `kl-review` report, PR comments (`gh pr view <n> --comments`,
  `gh api repos/{owner}/{repo}/pulls/<n>/comments`), or the user's review notes.
- **B. Failure:** a bug report, an error message or log, a failing test, or a
  failing CI run (`gh run view <id> --log-failed`).

## A. Feedback

1. List every item. For each, read the code it points at.
2. Decide per item:
   - **Valid:** the problem is real -> fix it.
   - **Invalid:** the code is already correct, or the suggestion would break
     something -> do not change the code; write the reason with evidence
     (`file:line`, test, or docs).
   - **Unclear:** ask the user or reviewer one specific question.
   Do not agree just to be agreeable, and do not change code you have not
   verified is wrong.
3. Fix in order: blocker, should-fix, nit. Keep each fix minimal.
4. If a finding conflicts with a decision the user made, show the decision, the
   concern, and the options, and wait for the user.

## B. Failure

1. **Reproduce.** Run the failing test or command and capture the exact error.
   If it does not reproduce, collect more data (logs, inputs, environment)
   instead of guessing.
2. **Find the root cause.** Read the stack trace, check recent changes
   (`git log -p`), and test one hypothesis at a time. Give hard cases to the
   `kl-debugger` agent. Do not fix the symptom.
3. **Write a regression test** that fails because of the bug.
4. **Fix the cause** with the smallest change, then run the regression test and
   the related suite.
5. **Stop after three failed fix attempts.** Report what you tried and what you
   learned, and ask how to proceed. A fourth guess is not a plan.

## Verify

Run the tests, lint, and type check for everything you touched. All must pass
before you report done.

## Output

```markdown
## Fix report
| # | Item | Decision | Change | Evidence |
|---|------|----------|--------|----------|
| 1 | path:line - problem | fixed / rejected / asked | what changed | test or reason |

Checks run:
- `command` -> result
Remaining:
- anything not fixed and why
```

For PR comments, offer to post the replies; post only when the user agrees.

## Next step

- Many or risky fixes -> `kl-review` again.
- Otherwise -> `kl-git`.

## Rules

- Do not rewrite unrelated code while fixing.
- Do not disable, skip, or loosen tests to get green.
- Do not commit here; that is `kl-git`.

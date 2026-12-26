---
name: kl-review
description: Review uncommitted changes, a commit, a branch, or a pull request for spec compliance, correctness, security, simplicity, and tests. Reports only evidenced findings with file:line and severity. Use after kl-implement and before kl-git.
user-invocable: true
category: workflow
---

# Review

Step 4 of the flow: brainstorm -> plan -> implement -> **review** -> fix -> git.

## Language
- Talk to the user in Vietnamese: questions, progress updates, reports, plans, and review findings.
- Write code, identifiers, code comments, commit messages, and PR titles in English.

## Input

One of:
- nothing: review `git diff` plus `git diff --staged`;
- a commit: `git show <sha>`;
- a branch: `git diff <base>...<branch>`;
- a pull request: `gh pr diff <number>` and `gh pr view <number>`.

Also read the plan or task the change implements, when there is one.

## Steps

1. **Collect the diff** and list the changed files. For a large diff, review
   file by file, starting with the riskiest (auth, payments, data, migrations).
2. **Pass 1 - spec.** Does the change do what the plan or request asked? Note
   anything missing, extra, or different.
3. **Pass 2 - quality.** For each file, read enough surrounding code to judge:
   - Correctness: logic, edge cases (empty, null, zero, large, concurrent),
     error handling, callers that break.
   - Security: input validation, SQL and command injection, XSS, auth and
     permission checks, secrets in code or logs, unsafe file paths.
   - Data: migrations are reversible or safe, no unbounded queries, no N+1.
   - Simplicity: duplicated logic, needless abstraction, unclear names, dead code.
   - Tests: new behavior is tested; tests assert real outcomes.
   - Stack: apply the review checklist of the matching stack skill.
4. **Run checks** that are cheap: tests for touched areas, lint, type check.
5. **Filter.** Keep a finding only if you can name the file, the line, and a
   concrete scenario where it goes wrong. Drop style preferences that the
   project's linter does not enforce.

For a large or risky change, give the diff to the `kl-reviewer` agent and merge
its findings with yours.

## Severity

- `blocker`: wrong behavior, data loss, security hole, or the spec is not met.
- `should-fix`: real risk or a clear maintenance cost.
- `nit`: optional polish.

## Output

In chat for a small change; otherwise
`plans/{plan-dir}/reports/review-{yymmdd-hhmm}.md`:

```markdown
# Review: <scope>
Verdict: APPROVE | CHANGES_REQUESTED

| # | Severity | Location | Problem and scenario | Suggested fix |

Checks run:
- `command` -> result
```

## Next step

- Findings to address -> `kl-fix` with the review report.
- Approved -> `kl-git`.

## Rules

- Do not edit code during review.
- Be direct and specific. No praise padding, no vague "consider improving".
- Respect decisions recorded in the plan; question them only with new evidence.

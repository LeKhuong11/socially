---
name: kl-implement
description: Execute a plan task by task. The main model coordinates, hands light tasks to the cheaper kl-worker agent, checks every task with kl-reviewer, and verifies the result. Use with an accepted plan, or directly for a small clear change.
user-invocable: true
category: workflow
---

# Implement

Step 3 of the flow: brainstorm -> plan -> **implement** -> review -> fix -> git.

## Language
- Talk to the user in Vietnamese: questions, progress updates, reports, plans, and review findings.
- Write code, identifiers, code comments, commit messages, and PR titles in English.

## Input

- A plan path: `plans/{yymmdd-hhmm}-{slug}/plan.md`.
- Or a small clear change: three files or fewer and no design choice. Anything
  larger without a plan goes back to `kl-plan`.

## Roles

- **Controller** (you, the main model): reads the plan, delegates, reviews
  results, integrates, and owns the final state.
- **`kl-worker`** (cheaper model): implements one `light` task.
- **`kl-reviewer`**: checks a finished task against its spec and for quality.

If the runtime cannot start agents, do every task yourself in the same order,
with the same verification.

## Steps

1. **Load the plan.** Read `plan.md` and the phase files. Skip tasks already
   marked done. Check the plan still matches the code; if not, update the plan
   first and tell the user.
2. **Pick a batch.** Take the next tasks whose dependencies are done. Tasks run
   in parallel only when their "Modify" files do not overlap; otherwise run them
   one after another.
3. **Run each task.**
   - `light` -> start `kl-worker` with this prompt:
     ```text
     Task: <goal>
     Read: <files>
     Modify (only these): <files>
     Steps: <steps from the plan>
     Verify: <command> -> <expected>
     Constraints: follow existing patterns; no new dependencies; do not commit.
     End with: Status / Summary / Files changed / Verify / Concerns.
     ```
   - `standard` -> do it yourself, or give it to `kl-worker` only when the plan
     steps leave no decision open.
4. **Handle the worker's status.**
   - `DONE`: go to review.
   - `DONE_WITH_CONCERNS`: read the concerns, decide, then review.
   - `NEEDS_CONTEXT` / `BLOCKED`: add the missing context or split the task.
     Never resend the same prompt unchanged.
5. **Review each task.** Start `kl-reviewer` with the task text and the diff of
   that task. On `CHANGES_REQUESTED`, send the findings back to the same worker
   once. If it still fails, fix it yourself.
6. **Mark progress.** Tick the task in its phase file and update phase and plan
   status as they complete.
7. **Verify the whole change.** Run the project's tests, lint, type check, and
   build for what changed. Fix regressions you caused. Never weaken a test to
   make it pass.
8. **Report** to the user: what changed (files), verification results, anything
   not done or not verified.

## Test first

When the project has a test setup, new behavior gets a test that fails before
the change and passes after it (red -> green -> refactor). Bug fixes get a test
that reproduces the bug.

## Writing code

- Read the surrounding code and copy its style, naming, and helpers.
- Prefer the plain solution a teammate understands on first read.
- No speculative options, abstractions, or dependencies.
- Load the matching stack skill (`kl-php-laravel`, `kl-react`, `kl-vue`,
  `kl-nodejs`, `kl-rust`, `kl-bash`, `kl-docker`, `kl-linux`, `kl-databases`,
  `kl-ui-styling`, `kl-web-testing`) before writing code in that stack.

## Next step

`kl-review` on the finished change.

## Rules

- Stop and ask when the plan conflicts with a user decision or needs a
  destructive action (dropping data, deleting files outside the plan).
- Track any dev server or watcher you start and stop it when done.
- Do not commit, push, or open a pull request here; that is `kl-git`.

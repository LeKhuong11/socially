---
name: kl-plan
description: Turn an agreed outcome into a phased plan of small, verifiable tasks with exact files, steps, verify commands, and a light/standard tier for delegation. Use after kl-brainstorm or when a clear request touches several files or modules.
user-invocable: true
category: workflow
---

# Plan

Step 2 of the flow: brainstorm -> **plan** -> implement -> review -> fix -> git.

## Language
- Talk to the user in Vietnamese: questions, progress updates, reports, plans, and review findings.
- Write code, identifiers, code comments, commit messages, and PR titles in English.

## Input

A brainstorm report, or a clear request with known acceptance criteria. If the
outcome or acceptance criteria are missing, ask for them or run `kl-brainstorm`.

## Steps

1. **Gather context.** Read the files the work will touch, their tests, and
   similar code to copy (use `kl-explorer` for a wide search). Find the exact
   test, lint, and build commands.
2. **Split into phases.** A phase is a coherent piece that can be verified on
   its own (for example: database, API, UI, docs). Order phases by dependency.
3. **Split phases into tasks.** Each task is 2-15 minutes of focused work and
   contains:
   - **Goal:** one sentence.
   - **Read:** files needed for context.
   - **Modify:** exact files to create or change.
   - **Steps:** concrete actions, including the test to write first when the
     project has tests. Include short code sketches when they remove ambiguity.
   - **Verify:** the command that proves the task works and its expected result.
   - **Tier:** `light` or `standard` (see below).
4. **Mark parallel work.** Tasks in the same batch must not modify the same
   file. Note the batch number on each task.
5. **Self-check.** Every acceptance criterion maps to at least one task or
   verify command. No task says "handle edge cases" or "add tests" without
   naming them.
6. **Show the user** the phase list and ask for approval before implementing.

## Tiers

- `light`: mechanical and fully specified, few files, no design choice (add a
  field, write a CRUD endpoint following an existing one, add tests for given
  cases, rename, update docs). Safe for the cheaper `kl-worker` agent.
- `standard`: needs judgment (new architecture, cross-module change, security,
  data migration, performance, unclear existing code). Done by the main model,
  or given to `kl-worker` only after the steps remove every decision.

## Output

```text
plans/{yymmdd-hhmm}-{slug}/
├── plan.md
└── phase-NN-{name}.md
```

`plan.md`:

```markdown
---
title: <title>
status: pending
created: <yyyy-mm-dd>
---
# Plan: <title>

Contract: link to the brainstorm report, or the outcome and acceptance criteria.

## Phases
| # | Phase | Status | Depends on | Files |

## Acceptance criteria
## Risks and rollback
```

`phase-NN-{name}.md`:

```markdown
# Phase NN: <name>
Status: pending

## Task NN.1: <goal>
- Tier: light | Batch: 1
- Read: path
- Modify: path
- Steps:
  1. ...
- Verify: `command` -> expected result
- [ ] Done
```

## Next step

`kl-implement plans/{yymmdd-hhmm}-{slug}/plan.md`

## Rules

- Plans describe what to do, not essays. Keep each phase file short.
- Use real paths and real commands from the project; never invent them.
- Do not put plan IDs or phase numbers in code, test names, or commit messages.

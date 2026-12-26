---
name: kl-web-testing
description: Testing strategy and patterns for web apps - unit and integration tests, API tests, and end-to-end tests with Playwright, plus fixing flaky tests. Use when adding tests for a feature, setting up E2E, or debugging unstable tests.
user-invocable: true
category: stack
---

# Web testing

## Detect first

- Which runners exist (Vitest, Jest, PHPUnit/Pest, Playwright, Cypress)? Read
  `package.json` / `composer.json` scripts and the CI config.
- Copy the structure, helpers, and fixtures of existing tests.

## What to test where

| Level | Use for | Tools |
|---|---|---|
| Unit | Pure logic, utilities, validation | Vitest, Jest, Pest, `cargo test` |
| Integration | API endpoints with a real database, components with mocked network | supertest, Laravel feature tests, Testing Library + MSW |
| End-to-end | A few critical user journeys (sign in, checkout, core CRUD) | Playwright |

Most tests should be unit and integration; keep E2E to the journeys that would
hurt most if broken.

## Writing good tests

- One behavior per test; name it by the behavior
  (`it("rejects an expired token")`).
- Arrange, act, assert. Assert on outcomes the user or caller sees, not on
  internal calls.
- Test the edges: empty, invalid, unauthorized, not found, duplicate, limits.
- Each test sets up its own data and does not depend on test order.
- Mock only what you do not own (external APIs, time, randomness).

## Playwright end-to-end

```ts
import { test, expect } from "@playwright/test";

test("user can sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("user@example.test");
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
```

- Locate by role, label, or text; use `data-testid` only as a last resort.
- Rely on auto-waiting assertions (`toBeVisible`, `toHaveURL`); never
  `waitForTimeout`.
- Seed data through the API or database, not through the UI; reuse auth state
  with `storageState`.
- Run `npx playwright test`; debug with `--ui` or `--trace on`.

## Flaky tests

Common causes: fixed sleeps, shared data between tests, real time or random
values, animations, network calls to real services, test order dependence.
Fix the cause; do not add retries to hide it.

## Review checklist

- [ ] New behavior and bug fixes have tests that fail without the change.
- [ ] Tests are independent and deterministic.
- [ ] No sleeps; no real external services.
- [ ] E2E tests use accessible locators.
- [ ] Test data uses fake values, never real credentials or personal data.

## References

Read only the file that matches the current work.

- `references/naming-and-structure.md` — read when adding a test file, choosing a folder, or naming a test.
- `references/unit-integration-testing.md` — read when writing unit or integration tests, configuring Vitest, or testing components.
- `references/api-testing.md` — read when testing REST or GraphQL endpoints, auth and validation cases, or contracts.
- `references/e2e-testing-playwright.md` — read when adding or debugging a Playwright test, auth state, or CI sharding.
- `references/test-flakiness-mitigation.md` — read when a test fails intermittently or before adding a retry or wait.
- `references/mocking-and-fixtures.md` — read when mocking the network, faking time, or creating test data and fixtures.

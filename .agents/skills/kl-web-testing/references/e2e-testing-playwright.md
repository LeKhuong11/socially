# E2E Testing with Playwright (1.6x)

The project's existing Playwright config, fixtures, and page objects win. Reuse them.

Read this when: adding or debugging a Playwright test, setting up authentication state, configuring CI, or choosing locators.

## When to use E2E

- **Keep E2E for critical journeys.** Sign in, checkout, core create/edit/delete; things that would hurt most if broken.
- **Test lower-level behavior lower.** Validation rules and edge cases belong in unit and API tests, which are faster and less flaky.
- **Test what the user sees.** Navigate, interact, and assert on visible results.
- **Test against a running local or preview instance**, never production data.

## Setup

```bash
npm init playwright@latest
npx playwright install
```

- **Set `baseURL` in the config** so tests call `page.goto('/login')`.
- **Start the app from the config** with `webServer` so `npx playwright test` works from a clean checkout.
- **Install browsers in CI** with `npx playwright install --with-deps` (or use the official container image).

## Test Structure

```typescript
import { test, expect } from '@playwright/test';

test.describe('User Login', () => {
  test('should login successfully', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('user@example.com');
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: 'Login' }).click();
    await expect(page).toHaveURL('/dashboard');
  });
});
```

- **Each test is independent.** Playwright gives every test a fresh browser context, so cookies and storage do not leak.
- **Use `test.step`** to label long journeys so the report shows where it failed.
- **Use `test.beforeEach` for navigation**, not for data that other tests could share.

## Selector Priority (Accessibility-First)

1. `getByRole('button', { name: 'Submit' })` - Most preferred
2. `getByLabel('Email')` - Form fields
3. `getByPlaceholder('Search')` - Inputs
4. `getByText('Welcome')` - Static text
5. `getByTestId('submit-btn')` - Last resort

- **Locators are lazy and auto-retrying.** Create them freely; they re-resolve on every action.
- **Scope with `locator.filter` or a parent locator** when several elements match.
- **Avoid CSS and XPath chains tied to layout.** They break on markup changes that users never notice.
- **Strict mode is a feature.** An error about several matches means the locator is ambiguous; narrow it instead of using `.first()`.

## Assertions

- **Use web-first assertions.** `await expect(locator).toBeVisible()`, `toHaveText`, `toHaveURL`, `toHaveCount` retry until the timeout.
- **Do not assert on a value you read once.** `expect(await locator.textContent())` does not retry; use `expect(locator).toHaveText(...)`.
- **Use `expect.soft`** to collect several failures in one run when checks are independent.
- **Avoid `waitForTimeout`.** Wait for a condition: a response, a visible element, a URL.

## Advanced Fixtures

### Sign-in setup project

```typescript
// tests/auth.setup.ts
import { test as setup } from '@playwright/test';

setup('sign in', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByLabel('Password').fill('test-password');
  await page.getByRole('button', { name: 'Login' }).click();
  await page.waitForURL('/dashboard');
  await page.context().storageState({ path: 'playwright/.auth/user.json' });
});
```

Each test still gets its own fresh context that loads the saved state, so tests stay isolated.

### Reusing sign-in state

- **Log in once in a setup project** (above) and save the state to a file.
- **Load it in the projects that need it** with `use: { storageState: 'playwright/.auth/user.json' }` and a `dependencies: ['setup']` entry.
- **Add the auth folder to `.gitignore`.** The file holds live session data.
- **Use one account per parallel worker** when tests change server-side state for that user; see the Playwright auth docs for the worker-scoped pattern.

### Database Seeding Fixture

- **Seed through an API endpoint or direct database access in a fixture**, not through the UI.
- **Return the created ids** from the fixture and clean up after `await use(...)`.
- **Use unique values per test** (emails, slugs) so parallel tests do not collide.

## Network Patterns

### Wait for API

```typescript
const responsePromise = page.waitForResponse('**/api/users');
await page.getByRole('button', { name: 'Load' }).click();
await responsePromise;
```

- **Start waiting before the action that triggers the request.** Otherwise the response can arrive first and the wait hangs.
- **Prefer asserting the resulting UI** over the network call when the user-visible effect is enough.

### Mock API

```typescript
await page.route('**/api/users', route =>
  route.fulfill({ status: 200, body: JSON.stringify([]) })
);
```

- **Mock third-party services and hard-to-reach states** (errors, empty lists). Keep your own backend real.
- **Register routes before the navigation** that triggers the request.
- See `mocking-and-fixtures.md` for broader patterns.

## Page objects

- **Use a page object only when several tests share a flow.** A small class wrapping locators and actions (`loginPage.signIn(email, pw)`) removes duplication.
- **Do not hide assertions deeply.** Keep the `expect` in the test so the failure reads clearly.
- **Skip the pattern for a single test.** Plain locators are simpler.

## Configuration

```typescript
export default defineConfig({
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  use: {
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
  },
});
```

- **Run files in parallel** with `fullyParallel: true`; tests must then own their data.
- **Lower `workers` in CI** (for example `workers: 1`) only on small runners or when the app cannot handle parallel load.
- **Keep retries for CI only** and treat a retried pass as a flaky test to fix (see `test-flakiness-mitigation.md`).
- **Collect traces on first retry.** The trace viewer shows each action, network call, and DOM snapshot.
- **Define projects** for the browsers you support (`chromium`, `firefox`, `webkit`) and for mobile viewports when it matters.

## Sharding (CI)

```bash
npx playwright test --shard=1/4
npx playwright test --shard=2/4
```

- **Run each shard as a separate CI job** and merge the reports afterward with the blob reporter if one combined report is needed.
- **Upload the report and traces as artifacts** on failure.

## Commands

```bash
npx playwright test                    # Run all
npx playwright test --ui               # UI mode
npx playwright test --project=chromium # Specific browser
npx playwright codegen https://example.com  # Generate
npx playwright show-report             # View report
```

- **Debug one test** with `npx playwright test path/to/file.spec.ts --debug` or open a recorded trace with `npx playwright show-trace trace.zip`.
- **Filter by title** with `-g "text"` or by tag with `--grep @smoke`.
- **Treat `codegen` output as a draft.** Rewrite its locators to role and label first.

## Anti-patterns

- `page.waitForTimeout(2000)` -> wait for a visible element, URL, or response.
- Logging in through the UI before every test -> reuse `storageState`.
- Tests that depend on each other's data or order -> give each test its own data.
- CSS selectors tied to layout -> use roles, labels, and text.
- Mocking your own backend in E2E -> use the real one; mock only third parties.
- Retries raised to make a suite pass -> find the cause (trace, repeat run).
- Covering every validation rule through the browser -> move it to unit or API tests.

## Review checklist

- [ ] The test covers a critical journey and cannot be done at a lower level.
- [ ] Locators use role, label, or text; no fixed sleeps.
- [ ] Assertions are web-first and auto-retrying.
- [ ] Data is seeded through API or database and is unique per test.
- [ ] Auth state is reused; the state file is git-ignored.
- [ ] Traces or screenshots are captured on failure in CI.

## Sources

- Playwright best practices — https://playwright.dev/docs/best-practices
- Playwright locators — https://playwright.dev/docs/locators
- Playwright assertions — https://playwright.dev/docs/test-assertions
- Playwright fixtures — https://playwright.dev/docs/test-fixtures
- Playwright authentication — https://playwright.dev/docs/auth
- Playwright network mocking — https://playwright.dev/docs/mock
- Playwright test sharding — https://playwright.dev/docs/test-sharding
- Playwright trace viewer — https://playwright.dev/docs/trace-viewer

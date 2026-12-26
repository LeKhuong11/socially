# Test Flakiness Mitigation (Playwright, Vitest, CI)

The project's existing CI setup and retry policy win. Change them only with the team's agreement.

Read this when: a test passes and fails without code changes, a CI run is unstable, or you are about to add a retry or a sleep.

## Root Causes

- Timing mismatches (hard waits)
- Non-isolated tests (shared state)
- Network instability
- Animation timing

Other common causes:

- **Real time and randomness.** Dates, timers, generated ids, and ordering that depends on the clock.
- **Order dependence.** A test passes only after another one created its data.
- **Parallel collisions.** Two workers use the same user, file, port, or database row.
- **Unawaited promises.** A missing `await` lets the test end before the work finishes.
- **Resource limits in CI.** Slow machines turn tight timeouts into failures.
- **Uncontrolled external services.** A real API that is slow, rate-limited, or changing.

## Fix the cause first

- **Reproduce before changing anything.** Repeat the test many times and read the failure, trace, or screenshot.
- **Change one thing at a time** and repeat the run to confirm the fix.
- **Do not add retries to hide a failure.** A retry that turns red into green leaves the bug in place.
- **Quarantine as a last resort.** If a fix must wait, mark the test with a skip and a written reason, and track it; do not leave it silently failing.

## Explicit Waits (Not Hard Waits)

```javascript
// BAD: Hard wait
await new Promise(r => setTimeout(r, 500));

// GOOD: Wait for condition
await expect(page.getByText('Saved')).toBeVisible({ timeout: 10000 });
await expect(page.locator('.count')).toContainText('5');

// BEST: Playwright auto-wait
await page.getByRole('button', { name: /submit/i }).click();
```

- **Prefer web-first assertions over `waitForSelector`.** `expect(locator).toBeVisible()` retries until the timeout and gives a clearer message.
- **Wait for the right signal.** A response, a URL change, an element state, not a duration.
- **In unit tests use `findBy*` / `waitFor`** (Testing Library) or fake timers; never real sleeps.

## Wait Timeout Guidelines

| Scenario | Timeout |
|----------|---------|
| Page load | 10-15s |
| Element visibility | 5-10s |
| API responses | 30-60s |

- **Treat the table as a starting point.** Set per-action or per-expectation timeouts in the config rather than in each test.
- **A longer timeout is not a fix** for a race; it only makes the failure rarer.

## Retry Strategies

```javascript
// Playwright built-in (CI only; also set `retries` in the config)
test.describe.configure({ retries: 2 });

// Exponential backoff
async function retryWithBackoff(fn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try { return await fn(); }
    catch (e) {
      if (i === maxRetries - 1) throw e;
      await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000));
    }
  }
}
```

- **Use retries only as a safety net in CI** (for example `retries: 2`), and keep them off locally so flakes stay visible.
- **Report retried passes.** Playwright marks a test that passed on retry as flaky; review that list regularly.
- **Retry the operation, not the assertion**, in helpers that call unreliable infrastructure (a service that is starting up). Keep the retry bounded.

## Test Isolation

```javascript
// BAD: Dependent tests
let userId;
test('create', async () => { userId = await createUser(); });
test('load', async () => { await loadUser(userId); }); // Depends on previous!

// GOOD: Independent
test('create and load', async ({ page }) => {
  const userId = await createUser(page);
  await loadUser(page, userId);
});
```

- **Give each test its own data** with unique emails, names, and ids.
- **Reset shared stores** (database, cache, queues, files) before each test, not only after.
- **Use a fresh browser context per test.** Playwright does this by default; do not share a page across tests.
- **Serial mode is a last resort.** `test.describe.configure({ mode: 'serial' })` ties tests together; prefer one longer test or fixtures.
- **Avoid shared accounts** when tests change server-side state; use one account per worker or per test.

## Time, Randomness, and Environment

- **Fake the clock** for timers and expiry (`vi.useFakeTimers()`; Playwright's `page.clock`).
- **Inject ids and random values** or seed them so failures can be replayed.
- **Pin timezone and locale** (`TZ=UTC`, fixed locale) in the test environment.
- **Match viewport and fonts across machines** when asserting layout or screenshots; run visual tests in the same container image everywhere.
- See `mocking-and-fixtures.md`.

## Disable Animations

```css
* { animation-duration: 0s !important; transition-duration: 0s !important; }
```

- **Inject it in test mode only.** For Playwright screenshots, `animations: 'disabled'` is also available on `toHaveScreenshot`.
- **Respect the reduced-motion preference.** Emulate it with `reducedMotion: 'reduce'` in the Playwright config when the app honors it.

## Network Stability

```javascript
await page.route('**/external-api/**', route =>
  route.fulfill({ status: 200, body: '{}' })
);
```

- **Stub third-party calls** so tests do not depend on someone else's uptime.
- **Keep your own backend real in E2E** but run it locally with seeded data.
- **Wait for the specific response** you need (`waitForResponse`), started before the click.

## Flakiness Detection

```bash
npx playwright test --repeat-each=5
```

- **Repeat a suspicious test** with `--repeat-each=N` in Playwright; in Vitest, run the file in a shell loop.
- **Reproduce parallel issues** by running with more workers (`--workers=4`) or shuffled order (`sequence.shuffle` in Vitest).
- **Turn on traces** (`trace: 'on-first-retry'`) and open the failing one with `npx playwright show-trace`.
- **Compare CI to local.** If it only fails in CI, suspect slower hardware, parallelism, missing fonts, or environment variables.
- **Run new tests several times** before merging.

## Anti-patterns

- `waitForTimeout` or `sleep` to "let things settle" -> wait for an observable condition.
- `retries: 5` to turn the suite green -> find and fix the cause.
- Tests that read data written by another test -> create data in each test.
- Assertions on a value read once (`expect(await el.textContent())`) -> use auto-retrying matchers.
- Real third-party calls in tests -> stub at the network edge.
- Ignoring "flaky" in the report -> triage it as a bug.
- Focus or skip flags (`.only`, `.skip`) left in -> remove them before merging.

## Review checklist

- [ ] No fixed sleeps; waits are on conditions.
- [ ] Each test creates and owns its data; no order dependence.
- [ ] Time, randomness, and external services are faked or controlled.
- [ ] Retries are CI-only and retried passes are reviewed.
- [ ] The test passed repeated runs (`--repeat-each`) before merge.
- [ ] Skipped tests have a written reason and a follow-up.

## Sources

- Playwright best practices — https://playwright.dev/docs/best-practices
- Playwright retries — https://playwright.dev/docs/test-retries
- Playwright test isolation — https://playwright.dev/docs/browser-contexts
- Playwright trace viewer — https://playwright.dev/docs/trace-viewer
- Vitest guide — https://vitest.dev/guide
- Testing Library async methods — https://testing-library.com/docs/dom-testing-library/api-async
- Martin Fowler, Eradicating Non-Determinism in Tests — https://martinfowler.com/articles/nonDeterminism.html

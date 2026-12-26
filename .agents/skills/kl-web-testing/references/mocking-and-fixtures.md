# Mocking and fixtures (MSW, Vitest, Playwright)

The project's existing helpers, factories, and mock setup win. Reuse them before adding new ones.

Read this when: mocking network calls, faking time or randomness, creating test data, or deciding what to mock at all.

## What to mock

- **Mock only what you do not own or cannot control.** External HTTP APIs, payment providers, email, the clock, randomness.
- **Do not mock your own modules by default.** A test that mocks the service it targets proves little; call the real code.
- **Prefer a fake at the boundary over mocking internals.** Intercept the network request, not the function that makes it.
- **Use a real database for integration tests** when it is cheap (in-memory, container, transaction rollback). Mock it only in pure unit tests.
- **Mock less as the level goes up.** Unit tests may stub collaborators; integration tests stub only the network edge; E2E tests stub almost nothing.
- **Assert on outcomes, not on calls.** `expect(spy).toHaveBeenCalledTimes(1)` ties the test to implementation; check what the user or caller observes.

## Network mocking with MSW

MSW intercepts requests at the network layer, so the code under test uses its real `fetch` or HTTP client.

- **Define handlers once and share them** across tests, Storybook, and local development.
- **Use one server per test process** and reset handlers between tests.
- **Fail on unhandled requests** so a forgotten mock does not silently reach the network.

```ts
// tests/support/server.ts
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";

export const handlers = [
  http.get("https://api.example.test/users/:id", ({ params }) =>
    HttpResponse.json({ id: params.id, name: "Ada" }),
  ),
];

export const server = setupServer(...handlers);
```

```ts
// tests/support/setup.ts (listed in Vitest setupFiles)
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

- **Override a handler per test with `server.use(...)`.** Keep happy-path defaults in the shared list and add errors or edge cases in the test that needs them.

```ts
it("shows an error when the API fails", async () => {
  server.use(
    http.get("https://api.example.test/users/:id", () =>
      HttpResponse.json({ message: "boom" }, { status: 500 }),
    ),
  );

  render(<UserCard id="1" />);

  expect(await screen.findByRole("alert")).toHaveTextContent(/try again/i);
});
```

- **Cover failure paths.** Add handlers for 4xx, 5xx, timeouts, and network errors (`HttpResponse.error()`), not only success.
- **Match the real API shape.** Copy a recorded response or generate the types from the API schema so the mock does not drift from reality.
- **Match the URL form to the environment.** In `node` tests use absolute URLs like the handlers above. In `jsdom` tests relative `fetch('/api/...')` calls resolve against the jsdom origin (`http://localhost:3000` in Vitest), so write handlers with relative paths such as `http.get('/api/users/:id', ...)`.
- **Use the same handlers in the browser with the worker** only when the project already runs MSW there; otherwise keep it to Node.

## Playwright network control

- **Mock third-party calls with `page.route`.** Fulfill from a fixed body so E2E tests do not depend on external services.
- **Leave your own backend real in E2E.** Mocking it removes the point of the test.
- **Wait for a response instead of sleeping.** Use `page.waitForResponse` or an auto-waiting assertion.

```ts
await page.route("**/api/analytics/**", (route) =>
  route.fulfill({ status: 204 }),
);

const saved = page.waitForResponse("**/api/profile");
await page.getByRole("button", { name: "Save" }).click();
await saved;
```

## Module mocks and spies (Vitest)

- **Prefer dependency injection over `vi.mock`.** Passing a collaborator as an argument makes the fake explicit and avoids hoisting surprises.
- **Use `vi.mock` for modules you cannot inject** such as a SDK client created at import time.
- **Restore after each test.** Set `restoreMocks: true` in the config or call `vi.restoreAllMocks()` in `afterEach`.
- **Spy on an existing method with `vi.spyOn`** and keep the real behavior unless the test needs otherwise.
- **Type the mock.** Use `vi.mocked(fn)` so the compiler catches shape changes.

```ts
import { vi } from "vitest";
import { sendEmail } from "./mailer";

vi.mock("./mailer", () => ({ sendEmail: vi.fn() }));

it("sends a welcome email", async () => {
  await registerUser({ email: "ada@example.test" });
  expect(vi.mocked(sendEmail)).toHaveBeenCalledWith(
    expect.objectContaining({ to: "ada@example.test" }),
  );
});
```

## Clocks and randomness

- **Fake the clock for anything time-based.** Timers, debounce, expiry, "created today".
- **Use Vitest fake timers.** `vi.useFakeTimers()`, `vi.setSystemTime(new Date("2026-01-01T00:00:00Z"))`, and `vi.advanceTimersByTime(ms)`; return to real timers with `vi.useRealTimers()` in `afterEach`.
- **Pass the time in when you can.** A function that takes `now` as a parameter needs no fake at all.
- **Use Playwright's clock API for browser time** (`page.clock`) instead of `waitForTimeout`; see the Playwright docs for the methods in your version.
- **Seed or inject randomness.** Pass an id generator or a seeded random function rather than patching `Math.random`.
- **Pin the timezone** in the test environment (for example `TZ=UTC`) so date output does not change across machines.

```ts
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-15T10:00:00Z"));
});
afterEach(() => vi.useRealTimers());

it("marks a token expired after one hour", () => {
  const token = issueToken();
  vi.advanceTimersByTime(60 * 60 * 1000 + 1);
  expect(isExpired(token)).toBe(true);
});
```

## Test data builders and factories

- **Create data with a function, not a shared constant.** Each test gets a fresh object it can change.
- **Give builders valid defaults and accept overrides.** A test states only the fields that matter to it.
- **Keep builders typed.** Return the real domain type so schema changes break the builder, not 50 tests.
- **Generate unique values for unique fields.** Use a counter or a random suffix for emails and slugs to avoid collisions in parallel runs.
- **Use fake values only.** Reserved domains such as `example.test`, no real names, emails, or credentials.

```ts
let seq = 0;

export function makeUser(overrides: Partial<User> = {}): User {
  seq += 1;
  return {
    id: `user-${seq}`,
    email: `user${seq}@example.test`,
    role: "member",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}
```

- **Prefer a plain builder over a faker library** unless you need many varied rows. Random data makes failures hard to reproduce; if you use one, log or fix the seed.
- **Persist only when the test needs a stored row.** Separate `makeUser()` (in memory) from `createUser()` (inserts through the real data layer).
- **Use the framework's own factories on the backend.** Laravel model factories, Prisma or ORM seeding helpers; do not write a parallel system.
- **Do not load a large shared dataset for every test.** Create the few rows the test reads.

## Fixtures

- **Use fixtures for setup and teardown that many tests share.** Vitest's `test.extend` and Playwright's `test.extend` both provide scoped, composable fixtures.
- **Keep fixtures lazy.** Only the fixtures a test names are created.
- **Scope them correctly.** Per test by default; per worker for costly, read-only setup such as a seeded database or a logged-in session.
- **Put cleanup next to setup.** Code after `await use(...)` runs on teardown.

```ts
import { test as base } from "@playwright/test";

export const test = base.extend<{ admin: { email: string } }>({
  admin: async ({ request }, use) => {
    const email = `admin${Date.now()}@example.test`;
    await request.post("/api/test/users", { data: { email, role: "admin" } });
    await use({ email });
    await request.delete(`/api/test/users/${encodeURIComponent(email)}`);
  },
});
```

- **Reuse sign-in state.** Save it once with `storageState` and load it in the config or per project instead of logging in through the UI in every test.
- **Seed through the API or database, not the UI.** It is faster and fails for fewer reasons.
- **Keep static fixture files small.** JSON samples of real API responses belong beside the tests; strip secrets and personal data first.

## Database state

- **Isolate each test.** Wrap in a transaction and roll back, truncate affected tables, or use a unique schema per worker.
- **Reset to a known state before the test, not only after.** A crashed run leaves leftovers.
- **Do not rely on auto-increment ids** in assertions; read the id from the created record.
- **Run migrations once per run**, not once per test.

## Network isolation

- **Block real outbound traffic in tests.** MSW with `onUnhandledRequest: "error"` in Node; in E2E, route or block third-party hosts.
- **Run against local services.** A local database or container, a test instance of the API, never staging or production.
- **Keep tests offline-capable.** If a test needs the internet to pass, it will flake.
- **Never put real keys in test config.** Use dummy values; a test must not be able to charge a card or send a real email.

## Anti-patterns

- Mocking the function under test -> call the real code and mock its network edge.
- One shared `const user = {...}` mutated by several tests -> use a builder.
- `vi.mock` of half the codebase -> use real modules, fake only the boundary.
- Patching `Date` or `Math.random` by hand -> fake timers or an injected clock/generator.
- Handlers in MSW that return a shape the real API never sends -> record or type the response.
- Mocks left active across tests -> restore in `afterEach` or via config.
- Logging in through the UI before every E2E test -> reuse `storageState`.
- Random data without a seed -> use deterministic values.

## Review checklist

- [ ] Only external or uncontrollable things are mocked.
- [ ] Network mocks fail on unhandled requests and reset after each test.
- [ ] Time and randomness are faked or injected; timers are restored.
- [ ] Test data comes from builders with valid defaults, fake values, and unique fields.
- [ ] Fixtures clean up after themselves and use the narrowest scope.
- [ ] Each test starts from a known database state and does not depend on another test.
- [ ] No real credentials or personal data appear in fixtures or config.

## Sources

- MSW documentation — https://mswjs.io/docs
- Vitest mocking guide — https://vitest.dev/guide/mocking
- Vitest fixtures with `test.extend` — https://vitest.dev/guide/test-context
- Playwright fixtures — https://playwright.dev/docs/test-fixtures
- Playwright network mocking — https://playwright.dev/docs/mock
- Playwright authentication — https://playwright.dev/docs/auth
- Testing Library guiding principles — https://testing-library.com/docs/guiding-principles
- Martin Fowler, The Practical Test Pyramid — https://martinfowler.com/articles/practical-test-pyramid.html

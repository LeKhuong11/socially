# Unit & Integration Testing (Vitest, Jest, Testing Library)

The project's existing runner, config, and helpers win. Use what is already installed before adding a framework.

Read this when: writing unit or integration tests, setting up Vitest, testing components, or deciding coverage targets.

## Framework Comparison

| Framework | Speed | Best For |
|-----------|-------|----------|
| Vitest | Fastest | Modern projects, Vite |
| Jest | Fast | React/CRA legacy |
| Bun test | Ultra-fast | Bun projects |

- **Keep the runner the project already uses.** Switching runners is a migration, not a testing task.
- **Prefer Vitest for new Vite-based projects.** It shares the Vite config and transforms, so there is no second build setup.
- **Use the runner's own docs for APIs.** Vitest is mostly Jest-compatible (`describe`, `it`, `expect`, `vi` instead of `jest`).

## What to test at which level

- **Unit:** pure functions, validation, formatting, state reducers. No network, no database, no DOM unless the unit is a component.
- **Integration:** several real modules together: a route with a real database, a component tree with a mocked network, a service with its repository.
- **Prefer integration for behavior that crosses modules.** Mocking every neighbor in a unit test hides wiring bugs.
- **Keep the pyramid shape.** Many fast unit tests, fewer integration tests, a handful of E2E tests.

## Vitest Setup

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom', // or 'happy-dom'
    globals: true,
    setupFiles: ['./tests/support/setup.ts'],
    restoreMocks: true,
    coverage: { reporter: ['text', 'json', 'html'] },
  },
});
```

- **Choose the environment per need.** Use `node` for server code (the default), `jsdom` or `happy-dom` for components.
- **Set a per-file environment with a docblock** (`// @vitest-environment jsdom`) when only some files need the DOM.
- **Keep `globals: true` only if the project uses global `describe`/`it`.** Otherwise import them explicitly and set matching types.
- **Add `restoreMocks`** so spies and mocks do not leak between tests.

## Vitest Browser Mode (Real Browser)

```typescript
// vitest.config.ts (Vitest 4) - higher fidelity than jsdom
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';

export default defineConfig({
  test: {
    browser: {
      enabled: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
});
```

**When to use:** Complex DOM interactions, CSS testing, browser APIs

- **The browser config changes between Vitest majors.** The snippet is for Vitest 4; check the browser mode docs for your installed version.
- **Stay on jsdom for most component tests.** Browser mode is slower to start; use it where jsdom lacks the API (layout, real events, CSS).

## Test Structure (AAA)

```typescript
import { describe, it, expect, beforeEach } from 'vitest';

describe('UserService', () => {
  let service: UserService;

  beforeEach(() => {
    service = new UserService();
  });

  it('creates user with valid data', () => {
    // Arrange, Act
    const user = service.create({ email: 'test@example.com' });

    // Assert
    expect(user.id).toBeDefined();
    expect(user.email).toBe('test@example.com');
  });

  it('throws on invalid email', () => {
    expect(() => service.create({ email: 'invalid' }))
      .toThrow('Invalid email');
  });
});
```

## Assertions

- **Use the most specific matcher.** `toBe` for primitives, `toEqual` for structure, `toStrictEqual` when `undefined` properties matter, `toThrow` for errors.
- **Await async assertions.** `await expect(promise).rejects.toThrow('msg')` and `await expect(promise).resolves.toEqual(x)`; a missing `await` passes silently.
- **Match part of an object with `expect.objectContaining`.** Avoid pinning fields the test does not care about.
- **Use inline snapshots only for small, stable output.** Large snapshots get approved without reading.
- **Test error paths.** Invalid input, missing record, forbidden action, dependency failure.
- **Cover edges.** Empty list, one item, maximum size, unicode, zero, negative, null.

## Component Tests (Testing Library)

- **Query like a user.** `getByRole`, `getByLabelText`, `getByText`; use `getByTestId` last.
- **Use `findBy*` or `waitFor` for async UI.** Never sleep.
- **Prefer `userEvent` over `fireEvent`.** It fires the same sequence of events a browser would.
- **Assert on what is rendered**, not on component state or props.
- **Use `queryBy*` to assert that something is absent.** `getBy*` throws when it is missing.

```typescript
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('adds an item to the cart', async () => {
  const user = userEvent.setup();
  render(<ProductCard name="Mug" />);

  await user.click(screen.getByRole('button', { name: /add to cart/i }));

  expect(await screen.findByText('1 item in cart')).toBeVisible();
});
```

- **Use the matching Testing Library package** for the framework (React, Vue, Svelte); the query API is the same.
- **Mock the network at the edge** (see `mocking-and-fixtures.md`) so the component uses its real data layer.

## Integration Test

```typescript
describe('User API', () => {
  let db: Database;

  beforeAll(async () => {
    db = new Database(':memory:');
    await db.migrate();
  });

  afterEach(async () => {
    await db.clearAllTables();
  });

  it('persists and retrieves user', async () => {
    await db.users.insert({ email: 'test@example.com' });
    const user = await db.users.findOne({ email: 'test@example.com' });
    expect(user).toBeDefined();
  });
});
```

- **Use the same database engine as production when you can.** An in-memory stand-in can hide SQL differences; a container or a local test database is closer to the real thing.
- **Migrate once, clean between tests.** Truncate tables or roll back a transaction after each test.
- **Run integration tests in their own config or folder** so the fast unit loop stays fast.
- **Test through the public entry point.** Call the route or service, not the repository internals.

## Test Naming

```typescript
// Good - describes behavior
it('should return 200 when valid token provided');
it('should throw ValidationError when email invalid');

// Bad - vague
it('test1');
it('works');
```

See `naming-and-structure.md` for file names and folder layout.

## Mocking

```typescript
import { vi } from 'vitest';

// Mock module
vi.mock('./api', () => ({
  fetchUser: vi.fn().mockResolvedValue({ name: 'John' })
}));

// Spy
const spy = vi.spyOn(console, 'log');
expect(spy).toHaveBeenCalledWith('message');
```

- **Mock only external dependencies.** See `mocking-and-fixtures.md` for network, clock, and builder patterns.
- **`vi.mock` is hoisted** to the top of the file; do not reference variables declared below it unless created with `vi.hoisted`.

## Coverage Targets

| Area | Target |
|------|--------|
| Critical paths | 100% |
| Core features | 80-90% |
| Overall | 75-85% |

- **Treat coverage as a gap finder, not a goal.** A line can be executed without being asserted.
- **Set thresholds in the config** only if the team wants CI to fail on a drop.
- **Exclude generated code, types, and config files** from coverage.

## Commands

```bash
npx vitest run              # Run all
npx vitest                  # Watch mode
npx vitest run --coverage   # Coverage
npx vitest run -u           # Update snapshots
npx vitest --browser        # Browser mode
```

- **Run one file while working.** `npx vitest run path/to/file.test.ts`; filter by name with `-t "text"`.
- **Run the full suite before finishing.** Shared helpers can break distant tests.

## Anti-patterns

- Tests that pass without the change -> write the failing test first and watch it fail.
- Asserting that a mock was called instead of the result -> assert the observable outcome.
- A unit test that needs the network or a real clock -> fake the boundary.
- `waitFor` wrapped around a sleep -> assert with `findBy*` or an auto-retrying matcher.
- Sharing state between tests via module-level variables -> create it in `beforeEach` or the test.
- Chasing 100% coverage with trivial tests -> test behavior and risk.

## Review checklist

- [ ] The test fails without the change and passes with it.
- [ ] Each test checks one behavior and has a descriptive name.
- [ ] Queries are by role or label; no sleeps.
- [ ] Only external dependencies are mocked; mocks are restored.
- [ ] Integration tests clean their data and do not depend on order.
- [ ] Error paths and edge cases have tests.

## Sources

- Vitest guide — https://vitest.dev/guide
- Vitest browser mode — https://vitest.dev/guide/browser
- Vitest coverage — https://vitest.dev/guide/coverage
- Testing Library guiding principles — https://testing-library.com/docs/guiding-principles
- Testing Library query priority — https://testing-library.com/docs/queries/about
- Martin Fowler, The Practical Test Pyramid — https://martinfowler.com/articles/practical-test-pyramid.html

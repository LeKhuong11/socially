# Test naming and structure (Vitest, Jest, Playwright, Pest)

The project's existing conventions win. Match the file names, folder layout, and describe style already in use before applying anything here.

Read this when: adding a new test file, deciding where a test lives, or naming a test case.

## Test file names

- **Name the test file after the unit under test.** `user-service.ts` is tested by `user-service.test.ts`, so a search for the module finds its test.
- **Keep each runner to its own files.** Both Vitest and Playwright match `*.test.*` and `*.spec.*` by default, so a suffix alone does not separate them. Set Vitest `include`/`exclude`, set Playwright `testDir` or `testMatch`, or keep E2E in `tests/e2e`.
- **Follow the framework default when there is no convention.** Vitest and Jest match `*.test.*` and `*.spec.*`; Playwright matches the same patterns under `testDir`; Pest and PHPUnit use `*Test.php`.
- **Keep names in the same case style as source files.** `kebab-case.test.ts` next to `kebab-case.ts`; `UserServiceTest.php` for a PHP class.
- **Do not put two subjects in one file.** A file that needs `describe("A")` and `describe("B")` for unrelated modules should be split.

## Folder layout

Pick one layout per project and keep it.

```text
# Co-located: unit and component tests next to the code
src/orders/order-total.ts
src/orders/order-total.test.ts

# Separate tree: integration, API, and E2E
tests/integration/orders-api.test.ts
tests/e2e/checkout.spec.ts
tests/support/builders.ts
tests/support/db.ts
```

- **Co-locate unit tests.** The test moves, renames, and is deleted together with the code.
- **Group slower tests by level, not by feature.** `tests/integration` and `tests/e2e` can each get their own config, timeout, and CI job.
- **Put shared helpers in one support folder.** Builders, fixtures, and setup files live in `tests/support` (or the framework's own place), never copied between tests.
- **Keep test data files beside the tests that use them.** A `fixtures/` folder next to the test is easier to review than a global one.
- **Do not import from another test file.** Extract the shared piece into a helper instead.

## `describe` structure

- **Use one top-level `describe` per unit.** Name it after the function, class, route, or component.
- **Nest a second level only for a method, state, or scenario.** Deeper nesting hides what a failing test is about.
- **Keep the full test path readable as a sentence.** "OrderService applyDiscount caps the discount at the order total" should read naturally in the failure output.

```ts
describe("OrderService", () => {
  describe("applyDiscount", () => {
    it("caps the discount at the order total", () => {});
    it("ignores an expired code", () => {});
  });
});
```

- **Skip `describe` for a file with one or two tests.** A flat `test()` list is simpler.
- **Do not put logic in `describe` bodies.** Setup belongs in hooks or in the test itself.
- **Prefer setup inside the test over large `beforeEach` blocks.** A reader sees the whole case without scrolling; use a small factory function for repeated setup.

## Test case names

- **Name the behavior, not the method.** `it("rejects an expired token")` beats `it("test verifyToken")`.
- **State the condition and the result.** "returns 404 when the order belongs to another user".
- **Write in the present tense with one consistent opener.** Pick `it("returns ...")` or `it("should return ...")` and stay with it.
- **Keep names short enough to read in a terminal.** Move detail into the arrange step, not the title.
- **Never number tests** (`test1`, `case 2`). A number says nothing when it fails.
- **Do not reuse a name inside one file.** Duplicates make failures ambiguous and make `-t` name filters match more than one test.

```ts
// Good
it("returns 401 when the token is missing", async () => {});
// Avoid
it("works", async () => {});
it("test auth 2", async () => {});
```

### Playwright test names

- **Write the user goal.** `test("user can sign in with a valid password")`.
- **Group a journey with `test.describe`** and tag with `{ tag: "@smoke" }` when CI runs a subset (run with `--grep @smoke`).
- **Name page objects and fixtures after the thing, not the action.** `loginPage`, `adminUser`.

## Arrange, act, assert (AAA)

- **Keep three visible phases in order.** Set up data, perform one action, assert the outcome.
- **Separate the phases with a blank line.** `// Arrange` comments are optional; use them only in long tests.
- **Act exactly once.** Two actions usually mean two tests.
- **Assert on results the caller sees.** Return values, responses, rendered text, stored rows; not private calls.
- **Do not assert in the arrange step.** If setup can fail, let it throw.

```ts
it("creates an order with the summed total", async () => {
  const cart = makeCart({ items: [{ price: 1000, qty: 2 }] });

  const order = await createOrder(cart);

  expect(order.total).toBe(2000);
  expect(order.status).toBe("pending");
});
```

- **Use one logical assertion group per test.** Several `expect` lines on one outcome are fine; unrelated checks are separate tests.
- **Parameterize repeated cases.** Use `it.each` / `test.each` (Vitest, Jest) or Pest datasets instead of copy-pasted tests.

```ts
it.each([
  ["", false],
  ["a@b.co", true],
  ["not-an-email", false],
])("validates email %j -> %s", (input, expected) => {
  expect(isEmail(input)).toBe(expected);
});
```

## Hooks and shared state

- **Reset in `beforeEach`, not `beforeAll`.** Shared mutable state between tests causes order dependence.
- **Use `beforeAll` only for expensive, read-only setup** such as starting a database container or creating a fixture once.
- **Clean up what the test created.** Close servers, restore mocks, delete temp files in `afterEach` / `afterAll`.
- **Keep global setup files small.** A `setupFiles` entry should register matchers and start the network mock server, not seed data.

## Tests that document behavior

- **Name a regression test after the bug's behavior.** The test should fail without the fix; do not put ticket numbers in the name.
- **Keep skipped tests rare and explained.** Use `test.skip` or `it.todo` with a reason, and remove it when the cause is fixed.
- **Delete tests for removed features.** Dead tests slow the suite and mislead readers.
- **Do not leave `.only` in committed tests.** It silently skips the rest of the file; fail CI on it (`forbidOnly` in Playwright).

## Anti-patterns

- One giant test that checks ten things -> split by behavior, one failure reason each.
- Test names that repeat the implementation (`calls repo.save once`) -> name the visible outcome.
- Test files that import each other -> move shared code into a support helper.
- Logic (loops, conditionals) in the test body -> use `it.each` or separate tests.
- A shared `let` variable mutated across tests -> create fresh data per test.
- Snapshot of a large object as the only assertion -> assert the few fields that matter.

## Review checklist

- [ ] The test file name matches the module and uses the project's suffix.
- [ ] Unit tests sit where the project keeps them; slower tests are in their own folder.
- [ ] Each test name describes a behavior and reads well in a failure log.
- [ ] Each test has arrange, one act, and assert on visible outcomes.
- [ ] No test depends on another test's data or order.
- [ ] Repeated cases use a parameterized form.
- [ ] No skipped or `only` tests are left in.

## Sources

- Vitest guide and test API — https://vitest.dev
- Playwright writing tests — https://playwright.dev/docs/writing-tests
- Playwright best practices — https://playwright.dev/docs/best-practices
- Testing Library guiding principles — https://testing-library.com/docs/guiding-principles
- Martin Fowler, The Practical Test Pyramid — https://martinfowler.com/articles/practical-test-pyramid.html

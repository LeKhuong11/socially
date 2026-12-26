# API Testing (supertest, Laravel, contract tests)

The project's existing HTTP test helpers and database setup win. Reuse them.

Read this when: testing REST or GraphQL endpoints, writing an auth or validation test matrix, or adding contract tests.

## What an API test covers

- **Test through HTTP, not internals.** Send a real request to the app (in-process or local server) and assert on status, headers, and body.
- **Use a real test database.** Endpoints that read and write data are most valuable when the storage is real.
- **Cover the matrix per endpoint.** Success, validation failure, unauthenticated, unauthorized, not found, conflict.
- **Fake external services at the network edge.** See `mocking-and-fixtures.md`.
- **Do not duplicate unit tests.** Pure rules belong in unit tests; the API test proves wiring, auth, serialization, and status codes.

## Supertest (Jest/Vitest)

```javascript
import request from 'supertest';
import app from './app';

describe('POST /users', () => {
  it('creates user with valid data', async () => {
    const res = await request(app)
      .post('/users')
      .send({ email: 'test@example.com', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
  });

  it('rejects duplicate email', async () => {
    await request(app).post('/users').send({ email: 'dup@example.com' });
    const res = await request(app).post('/users').send({ email: 'dup@example.com' });
    expect(res.status).toBe(409);
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
  });
});
```

- **Export the app without calling `listen`.** Supertest binds an ephemeral port itself, so there are no port clashes in parallel runs.
- **Authenticate with a helper.** Create a user and token in a function, then `.set('Authorization', 'Bearer ' + token)`.
- **Reset data between tests.** Clean tables or roll back so tests do not see each other's rows.
- **Assert the body shape, not only the status.** Check the fields the client depends on.
- **Assert headers that matter.** `Content-Type`, `Location` on 201, `Cache-Control`, CORS headers.

## Laravel and PHP

- **Use feature tests with the HTTP helpers.** `$this->postJson('/api/users', [...])->assertCreated()->assertJsonPath('data.email', ...)`.
- **Authenticate with `actingAs($user)`** (or `Sanctum::actingAs`) rather than logging in through the endpoint in every test.
- **Use model factories and a refresh-database trait** so each test starts clean.
- **Assert validation errors** with `assertJsonValidationErrors(['email'])`.

## API Checklist

### Authentication
- [ ] Valid credentials return 200 + token
- [ ] Invalid credentials return 401
- [ ] Missing/expired token returns 401

### Authorization
- [ ] User accesses own resources
- [ ] Cannot access others' resources (403)

### Input Validation
- [ ] Missing required fields → 400
- [ ] Invalid types → 400
- [ ] SQL/XSS payloads rejected

### Response
- [ ] Correct status codes
- [ ] Schema matches docs
- [ ] Error messages helpful

### Rate Limiting
- [ ] Rate limit headers present
- [ ] 429 when limit exceeded

- **Use the status codes the project's API documents.** Validation failures are `400` or `422` depending on the framework; keep tests consistent with the real behavior.
- **Never leak internals.** Error bodies should not include stack traces, SQL, or file paths; assert on that for 500 cases.
- **Test idempotency where promised.** Repeating a `PUT` or a keyed `POST` gives the same result.

## Pagination, filtering, and errors

- **Test the page boundaries.** First page, last page, empty page, a limit above the maximum.
- **Assert stable ordering.** Create rows with known values and check the order, not just the count.
- **Test one error shape.** If the API returns a common error format, assert its fields in a few places.
- **Check unknown routes and methods.** `404` and `405` behave as documented.

## Postman Tests

```javascript
pm.test("Status 200", () => pm.response.to.have.status(200));
pm.test("Has user ID", () => {
  pm.expect(pm.response.json().id).to.be.a('number');
});
```

- **Use Postman or similar collections for exploratory and smoke checks**, run in CI through the collection runner if the team already keeps them.
- **Keep core regression tests in code** next to the app, where they run with the unit suite.

## GraphQL Testing

```typescript
const query = `query { users { id email } }`;
const res = await request(app).post('/graphql').send({ query });
expect(res.body.data.users).toHaveLength(2);
```

- **Check `errors` as well as `data`.** GraphQL returns `200` with an `errors` array for many failures.
- **Test authorization per field or resolver**, not just per route.
- **Pass variables, not string-built queries**, to avoid quoting bugs in tests.

## Contract Testing

```bash
npx dredd api.yaml http://localhost:3000
```

- **Keep one source of truth for the contract.** An OpenAPI file validated against responses catches drift between docs and behavior.
- **Use consumer-driven contracts (for example Pact)** when separate teams own the client and server.
- **Run contract checks against a test instance**, never production.
- **Tool choice follows the project.** The command above is one example; use whatever validator the team already runs.

## Anti-patterns

- Testing only the happy path -> add auth, validation, and not-found cases.
- Asserting only `res.status` -> also check the body fields the client uses.
- Tests that share rows or rely on run order -> create data per test and clean up.
- Hitting a shared staging API -> run against a local or ephemeral instance.
- Hard-coded ids from a seeded database -> read ids from the created record.
- Real API keys in test config -> use dummy values.

## Review checklist

- [ ] Each endpoint has success, validation, auth, and not-found tests.
- [ ] Assertions cover status, headers that matter, and body shape.
- [ ] Authorization tests prove a user cannot reach another user's data.
- [ ] The database is reset between tests; no order dependence.
- [ ] External services are faked; no real network or credentials.
- [ ] Error responses do not expose internals.

## Sources

- Supertest — https://github.com/ladjs/supertest
- Vitest guide — https://vitest.dev/guide
- Laravel HTTP tests — https://laravel.com/docs/http-tests
- MSW documentation — https://mswjs.io/docs
- OpenAPI specification — https://spec.openapis.org/oas/latest.html
- Martin Fowler, The Practical Test Pyramid — https://martinfowler.com/articles/practical-test-pyramid.html

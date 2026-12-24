import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { ERROR_CODES, ROLES } from '../../src/constants.js';
import { AuthError, ConflictError, ValidationError } from '../../src/errors/index.js';
import { createAuthenticate } from '../../src/middleware/authenticate.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { requireRole } from '../../src/middleware/requireRole.js';
import { validate } from '../../src/middleware/validate.js';

const run = (middleware, req) => {
  const next = mock.fn();
  middleware(req, {}, next);
  return next.mock.calls[0]?.arguments[0];
};

describe('authenticate middleware (401 handling)', () => {
  const auth = {
    verify: async (token) => {
      if (token !== 'good') throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'bad token');
      return { id: 'auth-1' };
    },
  };
  const repos = {
    users: { findByAuthId: async () => ({ user_id: 1, role: ROLES.PATIENT, is_active: true }) },
    patients: { findByUserId: async () => ({ patient_id: 5 }) },
  };
  const authenticate = createAuthenticate(auth, repos);
  const runAsync = async (middleware, req) => {
    const next = mock.fn();
    await middleware(req, {}, next);
    assert.equal(next.mock.callCount(), 1);
    return next.mock.calls[0].arguments[0];
  };

  it('rejects a request without Authorization header (401)', async () => {
    const error = await runAsync(authenticate, { headers: {} });
    assert.equal(error.status, 401);
    assert.equal(error.code, ERROR_CODES.UNAUTHORIZED);
  });

  it('rejects a non-Bearer scheme', async () => {
    assert.equal((await runAsync(authenticate, { headers: { authorization: 'Basic abc' } })).status, 401);
  });

  it('rejects an invalid token', async () => {
    assert.equal((await runAsync(authenticate, { headers: { authorization: 'Bearer nope' } })).status, 401);
  });

  it('attaches req.user for a valid token and calls next() without error', async () => {
    const req = { headers: { authorization: 'Bearer good' } };
    assert.equal(await runAsync(authenticate, req), undefined);
    assert.deepEqual(req.user, { userId: 1, role: 'Patient', patientId: 5, doctorId: null });
  });
});

describe('requireRole middleware (403 handling)', () => {
  it('allows a listed role', () => {
    assert.equal(run(requireRole(ROLES.ADMIN), { user: { role: ROLES.ADMIN } }), undefined);
  });

  it('forbids another role with 403', () => {
    const error = run(requireRole(ROLES.ADMIN), { user: { role: ROLES.PATIENT } });
    assert.equal(error.status, 403);
    assert.equal(error.code, ERROR_CODES.FORBIDDEN);
  });

  it('forbids when there is no user', () => {
    assert.equal(run(requireRole(ROLES.ADMIN), {}).status, 403);
  });
});

describe('validate middleware', () => {
  const schema = {
    safeParse: (value) =>
      value?.ok
        ? { success: true, data: { ok: true, parsed: 1 } }
        : { success: false, error: { issues: [{ path: ['email'], message: 'must be a valid email' }] } },
  };

  it('stores parsed data on req.valid', () => {
    const req = { body: { ok: true } };
    assert.equal(run(validate(schema), req), undefined);
    assert.deepEqual(req.valid.body, { ok: true, parsed: 1 });
  });

  it('produces a ValidationError with field details', () => {
    const error = run(validate(schema), { body: {} });
    assert.ok(error instanceof ValidationError);
    assert.deepEqual(error.details, [{ field: 'email', message: 'must be a valid email' }]);
  });
});

describe('errorHandler', () => {
  const respond = (error) => {
    const res = {
      status: mock.fn(function status() {
        return this;
      }),
      json: mock.fn(),
    };
    errorHandler(error, {}, res, () => {});
    return { status: res.status.mock.calls[0].arguments[0], body: res.json.mock.calls[0].arguments[0] };
  };

  it('serialises AppErrors with their status and code', () => {
    const { status, body } = respond(new ConflictError(ERROR_CODES.SLOT_OVERLAP, 'overlap'));
    assert.equal(status, 409);
    assert.deepEqual(body, { error: 'SLOT_OVERLAP', message: 'overlap' });
  });

  it('returns 400 for malformed JSON bodies', () => {
    assert.equal(respond({ type: 'entity.parse.failed' }).status, 400);
  });

  it('hides internals of unexpected errors (500)', () => {
    const { status, body } = respond(new Error('password=secret leaked'));
    assert.equal(status, 500);
    assert.equal(body.error, ERROR_CODES.INTERNAL_ERROR);
    assert.ok(!JSON.stringify(body).includes('secret'));
  });
});

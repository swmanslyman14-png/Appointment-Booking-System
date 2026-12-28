import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { ERROR_CODES } from '../../src/constants.js';
import { SupabaseAuth } from '../../src/security/SupabaseAuth.js';

const auth = new SupabaseAuth({
  SUPABASE_URL: 'https://example.supabase.co/',
  SUPABASE_ANON_KEY: 'anon-test-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-test-key',
});

// Supabase is never called for real: fetch is replaced in every test.
const respond = (status, data) =>
  mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(data), { status }));

describe('SupabaseAuth', () => {
  afterEach(() => mock.restoreAll());

  it('sends the password grant with the anon key and returns the session', async () => {
    const fetchMock = respond(200, { access_token: 'token' });
    assert.deepEqual(await auth.login('a@example.com', 'Secret123'), { access_token: 'token' });
    const [url, options] = fetchMock.mock.calls[0].arguments;
    assert.equal(url, 'https://example.supabase.co/auth/v1/token?grant_type=password');
    assert.equal(options.headers.apikey, 'anon-test-key');
  });

  const cases = [
    [400, 'invalid_credentials', 401, ERROR_CODES.INVALID_LOGIN],
    [400, 'email_not_confirmed', 401, ERROR_CODES.EMAIL_NOT_CONFIRMED],
    [400, 'email_address_invalid', 400, ERROR_CODES.EMAIL_INVALID],
    [422, 'user_already_exists', 409, ERROR_CODES.EMAIL_EXISTS],
    [429, 'over_email_send_rate_limit', 429, ERROR_CODES.RATE_LIMITED],
  ];
  for (const [upstream, error_code, status, code] of cases) {
    it(`maps ${error_code} to ${status} ${code}`, async () => {
      respond(upstream, { error_code });
      await assert.rejects(auth.login('a@example.com', 'Secret123'), { status, code });
    });
  }

  it('does not expose provider failures as a client error', async () => {
    respond(500, {});
    await assert.rejects(auth.login('a@example.com', 'Secret123'), (error) => {
      assert.equal(error.status, undefined);
      return true;
    });
  });

  it('rejects a verified response that has no identity', async () => {
    respond(200, {});
    await assert.rejects(auth.verify('token'), { status: 401, code: ERROR_CODES.UNAUTHORIZED });
  });

  it('reports a rejected admin key as a server configuration error', async () => {
    respond(401, { msg: 'Invalid API key' });
    await assert.rejects(
      auth.createConfirmedUser('doc@example.com', 'StrongPass123'),
      /SUPABASE_SERVICE_ROLE_KEY/
    );
  });

  it('maps weak_password to a 400 validation error on password field', async () => {
    respond(422, { error_code: 'weak_password' });
    await assert.rejects(auth.createConfirmedUser('doc@example.com', 'weak'), {
      status: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
  });
});

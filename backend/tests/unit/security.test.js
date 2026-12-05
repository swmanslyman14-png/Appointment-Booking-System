import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ERROR_CODES } from '../../src/constants.js';
import { AuthError } from '../../src/errors/index.js';
import { PasswordService } from '../../src/security/PasswordService.js';
import { TokenService } from '../../src/security/TokenService.js';

const SECRET = 'unit-test-secret-that-is-at-least-32-characters-long';

describe('TokenService (JWT)', () => {
  const tokens = new TokenService({ secret: SECRET, expiresIn: '1h' });

  it('round-trips the signed claims', () => {
    const payload = tokens.verify(tokens.sign({ userId: 1, role: 'Patient', patientId: 5 }));
    assert.equal(payload.userId, 1);
    assert.equal(payload.role, 'Patient');
    assert.equal(payload.patientId, 5);
  });

  it('rejects a token signed with another secret', () => {
    const other = new TokenService({ secret: `${SECRET}-different`, expiresIn: '1h' });
    assert.throws(() => tokens.verify(other.sign({ userId: 1 })), (error) => {
      assert.ok(error instanceof AuthError);
      assert.equal(error.code, ERROR_CODES.UNAUTHORIZED);
      return true;
    });
  });

  it('rejects a tampered token', () => {
    const token = tokens.sign({ userId: 1, role: 'Patient' });
    const [header, , signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ userId: 1, role: 'Administrator' })).toString('base64url');
    assert.throws(() => tokens.verify(`${header}.${forged}.${signature}`), AuthError);
  });

  it('rejects an expired token', () => {
    const expired = new TokenService({ secret: SECRET, expiresIn: '-10s' });
    assert.throws(() => tokens.verify(expired.sign({ userId: 1 })), AuthError);
  });

  it('rejects garbage', () => {
    assert.throws(() => tokens.verify('not-a-jwt'), AuthError);
  });
});

describe('PasswordService (bcrypt)', () => {
  const passwords = new PasswordService(4); // minimum cost keeps the test fast

  it('hashes (never stores plain text) and verifies', async () => {
    const hash = await passwords.hash('Secret123');
    assert.notEqual(hash, 'Secret123');
    assert.equal(await passwords.compare('Secret123', hash), true);
    assert.equal(await passwords.compare('Wrong1234', hash), false);
  });

  it('uses a random salt per hash', async () => {
    assert.notEqual(await passwords.hash('Secret123'), await passwords.hash('Secret123'));
  });

  it('returns false (not an error) for an unknown user hash', async () => {
    assert.equal(await passwords.compare('anything', null), false);
  });
});

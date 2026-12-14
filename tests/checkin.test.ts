import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractPassToken, makePassPayload } from '../lib/checkin';

describe('Guest QR payload validation', () => {
  const token = '55555555-5555-4555-8555-555555555001';
  it('round trips an opaque booking token', () => {
    assert.equal(extractPassToken(makePassPayload(token)), token);
  });
  it('rejects a short confirmation code and arbitrary URL', () => {
    assert.equal(extractPassToken('SH-48291'), null);
    assert.equal(extractPassToken('https://example.com/booking/' + token), null);
  });
  it('rejects malformed tokens and untrusted prefixes', () => {
    assert.equal(extractPassToken('stayhaven:booking:not-a-uuid'), null);
    assert.equal(extractPassToken('other-app:booking:' + token), null);
  });
});

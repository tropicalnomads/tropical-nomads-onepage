import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { redirectUriForHost } from '../src/redirect.ts';

const devCallback = 'https://dev.tropical-nomads.com/account/callback';

describe('account callback hosts', () => {
  it('sends each host back to its own callback', () => {
    assert.equal(redirectUriForHost(devCallback, 'www.tropical-nomads.com'), 'https://www.tropical-nomads.com/account/callback');
    assert.equal(redirectUriForHost(devCallback, 'dev.tropical-nomads.com'), devCallback);
    assert.equal(redirectUriForHost(devCallback, 'admin.tropical-nomads.com'), 'https://admin.tropical-nomads.com/account/callback');
    assert.equal(redirectUriForHost(devCallback, '127.0.0.1:3100'), 'http://127.0.0.1:3100/account/callback');
    assert.equal(redirectUriForHost(devCallback, 'localhost:3100'), 'http://127.0.0.1:3100/account/callback');
    assert.equal(redirectUriForHost(devCallback, '127.0.0.1:3200'), 'http://127.0.0.1:3200/account/callback');
    assert.equal(redirectUriForHost(devCallback, 'localhost:3200'), 'http://127.0.0.1:3200/account/callback');
    assert.equal(redirectUriForHost(devCallback, 'www.tropical-nomads.com.evil.example'), devCallback);
    assert.equal(redirectUriForHost(devCallback, 'admin.tropical-nomads.com.evil.example'), devCallback);
  });
});

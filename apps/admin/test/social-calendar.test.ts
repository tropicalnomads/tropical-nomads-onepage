import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { socialCalendarFeedPath } from 'tropical-nomads-api/social-calendar';

describe('social calendar link', () => {
  it('builds a subscribe path Google Calendar can fetch without a staff session', () => {
    assert.equal(socialCalendarFeedPath('a'.repeat(48)), `/social/calendar/${'a'.repeat(48)}.ics`);
  });
});

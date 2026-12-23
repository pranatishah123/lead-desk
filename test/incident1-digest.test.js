process.env.TZ = 'UTC'; // pretend to be the live server, not a laptop in India

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestWindow } from '../server/lib/digest.js';

test('the summary covers yesterday from midnight to midnight, India time', () => {
  // 9:00 AM IST on 23 December, when the summary is sent
  const { start, end } = digestWindow(new Date('2026-12-23T09:00:00+05:30'));

  assert.equal(start.toISOString(), new Date('2026-12-22T00:00:00+05:30').toISOString());
  assert.equal(end.toISOString(), new Date('2026-12-22T23:59:59.999+05:30').toISOString());
});
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { startTestServer } from './helpers.js';

test('a second server copy sees the same "today" count', async (t) => {
  const first = await startTestServer();
  t.after(() => first.close());

  // A second copy of the app using the same database, like another Lambda
  const second = createApp({ db: first.db }).listen(0);
  t.after(() => second.close());
  await new Promise((resolve) => second.on('listening', resolve));

  await first.request('/api/leads', {
    method: 'POST',
    body: { name: 'A', email: 'a@test.example', message: 'Hi' },
  });

  const res = await fetch(`http://127.0.0.1:${second.address().port}/api/stats`);
  assert.equal((await res.json()).leadsToday, 1);
});

test('"today" starts at midnight India time', async (t) => {
  const app = await startTestServer({ clock: () => new Date('2026-12-23T09:00:00+05:30') });
  t.after(() => app.close());

  const insert = app.db.prepare("INSERT INTO leads (name, email, message, created_at) VALUES ('L', 'l@test.example', 'Hi', ?)");
  insert.run(new Date('2026-12-22T23:30:00+05:30').toISOString()); // yesterday
  insert.run(new Date('2026-12-23T00:30:00+05:30').toISOString()); // today

  const res = await app.request('/api/stats');
  assert.equal(res.body.leadsToday, 1);
});
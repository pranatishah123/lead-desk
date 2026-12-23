import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('listing leads uses the same few queries however many leads there are', async (t) => {
  const app = await startTestServer();
  t.after(() => app.close());
  addUser(app.db, { id: 1, role: 'admin', team: 'sales' });
  for (let id = 1; id <= 20; id++) {
    app.db.exec(`INSERT INTO leads (id, name, email, message, owner_id) VALUES (${id}, 'L', 'l@test.example', 'Hi', 1)`);
  }
  app.db.exec("INSERT INTO notes (lead_id, author_id, body, content) VALUES (1, 1, 'a', 'a'), (1, 1, 'b', 'b')");

  // Count every query the request makes
  let queries = 0;
  const prepare = app.db.prepare.bind(app.db);
  app.db.prepare = (sql) => {
    queries++;
    return prepare(sql);
  };

  const res = await app.request('/api/leads', { userId: 1 });

  // The results must still be right
  assert.equal(res.body.length, 20);
  assert.equal(res.body.find((lead) => lead.id === 1).notes_count, 2);
  assert.equal(res.body.find((lead) => lead.id === 2).notes_count, 0);
  assert.ok(res.body[0].owner_name);
  assert.ok(queries <= 2, `expected at most 2 queries, got ${queries}`);
});
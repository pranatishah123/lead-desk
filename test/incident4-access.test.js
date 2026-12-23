import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

// One sales lead (id 1) and one accounts lead (id 2)
async function setup(t, role) {
  const app = await startTestServer();
  t.after(() => app.close()); // stop the server even if a check fails
  addUser(app.db, { id: 2, role, team: 'sales' });
  app.db.exec(`INSERT INTO leads (id, name, email, message, team)
               VALUES (1, 'S', 's@test.example', 'Hi', 'sales'),
                      (2, 'A', 'a@test.example', 'Hi', 'accounts')`);
  return app;
}

test('a sales manager sees only sales leads', async (t) => {
  const app = await setup(t, 'manager');
  const list = await app.request('/api/leads', { userId: 2 });
  assert.deepEqual(list.body.map((lead) => lead.team), ['sales']);
});

for (const role of ['manager', 'member']) {
  test(`a sales ${role} cannot open or add notes to an accounts lead`, async (t) => {
    const app = await setup(t, role);
    const detail = await app.request('/api/leads/2', { userId: 2 });
    assert.equal(detail.status, 404);
    const note = await app.request('/api/leads/2/notes', { userId: 2, method: 'POST', body: { text: 'x' } });
    assert.equal(note.status, 404);
  });
}
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb, migrate } from '../server/db.js';
import { startTestServer } from './helpers.js';

test('the same form sent twice at once makes one lead and one email', async (t) => {
  const app = await startTestServer();
  t.after(() => app.close());

  const send = () =>
    app.request('/api/leads', {
      method: 'POST',
      body: { name: 'A', email: 'a@test.example', message: 'Hi', submission_id: 'same-form' },
    });
  const [first, second] = await Promise.all([send(), send()]);

  assert.equal(first.body.id, second.body.id);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
});

test('the database itself refuses a repeat, and old duplicates are kept', () => {
  // Database as it was before this fix, already holding a duplicate
  const oldDir = mkdtempSync(join(tmpdir(), 'migrations-'));
  for (const file of readdirSync('server/migrations').filter((f) => f < '006')) {
    copyFileSync(join('server/migrations', file), join(oldDir, file));
  }
  const db = openDb();
  migrate(db, oldDir);
  const add = "INSERT INTO leads (name, email, message, submission_id) VALUES ('L', 'l@test.example', 'Hi', 'x')";
  db.exec(add);
  db.exec(add);

  migrate(db);

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 2); // nothing deleted
  assert.throws(() => db.exec(add), /UNIQUE/);
});
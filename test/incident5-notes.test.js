import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openDb, migrate } from '../server/db.js';

test('notes written before the content column keep their text', () => {
  // 1. Make a temporary database as it looked BEFORE the new "content" box
  const oldDir = mkdtempSync(join(tmpdir(), 'migrations-'));
  for (const file of ['001_init.sql', '002_notes.sql']) {
    copyFileSync(join('server/migrations', file), join(oldDir, file));
  }
  const db = openDb();
  migrate(db, oldDir);

  // 2. Write an old note
  db.exec(`
    INSERT INTO users (id, name, email, role, team) VALUES (1, 'U', 'u@test.example', 'admin', 'sales');
    INSERT INTO leads (id, name, email, message) VALUES (1, 'L', 'l@test.example', 'Hi');
    INSERT INTO notes (lead_id, author_id, body) VALUES (1, 1, 'Called the client');
  `);

  // 3. Apply the remaining database changes
  migrate(db);

  // 4. The old text should now be in the new box
  assert.equal(db.prepare('SELECT content FROM notes').get().content, 'Called the client');
});

test('seeded notes have text', () => {
  // Fill a temporary database with sample data, then look for empty notes
  const path = join(mkdtempSync(join(tmpdir(), 'seed-')), 'seed.db');
  execFileSync(process.execPath, ['server/seed.js'], { env: { ...process.env, DB_PATH: path } });
  const { n } = openDb(path).prepare('SELECT COUNT(*) AS n FROM notes WHERE content IS NULL').get();
  assert.equal(n, 0);
});
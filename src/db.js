// Uses Node's built-in SQLite (node:sqlite), so no native packages need to be compiled.
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, 'db', f), 'utf8');

function openDb(file = process.env.DB_PATH || path.join(root, 'data', 'tasks.db')) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(read('schema.sql')); // idempotent: safe to run on every start
  return db;
}

function seedIfEmpty(db) {
  if (db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c === 0) db.exec(read('seed.sql'));
}

module.exports = { openDb, seedIfEmpty };

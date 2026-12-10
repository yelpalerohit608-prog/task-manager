const test = require('node:test');
const assert = require('node:assert');
const { openDb, seedIfEmpty } = require('../src/db');
const { createApp } = require('../src/app');

let server, base;
test.before(async () => {
  const db = openDb(':memory:');
  seedIfEmpty(db);
  server = createApp(db).listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/tasks`;
});
test.after(() => server.close());

const call = (path = '', method = 'GET', body) =>
  fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });

test('lists seeded tasks with pagination meta', async () => {
  const r = await call('?limit=3');
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.data.length, 3);
  assert.equal(j.meta.total, 8);
});

test('filters by status, priority and title search', async () => {
  assert.ok((await (await call('?status=done')).json()).data.every((t) => t.status === 'done'));
  assert.ok((await (await call('?priority=high')).json()).data.every((t) => t.priority === 'high'));
  const s = await (await call('?search=readme')).json();
  assert.equal(s.data.length, 1);
});

test('creates, reads, updates and deletes a task', async () => {
  const c = await call('', 'POST', { title: '  Test task ', priority: 'low', due_date: '2027-01-01' });
  assert.equal(c.status, 201);
  const t = await c.json();
  assert.equal(t.title, 'Test task');
  assert.equal(t.status, 'todo');

  const u = await call(`/${t.id}`, 'PUT', { title: 'Renamed', status: 'done', priority: 'high' });
  assert.equal((await u.json()).status, 'done');

  assert.equal((await call(`/${t.id}`, 'DELETE')).status, 204);
  assert.equal((await call(`/${t.id}`)).status, 404);
});

test('rejects invalid input with field errors', async () => {
  const r = await call('', 'POST', { title: '', status: 'nope', due_date: '2026-13-40' });
  const j = await r.json();
  assert.equal(r.status, 400);
  assert.ok(j.details.title && j.details.status && j.details.due_date);
});

test('returns 404 for a missing task and 400 for a bad id', async () => {
  assert.equal((await call('/99999')).status, 404);
  assert.equal((await call('/abc')).status, 400);
  assert.equal((await call('/99999', 'PUT', { title: 'x' })).status, 404);
});

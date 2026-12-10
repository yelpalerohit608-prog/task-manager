const express = require('express');
const path = require('path');
const { validateTask, STATUSES, PRIORITIES } = require('./validate');

const SORTS = {
  created_at: 'created_at',
  title: 'title COLLATE NOCASE',
  due_date: 'due_date IS NULL, due_date', // tasks without a date go last
  priority: "CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END",
};

function createApp(db) {
  const app = express();
  app.use(express.json({ limit: '50kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const parseId = (req, res) => {
    if (!/^\d+$/.test(req.params.id)) {
      res.status(400).json({ error: 'Task id must be a positive integer.' });
      return null;
    }
    return Number(req.params.id);
  };
  const getTask = (id) => db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  const notFound = (res) => res.status(404).json({ error: 'Task not found.' });
  const invalid = (res, errors) => res.status(400).json({ error: 'Validation failed.', details: errors });

  // List with filters, search, sort, pagination
  app.get('/api/tasks', (req, res) => {
    const { status, priority, search = '', sort = 'created_at', order = 'desc' } = req.query;
    if (status && !STATUSES.includes(status)) return invalid(res, { status: 'Invalid status filter.' });
    if (priority && !PRIORITIES.includes(priority)) return invalid(res, { priority: 'Invalid priority filter.' });
    if (!SORTS[sort]) return invalid(res, { sort: `Sort must be one of: ${Object.keys(SORTS).join(', ')}.` });

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const dir = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const where = [];
    const params = [];
    if (status) { where.push('status = ?'); params.push(status); }
    if (priority) { where.push('priority = ?'); params.push(priority); }
    if (String(search).trim()) {
      const like = '%' + String(search).trim().replace(/[\\%_]/g, '\\$&') + '%';
      where.push("title LIKE ? ESCAPE '\\'");
      params.push(like);
    }
    const clause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const total = db.prepare(`SELECT COUNT(*) AS c FROM tasks ${clause}`).get(...params).c;
    const data = db
      .prepare(`SELECT * FROM tasks ${clause} ORDER BY ${SORTS[sort]} ${dir}, id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, (page - 1) * limit);

    res.json({ data, meta: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } });
  });

  app.post('/api/tasks', (req, res) => {
    const { errors, value } = validateTask(req.body);
    if (Object.keys(errors).length) return invalid(res, errors);
    const info = db
      .prepare('INSERT INTO tasks (title, description, status, priority, due_date) VALUES (@title, @description, @status, @priority, @due_date)')
      .run(value);
    res.status(201).json(getTask(info.lastInsertRowid));
  });

  app.get('/api/tasks/:id', (req, res) => {
    const id = parseId(req, res); if (id === null) return;
    const task = getTask(id);
    return task ? res.json(task) : notFound(res);
  });

  app.put('/api/tasks/:id', (req, res) => {
    const id = parseId(req, res); if (id === null) return;
    if (!getTask(id)) return notFound(res);
    const { errors, value } = validateTask(req.body);
    if (Object.keys(errors).length) return invalid(res, errors);
    db.prepare("UPDATE tasks SET title=@title, description=@description, status=@status, priority=@priority, due_date=@due_date, updated_at=datetime('now') WHERE id=@id")
      .run({ ...value, id });
    res.json(getTask(id));
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const id = parseId(req, res); if (id === null) return;
    const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    return info.changes ? res.status(204).end() : notFound(res);
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

  // Malformed JSON and unexpected errors
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return app;
}

module.exports = { createApp };

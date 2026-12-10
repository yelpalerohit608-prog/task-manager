const STATUSES = ['todo', 'in_progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];

function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Returns { errors, value }. errors is an object keyed by field name.
function validateTask(body) {
  const errors = {};
  const b = body && typeof body === 'object' ? body : {};
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  const status = b.status ?? 'todo';
  const priority = b.priority ?? 'medium';
  const due = b.due_date === '' || b.due_date == null ? null : b.due_date;

  if (!title) errors.title = 'Title is required.';
  else if (title.length > 120) errors.title = 'Title must be 120 characters or fewer.';
  if (b.description != null && typeof b.description !== 'string') errors.description = 'Description must be text.';
  else if (description.length > 1000) errors.description = 'Description must be 1000 characters or fewer.';
  if (!STATUSES.includes(status)) errors.status = `Status must be one of: ${STATUSES.join(', ')}.`;
  if (!PRIORITIES.includes(priority)) errors.priority = `Priority must be one of: ${PRIORITIES.join(', ')}.`;
  if (due !== null && !(typeof due === 'string' && isValidDate(due))) errors.due_date = 'Due date must be a valid date (YYYY-MM-DD).';

  return { errors, value: { title, description, status, priority, due_date: due } };
}

module.exports = { validateTask, STATUSES, PRIORITIES };

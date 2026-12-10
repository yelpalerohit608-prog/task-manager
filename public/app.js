(() => {
  const $ = (id) => document.getElementById(id);
  const LABELS = { todo: 'To do', in_progress: 'In progress', done: 'Done', low: 'Low', medium: 'Medium', high: 'High' };
  const state = { page: 1, editingId: null, deleteId: null };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  async function api(path, opts = {}) {
    const res = await fetch('/api/tasks' + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
    if (res.status === 204) return null;
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(body.error || 'Request failed.'); e.details = body.details; throw e; }
    return body;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
  }

  function formatDue(d) {
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const today = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; };

  function card(t) {
    const li = el('li', 'task ' + t.status);
    li.append(el('h3', '', t.title));
    if (t.description) li.append(el('p', '', t.description));
    const meta = el('div', 'meta');
    meta.append(el('span', 'badge ' + t.status, LABELS[t.status]), el('span', 'badge ' + t.priority, LABELS[t.priority] + ' priority'));
    if (t.due_date) {
      const late = t.status !== 'done' && t.due_date < today();
      meta.append(el('span', late ? 'overdue' : '', (late ? 'Overdue: ' : 'Due ') + formatDue(t.due_date)));
    }
    li.append(meta);
    const actions = el('div', 'task-actions');
    const edit = el('button', 'btn', 'Edit'); edit.onclick = () => openForm(t);
    const del = el('button', 'btn', 'Delete'); del.onclick = () => askDelete(t);
    actions.append(edit, del); li.append(actions);
    return li;
  }

  async function load() {
    const [sort, order] = $('fSort').value.split(':');
    const q = new URLSearchParams({ page: state.page, limit: 10, sort, order });
    if ($('search').value.trim()) q.set('search', $('search').value.trim());
    if ($('fStatus').value) q.set('status', $('fStatus').value);
    if ($('fPriority').value) q.set('priority', $('fPriority').value);

    const msg = $('message'); msg.className = ''; msg.textContent = 'Loading tasks…';
    try {
      const { data, meta } = await api('?' + q);
      if (state.page > meta.pages) { state.page = meta.pages; return load(); }
      $('list').replaceChildren(...data.map(card));
      const filtered = q.has('search') || q.has('status') || q.has('priority');
      msg.textContent = data.length ? '' : filtered ? 'No tasks match your filters. Try clearing them.' : 'No tasks yet. Add your first task to get started.';
      renderPager(meta);
    } catch (e) {
      $('list').replaceChildren(); $('pager').replaceChildren();
      msg.className = 'error'; msg.textContent = 'Could not load tasks. ' + e.message;
      const retry = el('button', 'btn', 'Try again'); retry.onclick = load;
      msg.append(document.createElement('br'), retry);
    }
  }

  function renderPager(m) {
    const p = $('pager'); p.replaceChildren();
    if (m.pages <= 1) return;
    const prev = el('button', 'btn', 'Previous'); prev.disabled = m.page <= 1; prev.onclick = () => { state.page--; load(); };
    const next = el('button', 'btn', 'Next'); next.disabled = m.page >= m.pages; next.onclick = () => { state.page++; load(); };
    p.append(prev, el('span', '', `Page ${m.page} of ${m.pages} (${m.total} tasks)`), next);
  }

  // ---- Form ----
  const form = $('form');
  function clearErrors() { document.querySelectorAll('.err').forEach((n) => (n.textContent = '')); }
  function openForm(task) {
    state.editingId = task ? task.id : null;
    clearErrors(); form.reset();
    $('formTitle').textContent = task ? 'Edit task' : 'Add task';
    if (task) for (const k of ['title', 'description', 'status', 'priority']) form.elements[k].value = task[k];
    form.elements.due_date.value = task?.due_date || '';
    $('formDialog').showModal(); form.elements.title.focus();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors();
    const body = Object.fromEntries(new FormData(form));
    if (!body.title.trim()) { document.querySelector('[data-for=title]').textContent = 'Title is required.'; return; }
    const btn = $('saveBtn'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const editing = state.editingId;
      await api(editing ? `/${editing}` : '', { method: editing ? 'PUT' : 'POST', body: JSON.stringify(body) });
      $('formDialog').close(); toast(editing ? 'Task updated.' : 'Task added.'); load();
    } catch (err) {
      if (err.details) for (const [f, m] of Object.entries(err.details)) { const n = document.querySelector(`[data-for=${f}]`); if (n) n.textContent = m; }
      else $('formError').textContent = err.message;
    } finally { btn.disabled = false; btn.textContent = 'Save task'; }
  });

  // ---- Delete with confirmation ----
  function askDelete(t) { state.deleteId = t.id; $('confirmText').textContent = `“${t.title}” will be removed permanently.`; $('confirmDialog').showModal(); }
  $('confirmNo').onclick = () => $('confirmDialog').close();
  $('confirmYes').onclick = async () => {
    const btn = $('confirmYes'); btn.disabled = true;
    try { await api(`/${state.deleteId}`, { method: 'DELETE' }); toast('Task deleted.'); }
    catch (e) { toast(e.message); }
    finally { btn.disabled = false; $('confirmDialog').close(); load(); }
  };

  $('addBtn').onclick = () => openForm(null);
  $('cancelBtn').onclick = () => $('formDialog').close();
  let timer;
  $('search').oninput = () => { clearTimeout(timer); timer = setTimeout(() => { state.page = 1; load(); }, 300); };
  for (const id of ['fStatus', 'fPriority', 'fSort']) $(id).onchange = () => { state.page = 1; load(); };

  load();
})();

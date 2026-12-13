const {save, startStorage} = (() => {
  const stateKey = 'baby-v1';
  const pendingPrefix = 'baby-v1-pending:';
  const pendingKey = pendingPrefix + Date.now() + '-' + Math.random().toString(36).slice(2);
  const familyServer = Boolean(document.querySelector('meta[name="family-server"]'));
  const fields = {done: false, booked: false, appt: '', note: ''};
  let previous;
  let pending = {};
  let busy = false;
  let redraw = false;
  let lastSavedLocally = true;

  function warn(message) {
    $('#saveWarning').textContent = message;
  }

  function writeLocal() {
    try {
      localStorage.setItem(stateKey, JSON.stringify(state));
      lastSavedLocally = true;
    } catch {
      lastSavedLocally = false;
    }
  }

  function refresh() {
    if (!redraw || document.activeElement?.matches('input[type=date],textarea,select')) return;
    redraw = false;
    render();
  }

  function recordValues(record) {
    return Object.entries(fields).map(([field, defaultValue]) => record?.[field] ?? defaultValue);
  }

  function install(next, persist) {
    if (JSON.stringify(next) !== JSON.stringify(state)) {
      const dueChanged = next.due !== state.due;
      const recordsChanged = [...new Set([...Object.keys(state.records), ...Object.keys(next.records)])]
        .some(key => {
          const old = recordValues(state.records[key]);
          return recordValues(next.records[key]).some((value, index) => value !== old[index]);
        });
      state = next;
      previous = structuredClone(state);
      redraw ||= dueChanged || recordsChanged;
      refresh();
    }
    if (persist) writeLocal();
  }

  function queueChanges() {
    if (previous.due !== state.due || previous.dueAt !== state.dueAt) {
      pending.due = {value: state.due, at: state.dueAt};
    }

    const keys = new Set([...Object.keys(previous.records), ...Object.keys(state.records)]);
    for (const key of keys) {
      const record = state.records[key];
      const old = previous.records[key];
      if (!record) {
        pending[key] = {value: null, at: Math.max(Date.now(), old.at + 1)};
        continue;
      }
      const value = pending[key]?.value ?? {...fields, at: 0};
      value.times ??= Object.fromEntries(Object.keys(fields).map(field => [field, value.at]));
      for (const [field, defaultValue] of Object.entries(fields)) {
        const at = record.times?.[field] ?? record.at;
        const oldAt = old?.times?.[field] ?? old?.at ?? 0;
        const fieldValue = record[field] ?? defaultValue;
        if (at === oldAt && fieldValue === (old?.[field] ?? defaultValue)) continue;
        value[field] = fieldValue;
        value.times[field] = at;
        value.at = Math.max(value.at, at);
        pending[key] = {value, at: value.at};
      }
    }

    try {
      if (Object.keys(pending).length) localStorage.setItem(pendingKey, JSON.stringify(pending));
      return true;
    } catch {
      return false;
    }
  }

  function save() {
    writeLocal();
    const queuedLocally = !familyServer || queueChanges();
    previous = structuredClone(state);
    warn(lastSavedLocally && queuedLocally ? '' : '本机存储失败，请及时导出记录。');
    if (familyServer) void sync();
  }

  function readPending() {
    const entries = new Map();
    try {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key?.startsWith(pendingPrefix)) entries.set(key, localStorage.getItem(key));
      }
    } catch {}
    if (Object.keys(pending).length) entries.set(pendingKey, JSON.stringify(pending));
    return entries;
  }

  function applyPending(remote, entries) {
    const changes = [];
    for (const entry of entries.values()) {
      for (const [key, edit] of Object.entries(JSON.parse(entry) ?? {})) {
        changes.push({key, ...edit});
      }
    }

    let next = structuredClone(remote);
    for (const {key, value, at} of changes.sort((a, b) => a.at - b.at)) {
      if (key === 'due') {
        if (at > next.dueAt) {
          next.due = value;
          next.dueAt = at;
        }
      } else if (value === null) {
        if (at > (next.records[key]?.at ?? -Infinity)) delete next.records[key];
      } else {
        next = merge(next, {...next, records: {[key]: value}});
      }
    }
    if (!valid(next)) throw Error('invalid local state');
    return next;
  }

  async function request(options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('/api/state', {...options, cache: 'no-store', signal: controller.signal});
      if (!response.ok && response.status !== 409) throw Error('network error');
      return {status: response.status, data: await response.json()};
    } finally {
      clearTimeout(timeout);
    }
  }

  function acknowledge(entries) {
    for (const [key, entry] of entries) {
      if (key === pendingKey && entry === JSON.stringify(pending)) pending = {};
      try {
        if (localStorage.getItem(key) === entry) localStorage.removeItem(key);
      } catch {}
    }
  }

  async function sync() {
    if (busy) return;
    busy = true;
    try {
      let {data: remote} = await request();
      for (let attempt = 0; attempt < 5; attempt++) {
        if (!valid(remote.state) || !Number.isSafeInteger(remote.rev)) throw Error('invalid response');
        const entries = readPending();
        const next = applyPending(remote.state, entries);
        if (JSON.stringify(next) !== JSON.stringify(remote.state)) {
          const result = await request({
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({rev: remote.rev, state: next})
          });
          if (result.status === 409) {
            remote = result.data;
            continue;
          }
          remote = {state: next, rev: result.data.rev};
        }
        acknowledge(entries);
        const remaining = readPending();
        install(applyPending(remote.state, remaining), true);
        if (lastSavedLocally && !remaining.size) warn('');
        if (!lastSavedLocally) warn('本机存储失败，请及时导出记录。');
        if (remaining.size) continue;
        $('#mode').textContent = '家庭共享 · 已同步到家中电脑';
        return;
      }
      $('#mode').textContent = '家庭共享 · 等待下次同步';
    } catch {
      $('#mode').textContent = lastSavedLocally ? '家庭共享连接中断 · 本机副本已保留' : '家庭共享连接中断';
    } finally {
      busy = false;
    }
  }

  function startStorage() {
    previous = structuredClone(state);
    window.addEventListener('storage', event => {
      if (event.key !== stateKey || !event.newValue) return;
      try {
        const next = JSON.parse(event.newValue);
        if (!valid(next)) return;
        if (familyServer) {
          void sync();
        } else {
          // An explicit restore also removes visits absent from the backup.
          if ((next.restoredAt || 0) < (state.restoredAt || 0)) return;
          const restored = (next.restoredAt || 0) > (state.restoredAt || 0);
          install(restored ? next : merge(next, state), false);
        }
      } catch {}
    });
    window.addEventListener('focusout', () => setTimeout(refresh, 0));
    if (!familyServer) return;

    // Preserve the first local snapshot before the new server sync takes over.
    try {
      const key = 'baby-before-sync';
      if (localStorage.getItem(key) === null) {
        localStorage.setItem(key, state.due || Object.keys(state.records).length ? JSON.stringify(state) : '');
      }
      const snapshot = localStorage.getItem(key);
      if (snapshot) {
        const button = document.createElement('button');
        button.textContent = '导出升级前的本机记录';
        button.onclick = () => download('孕期记录-升级前.json',snapshot,'application/json');
        $('.actions').append(button);
      }
    } catch {
      if (state.due || Object.keys(state.records).length) {
        warn('无法备份原有记录，已暂停共享。请导出记录，检查存储空间后重新打开。');
        return;
      }
    }
    $('#mode').textContent = '正在连接家庭共享';
    $('#sharing').textContent = '家庭共享记录保存于家中电脑。页面每 5 秒尝试同步，离线修改会在重新连接后同步。请妥善保管家庭链接。';
    window.addEventListener('online', sync);
    void sync();
    setInterval(sync, 5000);
  }

  return {save, startStorage};
})();

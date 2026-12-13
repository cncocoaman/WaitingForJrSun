const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
let state = {schema:1, due:'', dueAt:0, records:{}};
let filter = 'all';
let shownDay;
try {
  const saved = JSON.parse(localStorage.getItem('baby-v1'));
  if (valid(saved)) state = saved;
  else if (saved) $('#saveWarning').textContent = '无法读取原记录，请先检查备份。';
} catch {
  $('#saveWarning').textContent = '无法读取本机记录，请检查浏览器存储设置。';
}

function visit(plan) {
  const [id, title] = plan;
  const r = state.records[id] || fieldsDefault;
  const d = dates(plan);
  const date = r.appt || d.date;
  const outside = r.appt && (date < d.start || date > d.end);
  const label = r.appt ? '实际预约' : r.booked ? '已预约，待填日期' : '建议日期';
  return {plan,id,title,r,d,date,outside,label,ask:add(d.date,-plan[9])};
}
function weekday(day) {
  return '周' + '日一二三四五六'[parse(day).getUTCDay()];
}
function jump(item, text) {
  return `<button data-jump="${item.id}">${text} <span aria-hidden="true">→</span></button>`;
}
function overview(visits, day) {
  const pending = visits.filter(v => !v.r.done);
  const next = pending.find(v => v.date >= day);
  const past = pending.filter(v => v.date < day);
  const ask = pending.filter(v => !v.r.booked && !v.r.appt && v.ask <= day && v.date >= day)
    .sort((a,b) => a.ask.localeCompare(b.ask));
  const lines = [];
  if (next) {
    const days = (+parse(next.date) - parse(day)) / DAY;
    const when = days === 0 ? '今天' : days === 1 ? '明天' : `还有 ${days} 天`;
    lines.push(`<div class="upcoming"><div><small>下次安排 · ${when}</small>
      <h2>${next.title}</h2><div>${next.label} · ${next.date} ${weekday(next.date)}</div>
      ${next.outside ? '<strong>超出参考窗口，请与医生确认</strong>' : ''}</div>
      ${jump(next,'查看记录')}</div>`);
    for (const item of pending.filter(v => v !== next && v.date === next.date)) {
      lines.push(jump(item, '同日 · ' + item.title));
    }
  } else {
    lines.push(pending.length ? '<h2>暂无后续安排</h2>请与医生确认后续计划。' : '<h2>计划已全部完成</h2>后续安排请与医生确认。');
  }
  if (ask.length) {
    lines.push(jump(ask[0], '可咨询预约 · ' + ask[0].title + (ask.length > 1 ? ` 等 ${ask.length} 项` : '')));
  }
  if (past.length) {
    const latest = past.at(-1);
    lines.push(jump(latest, `日期已过 · ${past.length} 项待核对 · ${latest.title}`));
  }
  $('#next').innerHTML = lines.join('');
}
function card({plan,id,title,r,d,date,outside,label,ask}, day) {
  const notice = date < day ? (d.end < day ? '窗口已过，请与医生核对' : '日期已过，请核对记录') :
    !r.appt && !r.booked && ask <= day ? '可咨询预约' : '';
  return `<article class="card ${r.done?'done':''}" data-id="${id}" tabindex="-1">
    <div class="date">${date.slice(5).replace('-', ' / ')}<small>${date.slice(0,4)} · ${weekday(date)}</small>
    <small>${label}</small><small>${week(date)}</small></div>
    <div class="detail">
    <button type="button" class="help-button" data-help="${id}" aria-label="了解${title}" aria-haspopup="dialog">检查说明</button>
    <h3>${title}</h3>
    ${r.done ? '<span class="badge complete">已完成</span>' : (plan[8]?'<span class="badge">重点检查</span> ':'') +
      (notice ? `<span class="badge warn">${notice}</span>` : '')}
    <p class="muted">参考窗口 ${d.start} 至 ${d.end}（${plan[4]}周${plan[5]?'+'+plan[5]:''} 至 ${plan[6]}周${plan[7]?'+'+plan[7]:''}）</p>
    ${outside ? '<p class="warn">实际预约超出参考窗口，请与医生确认。</p>' : ''}
    <p>${plan[10]}</p>
    ${!r.done && !r.appt && !r.booked && date >= day ? `<p class="muted">建议从 ${ask} 起咨询预约，具体放号时间请向医院确认。</p>` : ''}
    <div class="fields">
      <label><input type="checkbox" data-field="booked" ${r.booked?'checked':''}>已预约</label>
      <label><input type="checkbox" data-field="done" ${r.done?'checked':''}>已完成</label>
      <label>实际预约 <input type="date" min="2000-01-01" max="2099-12-31" data-field="appt" value="${r.appt}"></label>
    </div>
    <textarea maxlength="5000" data-field="note" aria-label="${title}备注" placeholder="记下医院、要问医生的问题或检查结果…">${escape(r.note)}</textarea>
    </div></article>`;
}
function render() {
  const day = shownDay = today();
  const ready = Boolean(state.due);
  $('#today').textContent = day;
  $('#week').textContent = ready ? week(day) : '待填写';
  $('#dueDisplay').textContent = state.due || '待填写';
  if (!$('#due').dataset.draft) $('#due').value = state.due;
  $('.stats').hidden = !ready;
  $('#timeline').hidden = !ready;
  const days = ready && (+parse(state.due) - parse(day)) / DAY;
  $('#countLabel').textContent = !ready ? '从今天起' : days < 0 ? '已过预产期' : '距离预产期';
  $('#countdown').textContent = ready ? Math.abs(days)+' 天' : '一起记录';
  if (!ready) {
    $('#cards').replaceChildren();
    $('#next').innerHTML = `<h2>从预产期开始</h2><p>填入预产期，查看今天的孕周、产检计划和预约提醒。已有记录可以直接导入。</p>
      <a class="button" href="#settings">填写预产期</a> <button data-import>导入记录</button>`;
    return;
  }
  const visits = PLAN.map(visit).sort((a,b) => a.date.localeCompare(b.date));
  const count = visits.filter(v => v.r.done).length;
  $('#progress').textContent = count + ' / ' + PLAN.length;
  $('#bar').max = PLAN.length;
  $('#bar').value = count;
  overview(visits,day);
  document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed',b.dataset.filter === filter));
  const visible = visits.filter(v => filter === 'all' || filter === 'key' && v.plan[8] ||
    filter === 'done' && v.r.done || filter === 'pending' && !v.r.done);
  $('#cards').innerHTML = visible.map(item => card(item,day)).join('') ||
    `<p class="empty">${filter === 'done' ? '暂时没有已完成的项目。完成检查后，勾选「已完成」即可。' : '没有未完成的项目。'}</p>`;
}
function msg(text) {
  $('#message').textContent = text;
}
function updateRecord(e) {
  const input = e.target;
  const field = input.dataset.field;
  const id = input.closest('[data-id]')?.dataset.id;
  if (!fieldNames.includes(field) || !id) return;
  if (!input.checkValidity()) return input.reportValidity();
  const r = state.records[id] ||= {...fieldsDefault,at:0};
  const value = input.type === 'checkbox' ? input.checked : input.value;
  if (r[field] === value) return;
  if (field === 'booked' && !value && r.appt &&
      !confirm('取消预约会同时清除实际预约日期，是否继续？')) {
    input.checked = true;
    return;
  }
  r.times = fieldTimes(r);
  r.at = Math.max(Date.now(),r.at + 1);
  r[field] = value;
  r.times[field] = r.at;
  if (field === 'appt' && value) {
    r.booked = true;
    r.times.booked = r.at;
  }
  if (field === 'booked' && !value && r.appt) {
    r.appt = '';
    r.times.appt = r.at;
  }
  save();
  if (field === 'note') return;
  const top = input.getBoundingClientRect().top;
  render();
  const replacement = $(`[data-id="${id}"] [data-field="${field}"]`);
  if (replacement) {
    if (field !== 'appt') replacement.focus({preventScroll:true});
    window.scrollBy({top:replacement.getBoundingClientRect().top-top,behavior:'instant'});
  }
}
$('#cards').addEventListener('input',e => {
  if (e.target.dataset.field === 'note') updateRecord(e);
});
$('#cards').addEventListener('change', e => {
  if (e.target.dataset.field !== 'note') updateRecord(e);
});
document.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => {
  filter = b.dataset.filter;
  render();
});
$('#next').onclick = event => {
  if (event.target.closest('[data-import]')) return $('#import').click();
  const id = event.target.closest('[data-jump]')?.dataset.jump;
  if (!id) return;
  filter = 'all';
  render();
  const target = $(`[data-id="${id}"]`);
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
};
$('nav a').onclick = e => {
  if (!state.due) {
    e.preventDefault();
    $('#due').focus();
  }
};
$('#due').oninput = () => $('#due').dataset.draft = '1';
$('#dueForm').onsubmit = e => {
  e.preventDefault();
  const value = $('#due').value;
  if (!validDate(value)) return msg('请输入有效的预产期。');
  state.due = value;
  state.dueAt = Math.max(Date.now(),state.dueAt + 1);
  delete $('#due').dataset.draft;
  save();
  render();
  msg('已更新计划。请核对实际预约，并替换手机日历中的旧事件。');
  $('#next').scrollIntoView({block:'center'});
};
function download(name,data,type) {
  const url = URL.createObjectURL(new Blob([data],{type}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
$('#export').onclick = () => download('孕期记录-'+today()+'.json',JSON.stringify(state,null,2),'application/json');
$('#chooseFile').onclick = () => $('#import').click();
$('#import').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    if (f.size > 1000000) throw Error();
    const incoming = JSON.parse(await f.text());
    if (!valid(incoming)) throw Error();
    localStorage.setItem('baby-backup',JSON.stringify(state));
    if (!state.due && incoming.due) {
      incoming.dueAt = Math.max(Date.now(), state.dueAt + 1, incoming.dueAt);
    }
    state = merge(state,incoming);
    delete $('#due').dataset.draft;
    save();
    render();
    msg('已合并记录，导入前的版本已备份。');
  } catch {
    msg('导入失败，请确认文件格式、日期和本机存储空间。');
  }
  $('#message').scrollIntoView({block:'center'});
  e.target.value = '';
};
$('#backup').onclick = () => {
  try {
    const backup = JSON.parse(localStorage.getItem('baby-backup'));
    if (!valid(backup)) throw Error();
    if (!confirm('将用导入前的备份覆盖当前记录。家庭共享模式下也会同步此更改，确定恢复吗？')) return;
    const stamp = Math.max(Date.now(),state.dueAt+1,...Object.values(state.records).map(r=>r.at+1));
    state = backup;
    state.restoredAt = stamp;
    state.dueAt = stamp;
    for (const r of Object.values(state.records)) {
      r.at = stamp;
      delete r.times;
    }
    delete $('#due').dataset.draft;
    save();
    render();
    msg('已恢复导入前的备份。');
  } catch {
    msg('没有可恢复的有效备份。');
  }
};
function checkDay() {
  if (today() !== shownDay && !document.activeElement?.matches('input[type=date],textarea')) render();
}
render();
startStorage();
setInterval(checkDay,60000);
window.addEventListener('pageshow',checkDay);
window.addEventListener('focusout', () => setTimeout(checkDay,0));
document.addEventListener('visibilitychange',checkDay);

/* ============================================================
   视图 · 待办 / 事务
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, T = window.Tasks, UI = window.UI;
  const esc = U.esc;

  let editing = null;
  let tab = 'all';

  function prioPill(p) {
    const n = Number(p) || 0;
    if (!n) return '';
    return '<span class="pill ' + (n > 1 ? 'bad' : 'warn') + '">' + (n > 1 ? '紧急' : '重要') + '</span>';
  }

  function taskRow(t, date, opts) {
    const o = opts || {};
    const done = T.isDone(t, date);
    const streak = t.repeat ? T.streak(t) : 0;
    return '<div class="row-item' + (done ? ' is-done' : '') + '" data-id="' + esc(t.id) + '">' +
      '<button class="check' + (done ? ' is-on' : '') + '" data-act="task:toggle" data-id="' + esc(t.id) + '" data-date="' + date + '" aria-label="完成">' + U.svgIcon('check') + '</button>' +
      '<div class="row-main">' +
      '<div class="row-title">' + prioPill(t.priority) + '<span class="truncate">' + esc(t.title) + '</span></div>' +
      '<div class="row-sub">' +
      (t.repeat ? '<span class="pill accent">' + T.label(t) + '</span> ' : '') +
      (streak > 1 ? '<span class="pill warn">' + U.svgIcon('flame') + streak + ' 天</span> ' : '') +
      (t.note ? esc(t.note) : '') +
      (!t.repeat && !o.hideDate ? U.dateShort(t.date) + ' ' + U.weekday(t.date) : '') +
      '</div></div>' +
      '<span class="row-actions">' +
      '<button class="icon-btn" data-act="task:edit" data-id="' + esc(t.id) + '" title="编辑">' + U.svgIcon('edit') + '</button>' +
      '<button class="icon-btn is-danger" data-act="task:del" data-id="' + esc(t.id) + '" title="删除">' + U.svgIcon('trash') + '</button></span>' +
      '</div>';
  }

  function habitRow(t) {
    const today = U.todayKey();
    const week = U.rangeKeys(U.addDays(today, -6), today);
    const dots = week.map((d) => {
      const due = T.dueOn(t, d);
      const done = due && T.isDone(t, d);
      return '<i class="habit-dot ' + (done ? 'is-done' : due ? 'is-due' : 'is-na') + '" title="' + U.dateShort(d) + (done ? ' 完成' : due ? ' 未完成' : ' 非计划日') + '"></i>';
    }).join('');
    const rate = T.monthRate(t, U.monthOf(today));
    const doneToday = T.isDone(t, today);
    return '<div class="habit-row' + (doneToday ? ' is-done' : '') + '">' +
      '<button class="check' + (doneToday ? ' is-on' : '') + '" data-act="task:toggle" data-id="' + esc(t.id) + '" data-date="' + today + '">' + U.svgIcon('check') + '</button>' +
      '<div class="row-main"><div class="row-title"><span class="truncate">' + esc(t.title) + '</span></div>' +
      '<div class="row-sub">' + T.label(t) + ' · 连续 ' + T.streak(t) + ' 天 · 本月 ' + rate.done + '/' + rate.due + '</div></div>' +
      '<div class="habit-week">' + dots + '</div>' +
      '<div class="habit-rate"><b class="num">' + rate.rate + '%</b><span>本月</span></div>' +
      '<span class="row-actions"><button class="icon-btn" data-act="task:edit" data-id="' + esc(t.id) + '" title="编辑">' + U.svgIcon('edit') + '</button>' +
      '<button class="icon-btn is-danger" data-act="task:del" data-id="' + esc(t.id) + '" title="删除">' + U.svgIcon('trash') + '</button></span>' +
      '</div>';
  }

  function render() {
    const today = U.todayKey();
    const all = S.s.tasks.filter((t) => !t.archived);
    const todayList = T.todayList(today);
    const doneToday = todayList.filter((t) => T.isDone(t, today));
    const openToday = todayList.filter((t) => !T.isDone(t, today));
    const overdue = all.filter((t) => !t.repeat && t.date && t.date < today && !t.done);
    const undated = all.filter((t) => !t.repeat && !t.date && !t.done);
    const upcoming = T.upcoming(7).filter((x) => !x.task.repeat);
    const habits = all.filter((t) => t.repeat);
    const doneRecent = all.filter((t) => !t.repeat && t.done).sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || ''))).slice(0, 12);
    const maxStreak = habits.length ? Math.max(...habits.map((t) => T.streak(t))) : 0;
    const monthRates = habits.map((t) => T.monthRate(t, U.monthOf(today)));
    const monthRate = monthRates.length ? Math.round(U.avg(monthRates.map((r) => r.rate))) : 0;

    const todayCard = '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('today') + '今天</div><div class="card-sub">' + openToday.length + ' 项待办 · ' + doneToday.length + ' 项已完成</div></div>' +
      '<button class="btn btn-sm" data-act="task:add">' + U.svgIcon('plus') + '新增</button></div>' +
      '<form class="quick-line" data-form-act="task:quick-submit">' +
      '<input id="task-quick" placeholder="加一件今天要做的事，回车保存" autocomplete="off" data-fkey="task-quick">' +
      '<button type="submit" class="btn btn-soft btn-sm">添加</button></form>' +
      '<div class="rows">' +
      (todayList.length ? todayList.slice().sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0) || (T.isDone(a, today) - T.isDone(b, today))).map((t) => taskRow(t, today, { hideDate: true })).join('') : '<div class="empty">' + U.svgIcon('task') + '<p>今天还没有安排</p></div>') +
      '</div></div>';

    const overdueCard = (overdue.length || undated.length) ? '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('bell') + '待跟进</div><div class="card-sub">' + (overdue.length ? '逾期 ' + overdue.length + ' 项' : '') + (undated.length ? (overdue.length ? ' · ' : '') + '未排期 ' + undated.length + ' 项' : '') + '</div></div></div>' +
      '<div class="rows">' + overdue.slice(0, 8).map((t) => taskRow(t, today)).join('') + undated.slice(0, 8).map((t) => taskRow(t, today, { hideDate: true })).join('') + '</div></div>' : '';

    const habitCard = '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('flame') + '习惯打卡</div><div class="card-sub">' + (habits.length ? '最近 7 天 · 最长连续 ' + maxStreak + ' 天' : '把重复的事设成习惯，自动累计') + '</div></div>' +
      '<button class="btn btn-sm" data-act="task:add">' + U.svgIcon('plus') + '新增</button></div>' +
      (habits.length ? '<div class="habits">' + habits.map(habitRow).join('') + '</div>' : '<div class="empty">' + U.svgIcon('flame') + '<p>还没有重复事项</p><button class="btn btn-soft btn-sm" data-act="task:add">创建习惯</button></div>') +
      '</div>';

    const upcomingCard = '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('calendar') + '接下来 7 天</div><div class="card-sub">' + (upcoming.length ? upcoming.length + ' 项安排' : '没有新的安排') + '</div></div></div>' +
      (upcoming.length ? '<div class="rows">' + upcoming.slice(0, 12).map((x) => taskRow(x.task, x.date)).join('') + '</div>' : '<div class="empty">' + U.svgIcon('calendar') + '<p>未来一周还很空闲</p></div>') +
      '</div>';

    const doneCard = '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('check') + '最近完成</div><div class="card-sub">' + doneRecent.length + ' 项</div></div></div>' +
      (doneRecent.length ? '<div class="rows">' + doneRecent.map((t) => taskRow(t, today)).join('') + '</div>' : '<div class="empty">' + U.svgIcon('check') + '<p>完成的待办会出现在这里</p></div>') +
      '</div>';

    return '<div class="grid cols-4">' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">今日待办</span><span class="kpi-value">' + openToday.length + '<small>项</small></span><span class="kpi-sub">已完成 ' + doneToday.length + '</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">逾期</span><span class="kpi-value" style="' + (overdue.length ? 'color:var(--bad)' : '') + '">' + overdue.length + '<small>项</small></span><span class="kpi-sub">' + (overdue.length ? '尽快处理' : '没有拖欠') + '</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">最长连续</span><span class="kpi-value">' + maxStreak + '<small>天</small></span><span class="kpi-sub">' + (habits.length ? habits.length + ' 个习惯' : '暂无习惯') + '</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">本月打卡率</span><span class="kpi-value">' + monthRate + '<small>%</small></span><span class="kpi-sub">' + (habits.length ? '按计划日计算' : '—') + '</span></div></div>' +
      '</div>' +
      '<div class="grid cols-2" style="margin-top:16px">' + todayCard + habitCard + '</div>' +
      '<div class="grid cols-2" style="margin-top:16px">' + upcomingCard + doneCard + '</div>' +
      (overdueCard ? '<div style="margin-top:16px">' + overdueCard + '</div>' : '');
  }

  /* ---------- 弹窗 ---------- */
  function openEdit(id, defaults) {
    const t = id ? S.task(id) : null;
    const dlg = document.getElementById('dlg-task');
    const form = document.getElementById('form-task');
    document.getElementById('task-error').hidden = true;
    editing = t ? t.id : null;
    document.getElementById('task-title').textContent = t ? '编辑事务' : '新增事务';
    form.title.value = t ? t.title : ((defaults && defaults.title) || '');
    form.date.value = t ? (t.date || '') : U.todayKey();
    form.priority.value = String(t ? (Number(t.priority) || 0) : 0);
    form.repeat.value = t ? (t.repeat || '') : '';
    form.note.value = t ? (t.note || '') : '';
    form.querySelector('[data-act="task:delete"]').hidden = !t;
    if (!dlg.open) dlg.showModal();
    setTimeout(() => form.title.focus(), 60);
  }

  function saveTask() {
    const form = document.getElementById('form-task');
    const title = form.title.value.trim();
    if (!title) { document.getElementById('task-error').textContent = '请填写内容'; document.getElementById('task-error').hidden = false; return false; }
    document.getElementById('task-error').hidden = true;
    const payload = {
      title,
      date: form.date.value || '',
      priority: Number(form.priority.value) || 0,
      repeat: form.repeat.value || '',
      note: form.note.value.trim()
    };
    if (editing) {
      const t = S.task(editing);
      if (t) Object.assign(t, payload);
      UI.toast('已更新');
    } else {
      S.s.tasks.push(Object.assign({ id: U.uid('tsk'), createdAt: U.todayKey(), done: false, doneDates: [] }, payload));
      UI.toast('已添加');
    }
    editing = null;
    S.commit();
    return true;
  }

  UI.register('task', {
    add() { openEdit(null); },
    save() { if (saveTask()) document.getElementById('dlg-task').close(); },
    edit(el) { openEdit(el.dataset.id); },
    toggle(el) {
      const t = S.task(el.dataset.id);
      if (!t) return;
      const date = el.dataset.date || U.todayKey();
      const now = T.toggle(t, date);
      S.commit();
      if (now) UI.toast('完成：' + t.title, { type: 'good', duration: 1600 });
    },
    del(el) {
      const id = el.dataset.id;
      const idx = S.s.tasks.findIndex((x) => x.id === id);
      if (idx < 0) return;
      const snapshot = S.s.tasks[idx];
      S.s.tasks.splice(idx, 1);
      S.commit();
      UI.toast('已删除', { action: () => { S.s.tasks.splice(idx, 0, snapshot); S.commit(); } });
    },
    delete() {
      if (!editing) return;
      const id = editing;
      const idx = S.s.tasks.findIndex((x) => x.id === id);
      if (idx >= 0) S.s.tasks.splice(idx, 1);
      const d = document.getElementById('dlg-task'); d.returnValue = ''; d.close();
      editing = null;
      S.commit();
      UI.toast('已删除');
    },
    'quick'() {
      const input = document.getElementById('task-quick');
      const v = input.value.trim();
      if (!v) { input.focus(); return; }
      S.s.tasks.push({ id: U.uid('tsk'), title: v, date: U.todayKey(), createdAt: U.todayKey(), priority: 0, repeat: '', note: '', done: false, doneDates: [] });
      S.commit();
    },
    'quick-submit'() { UI.fire('task:quick'); }
  });

  window.TaskView = { openEdit };

  window.Views.tasks = {
    title: '待办与习惯',
    sub() { return '一次性的事务放进清单，重复的事情变成习惯'; },
    top() { return '<button class="btn btn-primary btn-sm" data-act="task:add">' + U.svgIcon('plus') + '<span>新增事务</span></button>'; },
    render
  };
})();

/* ============================================================
   视图 · 今日
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, T = window.Tasks, C = window.Cycle, UI = window.UI;
  const esc = U.esc;
  window.Views = window.Views || {};

  const PHASE = {
    period: { name: '经期', pill: 'bad' },
    follicular: { name: '卵泡期', pill: 'accent' },
    fertile: { name: '易孕期', pill: 'warn' },
    luteal: { name: '黄体期', pill: '' },
    unknown: { name: '尚未记录', pill: '' }
  };

  function timerElapsed() {
    const t = S.s.timer;
    if (!t) return 0;
    return Math.max(0, Math.round((Date.now() - t.start) / 60000));
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return '夜深了';
    if (h < 9) return '早上好';
    if (h < 12) return '上午好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    if (h < 23) return '晚上好';
    return '夜深了';
  }

  function todayBlocks() {
    const date = U.todayKey();
    const list = S.blocksOn(date).map((b) => ({ b, start: U.minutes(b.start), end: U.minutes(b.end) }));
    const t = S.s.timer;
    if (t) {
      const st = new Date(t.start);
      const startMin = st.getHours() * 60 + st.getMinutes();
      const endMin = Math.min(24 * 60, U.minutes(new Date().getHours() + ':' + String(new Date().getMinutes()).padStart(2, '0')));
      if (endMin > startMin) list.push({ b: { id: '__timer', activity: (S.s.tags.find((x) => x.id === t.tagId) || {}).name || '计时中', tagId: t.tagId, time: true }, start: startMin, end: endMin });
    }
    return list.sort((a, b) => a.start - b.start);
  }

  function minutesByTag() {
    const map = new Map();
    todayBlocks().forEach(({ b, start, end }) => {
      const k = b.tagId || 'none';
      map.set(k, (map.get(k) || 0) + Math.max(0, end - start));
    });
    return U.sortBy(Array.from(map.entries()).map(([id, m]) => ({ id, m, tag: S.s.tags.find((t) => t.id === id) })), (x) => -x.m);
  }

  function timerCard() {
    const t = S.s.timer;
    if (t) {
      const tag = S.s.tags.find((x) => x.id === t.tagId) || { name: '专注', color: 'var(--accent)' };
      const mins = timerElapsed();
      return '<div class="timer-live">' +
        '<div class="timer-live-head"><span class="dot-live"></span><b>' + esc(tag.name) + '</b><span class="muted small">计时中</span></div>' +
        '<div class="timer-live-time num" data-timer-elapsed data-start="' + t.start + '">' + U.hhmm(mins) + '</div>' +
        '<div class="row wrap" style="margin-top:10px">' +
        '<button class="btn btn-primary" data-act="today:timer-stop">' + U.svgIcon('stop') + '停止并保存</button>' +
        '<button class="btn" data-act="today:timer-cancel">放弃</button>' +
        '</div></div>';
    }
    const tags = S.s.tags.slice(0, 8).map((tg) =>
      '<button class="chip" data-act="today:timer-start" data-id="' + esc(tg.id) + '"><i class="dot" style="background:' + U.safeColor(tg.color) + '"></i>' + esc(tg.name) + '</button>'
    ).join('');
    return '<p class="muted small" style="margin-bottom:8px">选一个标签，开始记录此刻在做的事</p>' +
      '<div class="chips">' + tags + '</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn btn-soft btn-sm" data-act="today:add-block">' + U.svgIcon('plus') + '手动补记</button>' +
      '<span class="hint">计时开始后可随时停止</span></div>';
  }

  function heat() {
    const wk = U.weekDays(U.todayKey(), S.s.settings.weekStart);
    const rows = wk.map((d) => {
      const mins = U.sum(S.blocksOn(d), (b) => Math.max(0, U.minutes(b.end) - U.minutes(b.start)));
      return { key: d, mins, isToday: d === U.todayKey(), dow: U.weekday(d).replace('周', '') };
    });
    const max = Math.max(60, ...rows.map((r) => r.mins));
    return '<div class="week-heat">' + rows.map((r) =>
      '<button class="wh-col' + (r.isToday ? ' is-today' : '') + '" data-act="time:open-day" data-date="' + r.key + '" title="' + U.dateLabel(r.key) + ' · ' + U.dur(r.mins) + '">' +
      '<span class="wh-bar"><i style="height:' + U.clamp((r.mins / max) * 100, r.mins ? 4 : 0, 100).toFixed(0) + '%"></i></span>' +
      '<span class="wh-dow">' + r.dow + '</span><span class="wh-val num">' + (r.mins ? U.hours(r.mins) + 'h' : '·') + '</span></button>'
    ).join('') + '</div>';
  }

  function render() {
    const today = U.todayKey();
    const blocks = todayBlocks();
    const totalMin = U.sum(blocks, (x) => Math.max(0, x.end - x.start));
    const out = U.sum(S.txBetween(today, today).filter((t) => t.type === 'out'), (t) => t.amount);
    const inc = U.sum(S.txBetween(today, today).filter((t) => t.type === 'in'), (t) => t.amount);
    const tasks = T.todayList(today).slice().sort((a, b) => (Number(a.priority) || 0) < (Number(b.priority) || 0) ? 1 : -1);
    const doneCount = tasks.filter((t) => T.isDone(t, today)).length;
    const phase = C.phase(today);
    const ph = PHASE[phase.phase] || PHASE.unknown;
    const untilNext = C.daysUntilNext(today);
    const next = C.next();
    const day = S.day(today);
    const sleepMin = U.sleepMinutes(day.sleep.night) + U.sleepMinutes(day.sleep.nap);
    const byTag = minutesByTag();
    const distTotal = Math.max(1, U.sum(byTag, (x) => x.m));

    const tasksHTML = tasks.length ? tasks.map((t) => {
      const done = T.isDone(t, today);
      return '<div class="row-item' + (done ? ' is-done' : '') + '">' +
        '<button class="check' + (done ? ' is-on' : '') + '" data-act="today:toggle-task" data-id="' + esc(t.id) + '" aria-label="切换完成">' + U.svgIcon('check') + '</button>' +
        '<div class="row-main"><div class="row-title">' + (t.priority > 0 ? '<span class="pill ' + (t.priority > 1 ? 'bad' : 'warn') + '">' + (t.priority > 1 ? '紧急' : '重要') + '</span>' : '') + '<span class="truncate">' + esc(t.title) + '</span></div>' +
        (t.repeat ? '<div class="row-sub">' + T.label(t) + ' · 已连续 ' + T.streak(t) + ' 天</div>' : (t.note ? '<div class="row-sub">' + esc(t.note) + '</div>' : '')) + '</div>' +
        '</div>';
    }).join('') : '<div class="empty">' + U.svgIcon('task') + '<p>今天还没有安排事务</p></div>';

    const quickCats = S.s.cats.filter((c) => c.type === 'out').slice(0, 6).map((c) =>
      '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('');

    const cycleHTML = phase.phase === 'unknown'
      ? '<div class="empty">' + U.svgIcon('heart') + '<p>记录一次经期开始日期，就能获得周期预测</p><button class="btn btn-soft btn-sm" data-act="cycle:add">记录经期</button></div>'
      : '<div class="row between" style="align-items:flex-start">' +
        '<div><div class="kpi-value">第 ' + phase.day + ' 天 <span class="pill ' + ph.pill + '">' + ph.name + '</span></div>' +
        '<div class="kpi-sub">' + (untilNext != null ? (untilNext >= 0 ? '距下次月经约 ' + untilNext + ' 天' : '预测经期已推迟 ' + Math.abs(untilNext) + ' 天') : '') + (next ? '（预计 ' + U.dateShort(next.start) + '）' : '') + '</div></div>' +
        '<div class="cycle-ring" title="周期进度">' + cycleRing(phase.day, C.avgLength()) + '</div></div>' +
        '<div class="progress" style="margin-top:12px"><i style="width:' + U.clamp((phase.day / C.avgLength()) * 100, 2, 100) + '%;background:' + (phase.phase === 'period' ? '#e0457b' : 'var(--accent)') + '"></i></div>' +
        '<div class="row between small muted" style="margin-top:6px"><span>周期 ' + C.avgLength() + ' 天</span><span>经期 ' + C.avgPeriodLength() + ' 天</span></div>' +
        '<div class="row" style="margin-top:12px"><button class="btn btn-soft btn-sm" data-act="cycle:add">记录经期</button><button class="btn btn-sm" data-act="cycle:today-log">今天的感觉</button></div>';

    return '' +
      '<section class="row between wrap" style="gap:10px">' +
      '<div><h2 class="hero-h">' + greeting() + '，' + U.dateLabel(today) + '</h2>' +
      '<p class="hero-sub">' + (blocks.length ? '今天已记录 ' + U.dur(totalMin) + '，' + (24 * 60 - totalMin > 0 ? '还有大把时间' : '满满当当的一天') : '今天还是一片空白，记录一点什么吧') + '</p></div>' +
      '<div class="row">' + heat() + '</div>' +
      '</section>' +

      '<section class="grid cols-4">' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('clock') + '今日记录时长</span>' +
      '<span class="kpi-value">' + U.hours(totalMin) + '<small>小时</small></span>' +
      '<span class="kpi-sub">' + (blocks.length ? blocks.length + ' 段 · 最早 ' + U.hhmm(blocks[0].start) : '尚未记录') + '</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('wallet') + '今日支出</span>' +
      '<span class="kpi-value">' + U.money(out) + '<small>' + esc(S.s.settings.currency) + '</small></span>' +
      '<span class="kpi-sub">' + (inc ? '收入 ' + U.money(inc) : '点右侧快速记一笔') + '</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('task') + '今日事务</span>' +
      '<span class="kpi-value">' + doneCount + '<small>/ ' + tasks.length + '</small></span>' +
      '<span class="kpi-sub">' + (tasks.length ? (tasks.length - doneCount ? '还剩 ' + (tasks.length - doneCount) + ' 项待办' : '全部完成，了不起') : '还没有安排') + '</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('heart') + '周期状态</span>' +
      '<span class="kpi-value">' + (phase.phase === 'unknown' ? '—' : '第 ' + phase.day + ' 天') + '</span>' +
      '<span class="kpi-sub">' + (phase.phase === 'unknown' ? '记录经期后开始预测' : ph.name + (untilNext != null && untilNext >= 0 ? ' · 距下次 ' + untilNext + ' 天' : '')) + '</span></div></div>' +
      '</section>' +

      '<section class="grid cols-2 home-split">' +
      '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('clock') + '现在</div><div class="card-sub">快速计时或补记一段活动</div></div>' +
      '<button class="btn btn-sm" data-act="today:add-block">' + U.svgIcon('plus') + '补记</button></div>' +
      timerCard() +
      '<hr class="divider">' +
      (blocks.length ? '<div class="dist">' + byTag.map((x) => '<i style="width:' + ((x.m / distTotal) * 100).toFixed(2) + '%;background:' + (x.tag ? U.safeColor(x.tag.color) : '#94a3b8') + '" title="' + esc(x.tag ? x.tag.name : '未分类') + ' ' + U.dur(x.m) + '"></i>').join('') + '</div>' +
        '<div class="dist-legend">' + byTag.slice(0, 6).map((x) => '<span class="legend-item"><i class="dot" style="background:' + (x.tag ? U.safeColor(x.tag.color) : '#94a3b8') + '"></i>' + esc(x.tag ? x.tag.name : '未分类') + ' <b class="num">' + U.hours(x.m) + 'h</b></span>').join('') + '</div>'
        : '<div class="tt-empty-line muted small">今天还没有时间段记录。</div>') +
      (blocks.length ? '<hr class="divider">' +
        '<div class="row between" style="margin-bottom:2px"><span class="small muted">今天的记录</span>' +
        '<button class="link-btn" data-act="app:go" data-route="time">时间表 →</button></div>' +
        '<div class="mini-list">' + blocks.slice().sort((a, b) => b.start - a.start).slice(0, 4).map((x) => {
          const tag = S.s.tags.find((t) => t.id === x.b.tagId);
          return '<button class="mini-row' + (x.b.time ? ' is-live' : '') + '" ' + (x.b.time ? '' : 'data-act="time:edit" data-id="' + esc(x.b.id) + '"') + '>' +
            '<span class="mini-time num">' + U.hhmm(x.start) + '–' + U.hhmm(x.end) + '</span>' +
            '<i class="dot" style="background:' + (tag ? U.safeColor(tag.color) : '#94a3b8') + '"></i>' +
            '<span class="mini-name">' + esc(x.b.activity) + '</span>' +
            '<span class="mini-dur num">' + U.dur(x.end - x.start) + '</span></button>';
        }).join('') + '</div>' +
        (blocks.length > 4 ? '<div class="hint" style="text-align:right">还有 ' + (blocks.length - 4) + ' 段</div>' : '')
        : '') +
      '</div>' +

      '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('task') + '今天要做</div><div class="card-sub">' + (tasks.length ? doneCount + ' / ' + tasks.length + ' 已完成' : '轻装出发') + '</div></div>' +
      '<button class="btn btn-sm" data-act="task:add">' + U.svgIcon('plus') + '新增</button></div>' +
      '<form class="quick-line" data-form-act="today:quick-task-submit">' +
      '<input id="quick-task" placeholder="添加一件今天的事，回车保存" autocomplete="off" data-fkey="quick-task">' +
      '<button type="submit" class="btn btn-soft btn-sm" data-act="today:quick-task">添加</button>' +
      '</form>' +
      '<div class="rows" style="margin-top:6px">' + tasksHTML + '</div>' +
      '<div class="card-foot-link"><button class="link-btn" data-act="app:go" data-route="tasks">查看全部事务 →</button></div>' +
      '</div>' +
      '</section>' +

      '<section class="grid cols-3">' +
      '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('heart') + '周期</div><div class="card-sub">' + (C.regularity() ? '平均 ' + Math.round(C.regularity().avg) + ' 天 · 波动 ±' + Math.round(C.regularity().sd) + ' 天' : '记录越多，预测越准') + '</div></div></div>' +
      cycleHTML + '</div>' +

      '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('sun') + '日常快照</div><div class="card-sub">' + U.dateLabel(today) + '</div></div>' +
      '<button class="btn btn-sm" data-act="app:go" data-route="daily">编辑</button></div>' +
      '<div class="snap-grid">' +
      '<div class="snap"><span class="snap-label">体重</span><span class="snap-val num">' + (day.weight != null ? U.num(day.weight, 1) : '—') + '<small>kg</small></span>' +
      weightDelta(day.weight) + '</div>' +
      '<div class="snap"><span class="snap-label">睡眠</span><span class="snap-val num">' + (sleepMin ? U.num(sleepMin / 60, 1) : '—') + '<small>h</small></span>' +
      '<span class="snap-sub">' + (U.sleepMinutes(day.sleep.deep) ? '深睡 ' + U.dur(U.sleepMinutes(day.sleep.deep)) : '未记录深睡') + '</span></div>' +
      '<div class="snap"><span class="snap-label">饮水</span><span class="snap-val num">' + (day.water || 0) + '<small>杯</small></span>' +
      '<span class="row" style="gap:4px;margin-top:2px"><button class="mini-btn" data-act="today:water" data-delta="-1">−</button><button class="mini-btn" data-act="today:water" data-delta="1">+</button></span></div>' +
      '<div class="snap"><span class="snap-label">奶茶</span><span class="snap-val">' + (day.milk.had ? '喝了' : '没喝') + '</span>' +
      '<button class="mini-btn wide" data-act="today:milk">' + (day.milk.had ? '取消' : '记录') + '</button></div>' +
      '</div></div>' +

      '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('wallet') + '快速记一笔</div><div class="card-sub">金额支持简单算式</div></div>' +
      '<button class="btn btn-sm" data-act="app:go" data-route="money">账本</button></div>' +
      '<div class="quick-money">' +
      '<input id="qm-amount" inputmode="decimal" placeholder="0.00" autocomplete="off" data-fkey="qm-amount" data-enter="today:quick-money">' +
      '<select id="qm-cat">' + quickCats + '</select>' +
      '<button class="btn btn-primary" data-act="today:quick-money">记下</button>' +
      '</div>' +
      '<div class="row wrap" style="margin-top:10px;gap:6px">' +
      ['午饭', '交通', '咖啡', '买菜'].map((n, i) => '<button class="chip" data-act="today:qmoney-preset" data-i="' + i + '">' + n + '</button>').join('') +
      '</div>' +
      '<div class="muted small" style="margin-top:10px">今日已记 ' + S.txBetween(today, today).length + ' 笔，本月共 ' + S.txBetween(U.monthStart(today), today).length + ' 笔</div>' +
      '</div>' +
      '</section>';
  }

  function weightDelta(w) {
    if (w == null) return '<span class="snap-sub">未记录</span>';
    const y = S.day(U.addDays(U.todayKey(), -1)).weight;
    if (y == null) return '<span class="snap-sub">较昨日 —</span>';
    const d = Math.round((w - y) * 10) / 10;
    if (!d) return '<span class="snap-sub">与昨日持平</span>';
    return '<span class="snap-sub ' + (d > 0 ? 'up' : 'down') + '">较昨日 ' + (d > 0 ? '+' : '') + d + ' kg</span>';
  }

  function cycleRing(day, len) {
    const pct = U.clamp(day / len, 0, 1);
    return '<svg viewBox="0 0 36 36" class="ring"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--surface-3)" stroke-width="3.5"/>' +
      '<circle cx="18" cy="18" r="15" fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-dasharray="' + (pct * 94.2).toFixed(1) + ' 94.2" stroke-linecap="round" transform="rotate(-90 18 18)"/></svg>';
  }

  UI.register('today', {
    'timer-start'(el) {
      const id = el.dataset.id;
      S.s.timer = { tagId: id, start: Date.now(), activity: '' };
      S.save();
      App.refresh();
      UI.toast('计时开始', { type: 'good' });
    },
    'timer-stop'() {
      const t = S.s.timer;
      if (!t) return;
      const end = new Date();
      const st = new Date(t.start);
      const date = U.keyOf(st);
      const endDate = U.keyOf(end);
      const startMin = st.getHours() * 60 + st.getMinutes();
      const endMin = endDate === date ? end.getHours() * 60 + end.getMinutes() : 24 * 60;
      const tag = S.s.tags.find((x) => x.id === t.tagId);
      if (endMin - startMin < 1) { UI.toast('不足一分钟，未保存'); S.s.timer = null; S.save(); App.refresh(); return; }
      S.s.blocks.push({ id: U.uid('blk'), date, start: U.hhmm(startMin), end: U.hhmm(endMin), activity: (tag && tag.name) || '专注', tagId: t.tagId, note: '', auto: true });
      if (endDate !== date) {
        const m = end.getHours() * 60 + end.getMinutes();
        if (m > 0) S.s.blocks.push({ id: U.uid('blk'), date: endDate, start: '00:00', end: U.hhmm(m), activity: (tag && tag.name) || '专注', tagId: t.tagId, note: '', auto: true });
      }
      S.s.timer = null;
      S.commit();
      UI.toast('已记录 ' + U.dur(endMin - startMin), { type: 'good' });
    },
    'timer-cancel'() { S.s.timer = null; S.save(); App.refresh(); UI.toast('已放弃本次计时'); },
    'add-block'() { window.TimeView.openEditor({ date: U.todayKey() }); },
    'toggle-task'(el) {
      const t = S.task(el.dataset.id);
      if (!t) return;
      const nowDone = T.toggle(t, U.todayKey());
      S.commit();
      if (nowDone) UI.toast('完成：' + t.title, { type: 'good' });
    },
    'quick-task'() {
      const input = document.getElementById('quick-task');
      const v = input.value.trim();
      if (!v) { input.focus(); return; }
      S.s.tasks.push({ id: U.uid('tsk'), title: v, date: U.todayKey(), createdAt: U.todayKey(), priority: 0, repeat: '', done: false });
      S.commit();
      UI.toast('已添加');
    },
    'quick-task-submit'(el, e) { if (e) e.preventDefault(); UI.fire('today:quick-task', el, e); },
    'quick-money'() {
      const amtEl = document.getElementById('qm-amount');
      const catEl = document.getElementById('qm-cat');
      const amt = U.parseAmount(amtEl.value);
      if (!isFinite(amt) || amt <= 0) { UI.toast('请输入有效金额', { type: 'bad' }); amtEl.focus(); return; }
      const cat = S.cat(catEl.value);
      S.s.tx.push({ id: U.uid('tx'), date: U.todayKey(), type: cat.type, amount: Math.round(amt * 100) / 100, catId: cat.id, note: '', account: S.s.settings.accounts[0] || '' });
      S.commit();
      UI.toast('已记 ' + cat.name + ' ' + U.money(amt), { type: 'good' });
    },
    'qmoney-preset'(el) {
      const amtEl = document.getElementById('qm-amount');
      const presets = [
        { cat: '餐饮', note: '' }, { cat: '交通' }, { cat: '餐饮' }, { cat: '购物' }
      ];
      const p = presets[Number(el.dataset.i)] || {};
      const cat = S.s.cats.find((c) => c.name === p.cat && c.type === 'out') || S.s.cats[0];
      document.getElementById('qm-cat').value = cat.id;
      amtEl.focus();
      UI.toast('已选择「' + cat.name + '」，输入金额即可');
    },
    water(el) {
      const d = S.day(U.todayKey());
      const next = Math.max(0, (d.water || 0) + Number(el.dataset.delta));
      S.saveDay(U.todayKey(), { water: next });
      App.refresh();
    },
    milk() {
      const d = S.day(U.todayKey());
      S.saveDay(U.todayKey(), { milk: Object.assign({}, d.milk, { had: !d.milk.had }) });
      App.refresh();
    }
  });

  window.Views.today = {
    title: '今日',
    sub() { return '把时间、钱和身体的信号，放在同一页'; },
    top() {
      return '<button class="btn btn-sm" data-act="today:add-block">' + U.svgIcon('plus') + '<span>记时间</span></button>' +
        '<button class="btn btn-sm" data-act="app:go" data-route="money">' + U.svgIcon('wallet') + '<span>记一笔</span></button>' +
        '<button class="btn btn-primary btn-sm" data-act="app:palette">' + U.svgIcon('search') + '<span>快速记录</span></button>';
    },
    render
  };
})();

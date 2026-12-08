/* ============================================================
   视图 · 时间表（周 / 日 网格，拖选记录）
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, UI = window.UI;
  const esc = U.esc;
  const HOUR = 60;
  const SNAP = 15;

  let cursor = U.todayKey();
  let mode = 'week';
  let editing = null;   // { id, date }
  let drag = null;

  function weekStart() { return U.startOfWeek(cursor, S.s.settings.weekStart); }
  function days() { return mode === 'week' ? U.weekDays(cursor, S.s.settings.weekStart) : [cursor]; }
  function totalOf(list) { return U.sum(list, (b) => Math.max(0, U.minutes(b.end) - U.minutes(b.start))); }
  function tagOf(b) { return S.s.tags.find((t) => t.id === b.tagId) || { name: '未分类', color: '#94a3b8' }; }

  function clustersOf(items) {
    const out = []; let cur = []; let end = -1;
    items.forEach((it) => {
      if (cur.length && it.s >= end) { out.push(cur); cur = []; end = -1; }
      cur.push(it); end = Math.max(end, it.e);
    });
    if (cur.length) out.push(cur);
    return out;
  }

  function layout(blocks) {
    const items = blocks.map((b) => ({ b, s: U.minutes(b.start), e: U.minutes(b.end) }))
      .filter((x) => isFinite(x.s) && isFinite(x.e) && x.e > x.s)
      .sort((a, b) => a.s - b.s || a.e - b.e);
    const clusters = clustersOf(items);
    clusters.forEach((cl) => {
      const laneEnds = [];
      cl.forEach((it) => {
        let lane = laneEnds.findIndex((e) => e <= it.s);
        if (lane < 0) { lane = laneEnds.length; laneEnds.push(0); }
        laneEnds[lane] = it.e;
        it.lane = lane;
      });
      const n = laneEnds.length;
      cl.forEach((it) => { it.count = n; });
    });
    return items;
  }

  function blockHTML(item, date) {
    const { b, s, e, lane, count } = item;
    const tag = tagOf(b);
    const mins = e - s;
    const top = (s / (24 * HOUR)) * 100;
    const height = (mins / (24 * HOUR)) * 100;
    const width = 100 / count;
    const left = lane * width;
    const tiny = mins < 30;
    return '<button class="tt-block' + (tiny ? ' is-tiny' : '') + '" data-act="time:edit" data-id="' + esc(b.id) + '"' +
      ' style="top:' + top.toFixed(3) + '%;height:' + height.toFixed(3) + '%;left:' + left.toFixed(2) + '%;width:calc(' + width.toFixed(2) + '% - 3px);background:' + U.safeColor(tag.color) + '"' +
      ' title="' + esc(b.activity + ' ' + b.start + '–' + b.end + ' · ' + U.dur(mins)) + '">' +
      '<b>' + esc(b.activity || tag.name) + '</b>' +
      (tiny ? ' <span>' : '<span>') + b.start + '–' + b.end + '</span></button>';
  }

  function gridHTML(list) {
    const cols = days();
    const hourH = 'var(--hour-h)';
    const head = cols.map((d) => {
      const isToday = d === U.todayKey();
      return '<div class="tt-head-cell' + (isToday ? ' is-today' : '') + '" data-act="time:open-day" data-date="' + d + '">' +
        '<b>' + U.weekday(d) + '</b><span>' + U.dateShort(d) + '</span></div>';
    }).join('');
    const times = Array.from({ length: 24 }, (_, h) => '<span class="tt-time-label" style="top:calc(' + h + ' * ' + hourH + ');' + (h === 0 ? 'transform:none' : '') + '">' + String(h).padStart(2, '0') + ':00</span>').join('');
    const nowPos = (() => {
      const n = new Date();
      return ((n.getHours() * 60 + n.getMinutes()) / (24 * 60)) * 100;
    })();
    const colsHTML = cols.map((d) => {
      const blocks = S.blocksOn(d);
      const items = layout(blocks);
      const isToday = d === U.todayKey();
      const isWeekend = [0, 6].indexOf(U.dow(d)) >= 0;
      return '<div class="tt-day' + (isToday ? ' is-today' : '') + (isWeekend ? ' is-weekend' : '') + '" data-date="' + d + '" style="height:calc(24 * ' + hourH + ')">' +
        (isToday ? '<div class="tt-now" style="top:' + nowPos.toFixed(2) + '%"></div>' : '') +
        items.map((it) => blockHTML(it, d)).join('') + '</div>';
    }).join('');
    return '<div class="tt-scroll" data-fkey="tt"><div class="tt' + (mode === 'day' ? ' is-day' : '') + '">' +
      '<div class="tt-header"><div class="tt-head-cell tt-corner"></div>' + head + '</div>' +
      '<div class="tt-main"><div class="tt-times" style="height:calc(24 * ' + hourH + ')">' + times + '</div>' + colsHTML + '</div>' +
      '</div></div>';
  }

  function toolbar() {
    const label = mode === 'week' ? U.weekLabel(weekStart()) : U.dateLabel(cursor);
    return '<div class="tt-toolbar">' +
      '<div class="segmented"><button data-act="time:step" data-n="-1" aria-label="上一页">' + U.svgIcon('left') + '</button>' +
      '<button data-act="time:today">' + (mode === 'week' ? '本周' : '今天') + '</button>' +
      '<button data-act="time:step" data-n="1" aria-label="下一页">' + U.svgIcon('right') + '</button></div>' +
      '<strong class="tt-range">' + esc(label) + '</strong>' +
      '<span class="spacer"></span>' +
      '<div class="segmented"><button data-act="time:mode" data-mode="week" class="' + (mode === 'week' ? 'is-on' : '') + '">周</button>' +
      '<button data-act="time:mode" data-mode="day" class="' + (mode === 'day' ? 'is-on' : '') + '">日</button></div>' +
      '</div>';
  }

  function statsHTML() {
    const cols = days();
    const perDay = cols.map((d) => ({ d, mins: totalOf(S.blocksOn(d)) }));
    const total = U.sum(perDay, (x) => x.mins);
    const byTag = new Map();
    cols.forEach((d) => S.blocksOn(d).forEach((b) => {
      const k = b.tagId || 'none';
      const m = Math.max(0, U.minutes(b.end) - U.minutes(b.start));
      byTag.set(k, (byTag.get(k) || 0) + m);
    }));
    const tagRows = U.sortBy(Array.from(byTag.entries()).map(([id, m]) => ({ tag: S.s.tags.find((t) => t.id === id), m })), (x) => -x.m).filter((x) => x.m > 0);
    const maxDay = Math.max(60, ...perDay.map((x) => x.mins));
    return '<div class="grid cols-2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">分布</div><div class="card-sub">' + (mode === 'week' ? '本周' : '当天') + '合计 ' + U.dur(total) + ' · 日均 ' + U.dur(total / cols.length) + '</div></div></div>' +
      (tagRows.length ? Chart.donut({
        items: tagRows.map((x) => ({ label: x.tag ? x.tag.name : '未分类', value: x.m, color: x.tag ? U.safeColor(x.tag.color) : '#94a3b8' })),
        format: (v) => U.dur(v),
        centerValue: U.hours(total) + 'h', centerLabel: '合计', legend: false
      }) + '<div class="dist-legend" style="margin-top:8px">' + tagRows.map((x) => '<span class="legend-item"><i class="dot" style="background:' + (x.tag ? U.safeColor(x.tag.color) : '#94a3b8') + '"></i>' + esc(x.tag ? x.tag.name : '未分类') + ' <b class="num">' + U.hours(x.m) + 'h</b></span>').join('') + '</div>'
        : '<div class="chart-empty">还没有记录</div>') +
      '</div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">每日用时</div><div class="card-sub">最多的一天 ' + U.dur(Math.max(...perDay.map((x) => x.mins))) + '</div></div></div>' +
      Chart.bars({
        items: perDay.map((x) => ({ label: U.weekday(x.d).replace('周', ''), value: x.mins, color: x.d === U.todayKey() ? 'var(--accent)' : '#a5a1d8' })),
        max: maxDay, height: 132, showVal: true, format: (v) => (v ? U.hours(v) + 'h' : '0')
      }) +
      '</div></div>';
  }

  function render() {
    const cols = days();
    const total = U.sum(cols.map((d) => totalOf(S.blocksOn(d))));
    return toolbar() +
      gridHTML() +
      '<p class="hint" style="margin-top:8px">在空白时段按住拖动即可新建记录；点击色块可编辑。当前 ' + (mode === 'week' ? '一周' : '一天') + '共 ' + U.dur(total) + '。</p>' +
      statsHTML();
  }

  /* ---------- 时间记录弹窗 ---------- */
  function openEditor(opts) {
    const o = opts || {};
    const dlg = document.getElementById('dlg-block');
    const form = document.getElementById('form-block');
    document.getElementById('block-error').hidden = true;
    const tagSel = document.getElementById('block-tags');
    tagSel.innerHTML = S.s.tags.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>').join('');
    let act = S.s.tags[0] || { id: '' };
    if (o.activity) {
      act = S.s.tags.find((t) => t.name === o.activity) || act;
    }
    if (o.id) {
      const b = S.block(o.id);
      if (!b) return;
      editing = { id: b.id, date: b.date };
      document.getElementById('block-title').textContent = '编辑记录';
      form.activity.value = b.activity || '';
      form.date.value = b.date;
      form.start.value = b.start;
      form.end.value = b.end;
      form.note.value = b.note || '';
      tagSel.value = b.tagId || act.id;
      document.querySelector('#dlg-block [data-act="block:delete"]').hidden = false;
      document.getElementById('block-hint').textContent = '时长 ' + U.dur(Math.max(0, U.minutes(b.end) - U.minutes(b.start)));
    } else {
      editing = null;
      document.getElementById('block-title').textContent = '记录时间';
      form.activity.value = o.activity || '';
      form.date.value = o.date || cursor;
      form.start.value = o.start || U.hhmm(new Date().getHours() * 60);
      form.end.value = o.end || U.hhmm(Math.min(24 * 60 - 1, U.minutes(form.start.value || '09:00') + 60));
      form.note.value = o.note || '';
      tagSel.value = act.id;
      document.querySelector('#dlg-block [data-act="block:delete"]').hidden = true;
      document.getElementById('block-hint').textContent = '';
    }
    const list = document.getElementById('activity-list');
    const names = [];
    S.s.blocks.forEach((b) => { if (b.activity && names.indexOf(b.activity) < 0) names.push(b.activity); });
    S.s.tags.forEach((t) => { if (names.indexOf(t.name) < 0) names.push(t.name); });
    list.innerHTML = names.slice(0, 40).map((n) => '<option value="' + esc(n) + '">').join('');
    if (!dlg.open) dlg.showModal();
    setTimeout(() => form.activity.focus(), 60);
  }

  function saveBlock() {
    const form = document.getElementById('form-block');
    const act = form.activity.value.trim();
    const date = form.date.value;
    const start = form.start.value;
    const end = form.end.value;
    const tagId = document.getElementById('block-tags').value;
    const note = form.note.value.trim();
    if (!act) { UI.fieldError('block-error', '请填写活动内容'); return false; }
    if (!U.valid(date)) { UI.fieldError('block-error', '日期无效'); return false; }
    if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) { UI.fieldError('block-error', '时间格式应为 HH:MM'); return false; }
    if (U.minutes(end) <= U.minutes(start)) { UI.fieldError('block-error', '结束时间需要晚于开始时间；跨天请拆成两段记录'); return false; }
    UI.fieldError('block-error', '');
    if (editing) {
      const b = S.block(editing.id);
      if (b) { b.activity = act; b.date = date; b.start = start; b.end = end; b.tagId = tagId; b.note = note; }
      UI.toast('已更新', { type: 'good' });
    } else {
      S.s.blocks.push({ id: U.uid('blk'), date, start, end, activity: act, tagId, note });
      UI.toast('已记录 ' + act + ' ' + U.dur(U.minutes(end) - U.minutes(start)), { type: 'good' });
    }
    editing = null;
    S.commit();
    return true;
  }

  UI.register('block', {
    save() { if (saveBlock()) document.getElementById('dlg-block').close(); },
    delete() {
      if (!editing) return;
      const b = S.block(editing.id);
      if (!b) return;
      S.s.blocks = S.s.blocks.filter((x) => x.id !== editing.id);
      S.commit();
      const d = document.getElementById('dlg-block');
      d.returnValue = '';
      d.close();
      editing = null;
      UI.toast('已删除记录');
    }
  });

  /* ---------- 拖选 ---------- */
  document.addEventListener('pointerdown', (e) => {
    if (App.route !== 'time') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const day = e.target.closest('.tt-day');
    if (!day) return;
    if (e.target.closest('.tt-block')) return;
    const rect = day.getBoundingClientRect();
    const y = U.clamp(e.clientY - rect.top, 0, rect.height);
    const min = Math.round((y / rect.height) * 24 * 60 / SNAP) * SNAP;
    drag = { day, date: day.dataset.date, startMin: U.clamp(min, 0, 24 * 60 - SNAP), curMin: U.clamp(min, 0, 24 * 60 - SNAP), moved: false, el: null };
    try { day.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });

  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const rect = drag.day.getBoundingClientRect();
    const y = U.clamp(e.clientY - rect.top, 0, rect.height);
    const min = U.clamp(Math.round((y / rect.height) * 24 * 60 / SNAP) * SNAP, 0, 24 * 60);
    if (Math.abs(min - drag.startMin) >= 1) drag.moved = true;
    drag.curMin = min;
    const a = Math.min(drag.startMin, drag.curMin);
    const b = Math.max(drag.startMin, drag.curMin);
    if (drag.moved) {
      if (!drag.el) {
        drag.el = document.createElement('div');
        drag.el.className = 'tt-draft';
        drag.day.appendChild(drag.el);
      }
      drag.el.style.top = ((a / (24 * 60)) * 100).toFixed(3) + '%';
      drag.el.style.height = (Math.max(b - a, SNAP) / (24 * 60) * 100).toFixed(3) + '%';
      drag.el.style.left = '2px'; drag.el.style.right = '2px';
    }
  });

  document.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.el) d.el.remove();
    const a = Math.min(d.startMin, d.curMin);
    const b = Math.max(d.startMin, d.curMin);
    const start = d.moved ? a : d.startMin;
    const end = d.moved ? Math.max(b, a + SNAP) : Math.min(24 * 60 - SNAP, d.startMin + HOUR);
    openEditor({ date: d.date, start: U.hhmm(start), end: U.hhmm(end) });
  });

  UI.register('time', {
    step(el) {
      const n = Number(el.dataset.n) || 1;
      cursor = mode === 'week' ? U.addDays(cursor, n * 7) : U.addDays(cursor, n);
      App.refresh();
    },
    today() { cursor = U.todayKey(); App.refresh(); },
    mode(el) { mode = el.dataset.mode; App.refresh(); },
    add() { openEditor({ date: cursor }); },
    edit(el) { openEditor({ id: el.dataset.id }); },
    'open-day'(el) { cursor = el.dataset.date; mode = 'day'; App.refresh(); }
  });

  window.TimeView = { openEditor };

  window.Views.time = {
    title: '时间表',
    sub() { return '以半小时为单位看清一天的去向'; },
    top() {
      return '<button class="btn btn-sm" data-act="time:today">今天</button>' +
        '<button class="btn btn-primary btn-sm" data-act="time:add">' + U.svgIcon('plus') + '<span>记录一段</span></button>';
    },
    render
  };
})();

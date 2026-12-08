/* ============================================================
   视图 · 统计与导出
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, T = window.Tasks, C = window.Cycle, UI = window.UI;
  const esc = U.esc;

  let scale = 'month';
  let anchor = U.todayKey();
  let who = 'all'; // all | work ...  (时间标签筛选)

  function range() {
    const today = U.todayKey();
    let start, end, label;
    if (scale === 'week') { start = U.startOfWeek(anchor, S.s.settings.weekStart); end = U.addDays(start, 6); label = U.weekLabel(start); }
    else if (scale === 'year') { const y = anchor.slice(0, 4); start = y + '-01-01'; end = y + '-12-31'; label = y + '年'; }
    else { start = U.monthStart(anchor); end = U.monthEnd(start); label = U.monthLabel(U.monthOf(start)); }
    if (end > today) end = today; // 当期只统计到今天，图表不出现空白尾巴
    return { start, end, label };
  }
  function prevRange() {
    const r = range();
    if (scale === 'week') return { start: U.addDays(r.start, -7), end: U.addDays(r.end, -7) };
    if (scale === 'year') return { start: (Number(r.start.slice(0, 4)) - 1) + '-01-01', end: (Number(r.start.slice(0, 4)) - 1) + '-12-31' };
    const pm = U.monthOf(U.addMonths(r.start, -1));
    return { start: pm + '-01', end: U.monthEnd(pm + '-01') };
  }

  function collect(r) {
    const days = U.rangeKeys(r.start, r.end);
    const blocks = S.s.blocks.filter((b) => b.date >= r.start && b.date <= r.end);
    const tx = S.txBetween(r.start, r.end);
    const daily = days.map((d) => ({ d, day: S.day(d) }));
    return { days, blocks, tx, daily };
  }

  function kpis(r) {
    const cur = collect(r);
    const prev = collect(prevRange());
    const mins = U.sum(cur.blocks, (b) => Math.max(0, U.minutes(b.end) - U.minutes(b.start)));
    const prevMins = U.sum(prev.blocks, (b) => Math.max(0, U.minutes(b.end) - U.minutes(b.start)));
    const out = U.sum(cur.tx.filter((t) => t.type === 'out'), (t) => t.amount);
    const inc = U.sum(cur.tx.filter((t) => t.type === 'in'), (t) => t.amount);
    const prevOut = U.sum(prev.tx.filter((t) => t.type === 'out'), (t) => t.amount);
    const tasks = S.s.tasks.filter((t) => !t.archived);
    let due = 0, done = 0;
    cur.days.forEach((d) => {
      if (d > U.todayKey()) return;
      tasks.forEach((t) => { if (T.dueOn(t, d)) { due++; if (T.isDone(t, d)) done++; } });
    });
    const sleepVals = cur.daily.map((x) => U.sleepMinutes(x.day.sleep.night) + U.sleepMinutes(x.day.sleep.nap)).filter((v) => v > 0);
    const weights = cur.daily.filter((x) => x.day.weight != null).map((x) => x.day.weight);
    const milk = U.sum(cur.days, (d) => { const m = S.day(d).milk; return m.had ? (U.sum(Object.values(m.brands || {})) || 1) : 0; });
    const periodDays = cur.days.filter((d) => C.periodSet().has(d)).length;
    return { mins, prevMins, out, inc, prevOut, due, done, sleepVals, weights, milk, periodDays, cur };
  }

  function deltaHTML(a, b, unit, inverse) {
    if (!b) return '<span class="kpi-sub">&nbsp;</span>';
    const d = ((a - b) / b) * 100;
    if (!isFinite(d) || Math.abs(d) < 0.5) return '<span class="kpi-sub">与上期持平</span>';
    const good = inverse ? d < 0 : d > 0;
    return '<span class="kpi-sub ' + (good ? 'up-good' : 'up-bad') + '">' + (d > 0 ? '↑' : '↓') + ' ' + Math.abs(Math.round(d)) + '% 较上期</span>';
  }

  function kpiGrid(k) {
    const avgSleep = k.sleepVals.length ? U.num(U.avg(k.sleepVals) / 60, 1) : '—';
    const wDelta = k.weights.length > 1 ? Math.round((k.weights[k.weights.length - 1] - k.weights[0]) * 10) / 10 : null;
    return '<div class="grid cols-4">' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('clock') + '记录时长</span><span class="kpi-value">' + U.hours(k.mins) + '<small>h</small></span>' + deltaHTML(k.mins, k.prevMins) + '</div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('wallet') + '支出</span><span class="kpi-value">' + U.money(k.out) + '</span>' + deltaHTML(k.out, k.prevOut, '', true) + '</div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('task') + '事务完成率</span><span class="kpi-value">' + (k.due ? Math.round((k.done / k.due) * 100) : 0) + '<small>%</small></span><span class="kpi-sub">' + k.done + ' / ' + k.due + ' 项</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('moon') + '平均睡眠</span><span class="kpi-value">' + avgSleep + '<small>h</small></span><span class="kpi-sub">' + k.sleepVals.length + ' 天有记录</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('heart') + '经期天数</span><span class="kpi-value">' + k.periodDays + '<small>天</small></span><span class="kpi-sub">共 ' + S.periods().length + ' 次记录</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('cup') + '奶茶</span><span class="kpi-value">' + k.milk + '<small>杯</small></span><span class="kpi-sub">日均 ' + U.num(k.milk / Math.max(1, k.cur.days.length), 2) + ' 杯</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('chart') + '体重变化</span><span class="kpi-value">' + (wDelta == null ? '—' : (wDelta > 0 ? '+' : '') + U.num(wDelta, 1)) + '<small>' + (wDelta == null ? '' : 'kg') + '</small></span><span class="kpi-sub">' + (k.weights.length ? k.weights.length + ' 次记录' : '暂无数据') + '</span></div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">' + U.svgIcon('wallet') + '收入</span><span class="kpi-value" style="color:var(--good)">' + U.money(k.inc) + '</span><span class="kpi-sub">结余 ' + U.money(k.inc - k.out) + '</span></div></div>' +
      '</div>';
  }

  function timeCharts(k) {
    const byTag = new Map();
    k.cur.blocks.forEach((b) => {
      const m = Math.max(0, U.minutes(b.end) - U.minutes(b.start));
      byTag.set(b.tagId || 'none', (byTag.get(b.tagId || 'none') || 0) + m);
    });
    const rows = U.sortBy(Array.from(byTag.entries()).map(([id, m]) => ({ tag: S.s.tags.find((t) => t.id === id), m })), (x) => -x.m);
    const perDay = k.cur.days.map((d) => ({ d, v: U.sum(k.cur.blocks.filter((b) => b.date === d), (b) => Math.max(0, U.minutes(b.end) - U.minutes(b.start))) }));
    return '<div class="card"><div class="card-head"><div><div class="card-title">' + U.svgIcon('clock') + '时间分布</div><div class="card-sub">' + (rows.length ? '共 ' + k.cur.blocks.length + ' 段记录' : '暂无记录') + '</div></div></div>' +
      (rows.length ? '<div class="grid cols-2 keep-2"><div>' + Chart.donut({
        items: rows.map((x) => ({ label: x.tag ? x.tag.name : '未分类', value: x.m, color: x.tag ? U.safeColor(x.tag.color) : '#94a3b8' })),
        format: (v) => U.hours(v) + 'h', centerValue: U.hours(k.mins) + 'h', centerLabel: '合计', legend: false
      }) + '</div><div class="stack" style="gap:8px">' + Chart.hbars({
        items: rows.map((x) => ({ label: x.tag ? x.tag.name : '未分类', value: x.m, color: x.tag ? U.safeColor(x.tag.color) : '#94a3b8' })),
        format: (v) => U.dur(v)
      }) + '</div></div>' +
        '<div class="divider"></div><div class="small muted" style="margin-bottom:6px">每日记录时长</div>' +
        Chart.bars({ items: perDay.map((x) => ({ label: U.dateShort(x.d), value: x.v, color: x.d === U.todayKey() ? 'var(--accent)' : '#b9b5e4' })), height: 110, format: (v) => U.dur(v) })
        : Chart.empty('这段时间还没有时间记录')) +
      '</div>';
  }

  function moneyCharts(k) {
    const outCats = U.sortBy(S.s.cats.filter((c) => c.type === 'out').map((c) => ({ c, v: U.sum(k.cur.tx.filter((t) => t.catId === c.id), (t) => t.amount) })).filter((x) => x.v > 0), (x) => -x.v);
    const perDay = k.cur.days.map((d) => ({ d, v: U.sum(k.cur.tx.filter((t) => t.type === 'out' && t.date === d), (t) => t.amount) }));
    return '<div class="card"><div class="card-head"><div><div class="card-title">' + U.svgIcon('wallet') + '收支结构</div><div class="card-sub">支出 ' + U.money(k.out) + ' · 收入 ' + U.money(k.inc) + '</div></div></div>' +
      (outCats.length ? '<div class="grid cols-2 keep-2"><div>' + Chart.donut({
        items: outCats.map((x) => ({ label: x.c.name, value: x.v, color: U.safeColor(x.c.color) })),
        format: (v) => U.moneyShort(v), centerValue: U.moneyShort(k.out), centerLabel: '总支出', legend: false
      }) + '</div><div>' + Chart.hbars({
        items: outCats.map((x) => ({ label: x.c.name, value: x.v, color: U.safeColor(x.c.color) })),
        format: (v) => U.moneyShort(v)
      }) + '</div></div>' : Chart.empty('这段时间没有支出')) +
      '<div class="divider"></div><div class="small muted" style="margin-bottom:6px">每日支出</div>' +
      Chart.bars({ items: perDay.map((x) => ({ label: U.dateShort(x.d), value: x.v, color: '#c9c5ea' })), height: 100, format: (v) => U.money(v) }) +
      '</div>';
  }

  function bodyCharts(k) {
    const sleep = k.cur.daily.map((x) => { const v = U.sleepMinutes(x.day.sleep.night) + U.sleepMinutes(x.day.sleep.nap); return v ? v / 60 : null; });
    const weight = k.cur.daily.map((x) => x.day.weight);
    const milkDays = k.cur.days.map((d) => { const m = S.day(d).milk; return m.had ? (U.sum(Object.values(m.brands || {})) || 1) : 0; });
    const labels = k.cur.days.map((d) => U.dateShort(d));
    return '<div class="card"><div class="card-head"><div><div class="card-title">' + U.svgIcon('moon') + '睡眠时长</div><div class="card-sub">单位：小时</div></div></div>' +
      (sleep.some((v) => v) ? Chart.line({ values: sleep, labels, height: 120, color: '#6366f1', format: (v) => U.num(v, 1) }) : Chart.empty('暂无睡眠记录')) +
      '</div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">' + U.svgIcon('chart') + '体重趋势</div><div class="card-sub">单位：kg</div></div></div>' +
      (weight.some((v) => v != null) ? Chart.line({ values: weight, labels, height: 120, color: '#16a34a', format: (v) => U.num(v, 1) }) : Chart.empty('暂无体重记录')) +
      '</div>' +
      (k.milk ? '<div class="card"><div class="card-head"><div><div class="card-title">' + U.svgIcon('cup') + '奶茶日历</div><div class="card-sub">共 ' + k.milk + ' 杯</div></div></div>' +
        Chart.bars({ items: milkDays.map((v, i) => ({ label: labels[i], value: v, color: v ? '#c99a6b' : '#eeeaf5' })), height: 90, format: (v) => v + ' 杯' }) +
        '</div>' : '');
  }

  function taskChart(k) {
    const tasks = S.s.tasks.filter((t) => !t.archived);
    const top = U.sortBy(tasks, (t) => -(t.repeat ? T.monthRate(t, U.monthOf(U.todayKey())).rate : t.done ? 100 : 0)).slice(0, 8);
    if (!top.length) return '';
    return '<div class="card"><div class="card-head"><div><div class="card-title">' + U.svgIcon('task') + '事务与习惯</div><div class="card-sub">本期计划日完成情况</div></div></div>' +
      Chart.hbars({
        items: top.map((t) => {
          let rate;
          if (t.repeat) {
            let due = 0, done = 0;
            k.cur.days.forEach((d) => { if (d <= U.todayKey() && T.dueOn(t, d)) { due++; if (T.isDone(t, d)) done++; } });
            rate = due ? Math.round((done / due) * 100) : 0;
          } else {
            const inRange = t.date >= k.cur.days[0] && t.date <= k.cur.days[k.cur.days.length - 1];
            rate = inRange ? (t.done ? 100 : 0) : 0;
          }
          return { label: t.title, value: rate, color: rate >= 80 ? 'var(--good)' : rate >= 40 ? 'var(--accent)' : '#e11d48' };
        }),
        format: (v) => v + '%'
      }) + '</div>';
  }

  function render() {
    const r = range();
    const k = kpis(r);
    return '<div class="tt-toolbar">' +
      '<div class="segmented"><button class="' + (scale === 'week' ? 'is-on' : '') + '" data-act="stats:scale" data-scale="week">周</button>' +
      '<button class="' + (scale === 'month' ? 'is-on' : '') + '" data-act="stats:scale" data-scale="month">月</button>' +
      '<button class="' + (scale === 'year' ? 'is-on' : '') + '" data-act="stats:scale" data-scale="year">年</button></div>' +
      '<div class="segmented"><button data-act="stats:step" data-n="-1">' + U.svgIcon('left') + '</button>' +
      '<button data-act="stats:now">当前</button>' +
      '<button data-act="stats:step" data-n="1">' + U.svgIcon('right') + '</button></div>' +
      '<strong>' + esc(r.label) + '</strong>' +
      '<span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="stats:print">' + U.svgIcon('print') + '打印 / PDF</button>' +
      '<button class="btn btn-sm" data-act="stats:csv">' + U.svgIcon('download') + 'CSV</button>' +
      '</div>' +
      kpiGrid(k) +
      '<div class="grid" style="margin-top:16px;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)">' + timeCharts(k) + moneyCharts(k) + '</div>' +
      '<div class="grid cols-2" style="margin-top:16px">' + bodyCharts(k) + '</div>' +
      '<div style="margin-top:16px">' + taskChart(k) + '</div>' +
      '<p class="hint" style="margin-top:14px">统计口径：时间按记录日期归入；金额按发生日期归入；睡眠与体重取当日记录值。</p>';
  }

  /* ---------- 打印报告 ---------- */
  function buildReport() {
    const r = range();
    const k = kpis(r);
    const byTag = new Map();
    k.cur.blocks.forEach((b) => {
      const m = Math.max(0, U.minutes(b.end) - U.minutes(b.start));
      byTag.set(b.tagId || 'none', (byTag.get(b.tagId || 'none') || 0) + m);
    });
    const tagRows = U.sortBy(Array.from(byTag.entries()), (x) => -x[1]);
    const outCats = U.sortBy(S.s.cats.filter((c) => c.type === 'out').map((c) => ({ c, v: U.sum(k.cur.tx.filter((t) => t.catId === c.id), (t) => t.amount) })).filter((x) => x.v > 0), (x) => -x.v);
    const totalMins = Math.max(1, k.mins);
    const root = document.getElementById('print-root');
    root.innerHTML =
      '<h1>时间簿 · 生活记录报告</h1>' +
      '<p class="p-muted">统计区间：' + r.start + ' 至 ' + r.end + ' ｜ 生成时间：' + new Date().toLocaleString('zh-CN') + '</p>' +
      '<div class="p-kpis">' +
      [['记录时长（小时）', U.hours(k.mins)], ['支出', U.money(k.out)], ['收入', U.money(k.inc)], ['结余', U.money(k.inc - k.out)],
        ['事务完成', k.done + ' / ' + k.due], ['平均睡眠（小时）', k.sleepVals.length ? U.num(U.avg(k.sleepVals) / 60, 1) : '—'],
        ['奶茶（杯）', k.milk], ['经期天数', k.periodDays]]
        .map(([a, b]) => '<div class="p-kpi"><b>' + b + '</b><span>' + a + '</span></div>').join('') +
      '</div>' +
      '<h2>时间分配</h2>' +
      (tagRows.length ? '<div class="p-bar">' + tagRows.map(([id, m]) => {
        const tag = S.s.tags.find((t) => t.id === id);
        return '<i style="width:' + ((m / totalMins) * 100).toFixed(2) + '%;background:' + (tag ? U.safeColor(tag.color) : '#94a3b8') + '"></i>';
      }).join('') + '</div><table><thead><tr><th>标签</th><th>时长</th><th>占比</th></tr></thead><tbody>' +
        tagRows.map(([id, m]) => {
          const tag = S.s.tags.find((t) => t.id === id);
          return '<tr><td>' + esc(tag ? tag.name : '未分类') + '</td><td>' + U.dur(m) + '</td><td>' + Math.round((m / totalMins) * 100) + '%</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="p-muted">无记录</p>') +
      '<h2>收支</h2>' +
      (outCats.length ? '<table><thead><tr><th>分类</th><th>金额</th><th>占比</th></tr></thead><tbody>' +
        outCats.map((x) => '<tr><td>' + esc(x.c.name) + '</td><td>' + U.money(x.v) + '</td><td>' + Math.round((x.v / Math.max(1, k.out)) * 100) + '%</td></tr>').join('') +
        '</tbody></table>' : '<p class="p-muted">无支出</p>') +
      '<h2>时间明细</h2>' +
      (k.cur.blocks.length ? '<table><thead><tr><th>日期</th><th>时间</th><th>活动</th><th>标签</th><th>时长</th></tr></thead><tbody>' +
        k.cur.blocks.slice().sort((a, b) => b.date.localeCompare(a.date) || a.start.localeCompare(b.start)).slice(0, 200).map((b) => {
          const tag = S.s.tags.find((t) => t.id === b.tagId);
          return '<tr><td>' + b.date + '</td><td>' + b.start + '–' + b.end + '</td><td>' + esc(b.activity) + '</td><td>' + esc(tag ? tag.name : '—') + '</td><td>' + U.dur(Math.max(0, U.minutes(b.end) - U.minutes(b.start))) + '</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="p-muted">无记录</p>') +
      '<h2>账目明细</h2>' +
      (k.cur.tx.length ? '<table><thead><tr><th>日期</th><th>类型</th><th>分类</th><th>金额</th><th>备注</th></tr></thead><tbody>' +
        k.cur.tx.slice().sort((a, b) => a.date.localeCompare(b.date)).map((t) => '<tr><td>' + t.date + '</td><td>' + (t.type === 'in' ? '收入' : '支出') + '</td><td>' + esc(S.cat(t.catId).name) + '</td><td>' + U.money(t.amount) + '</td><td>' + esc(t.note || '') + '</td></tr>').join('') +
        '</tbody></table>' : '<p class="p-muted">无记录</p>') +
      '<h2>日常与周期</h2>' +
      '<table><thead><tr><th>日期</th><th>体重</th><th>睡眠</th><th>饮水</th><th>奶茶</th><th>周期</th><th>备注</th></tr></thead><tbody>' +
      k.cur.daily.filter((x) => S.hasDay(x.d) || C.periodSet().has(x.d)).map((x) => {
        const d = x.day;
        const total = U.sleepMinutes(d.sleep.night) + U.sleepMinutes(d.sleep.nap);
        return '<tr><td>' + x.d + '</td><td>' + (d.weight != null ? U.num(d.weight, 1) : '—') + '</td><td>' + (total ? U.num(total / 60, 1) + 'h' : '—') + '</td><td>' + (d.water || '—') + '</td><td>' + (d.milk.had ? '是' : '—') + '</td><td>' + (C.periodSet().has(x.d) ? '经期' : '—') + '</td><td>' + esc(d.notes || '') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="p-foot">本报告由「时间簿」生成。数据保存在本机浏览器，请定期导出备份。周期相关预测仅为历史估算，不能作为医疗或避孕依据。</p>';
    return root;
  }
  function printReport() {
    buildReport();
    setTimeout(() => window.print(), 120);
  }

  function csvAll() {
    const r = range();
    const rows = [];
    rows.push(['类型', '日期', '开始', '结束/金额', '分类/标签', '备注']);
    S.blocks.filter((b) => b.date >= r.start && b.date <= r.end).sort((a, b) => a.date.localeCompare(b.date)).forEach((b) => {
      const tag = S.s.tags.find((t) => t.id === b.tagId);
      rows.push(['时间记录', b.date, b.start, b.end, tag ? tag.name : '', b.activity]);
    });
    S.txBetween(r.start, r.end).sort((a, b) => a.date.localeCompare(b.date)).forEach((t) => {
      rows.push(['账目', t.date, t.type === 'in' ? '收入' : '支出', String(t.amount), S.cat(t.catId).name, t.note || '']);
    });
    U.rangeKeys(r.start, r.end).forEach((d) => {
      const day = S.day(d);
      if (!S.hasDay(d)) return;
      const total = U.sleepMinutes(day.sleep.night) + U.sleepMinutes(day.sleep.nap);
      rows.push(['日常', d, '睡眠', total ? U.num(total / 60, 2) : '', day.weight != null ? '体重 ' + day.weight : '', (day.meals.breakfast || '') + ' / ' + (day.meals.lunch || '') + ' / ' + (day.meals.dinner || '')]);
    });
    C.periodSet();
    S.periods().filter((p) => p.start >= r.start && p.start <= r.end).forEach((p) => {
      rows.push(['经期', p.start, '至', p.end || '', (p.symptoms || []).join('、'), p.note || '']);
    });
    const csv = '\ufeff' + rows.map((row) => row.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    U.download('时间簿-统计-' + r.start + '_' + r.end + '.csv', csv, 'text/csv;charset=utf-8');
    UI.toast('已导出 CSV');
  }

  UI.register('stats', {
    scale(el) { scale = el.dataset.scale; App.refresh(); },
    step(el) {
      const n = Number(el.dataset.n) || 1;
      if (scale === 'week') anchor = U.addDays(anchor, n * 7);
      else if (scale === 'month') anchor = U.addMonths(anchor, n);
      else anchor = U.addMonths(anchor, n * 12);
      App.refresh();
    },
    now() { anchor = U.todayKey(); App.refresh(); },
    print() { printReport(); },
    csv() { csvAll(); }
  });

  window.StatsReport = { build: buildReport };

  window.Views.stats = {
    title: '统计',
    sub() { return '周、月、年，一页看完'; },
    top() { return ''; },
    render
  };
})();

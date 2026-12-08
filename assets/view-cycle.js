/* ============================================================
   视图 · 月经周期
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, C = window.Cycle, UI = window.UI;
  const esc = U.esc;

  const FLOWS = [
    { v: 'spotting', name: '点滴' },
    { v: 'light', name: '少' },
    { v: 'medium', name: '中' },
    { v: 'heavy', name: '多' }
  ];
  const SYMPTOMS = ['痛经', '腰酸', '乳房胀痛', '头痛', '疲劳', '情绪波动', '长痘', '食欲增加', '失眠', '腹泻', '水肿', '便秘'];

  let month = U.monthOf(U.todayKey());
  let selected = U.todayKey();
  let editing = null;

  const periodSet = () => C.periodSet();
  const predictedSet = () => C.predictedSet();
  const fertileSet = () => C.fertileSet();
  const ovSet = () => C.ovulationSet();

  function phaseText(ph) {
    return { period: '经期', follicular: '卵泡期', fertile: '易孕期', luteal: '黄体期', unknown: '暂无记录' }[ph] || '—';
  }

  function statusCard() {
    const today = U.todayKey();
    const ph = C.phase(today);
    const next = C.next();
    const until = C.daysUntilNext(today);
    const reg = C.regularity();
    const ongoing = C.ongoing();
    const lastStart = C.lastStart();
    const cycleDay = lastStart ? U.diffDays(lastStart, today) + 1 : null;
    return '<div class="card cycle-status">' +
      '<div class="row between" style="align-items:flex-start;gap:14px">' +
      '<div><div class="card-title" style="font-size:12px;color:var(--muted)">今日状态</div>' +
      '<div class="cycle-big">' + (cycleDay && cycleDay > 0 ? '第 ' + cycleDay + ' 天' : '—') + '</div>' +
      '<div class="row" style="gap:6px;margin-top:4px"><span class="pill ' + ({ period: 'bad', fertile: 'warn', follicular: 'accent' }[ph.phase] || '') + '">' + phaseText(ph.phase) + '</span>' +
      (ongoing ? '<span class="pill bad">经期第 ' + (U.diffDays(ongoing.start, today) + 1) + ' 天</span>' : '') +
      '</div></div>' +
      '<div class="cycle-countdown"><b class="num">' + (until == null ? '—' : Math.max(0, until)) + '</b><span>' + (until != null && until < 0 ? '天（已推迟）' : '天后预计月经') + '</span>' +
      (next ? '<small>' + U.dateShort(next.start) + ' ' + U.weekday(next.start) + '</small>' : '') + '</div>' +
      '</div>' +
      (lastStart ? '<div class="progress" style="margin-top:14px"><i style="width:' + U.clamp(((cycleDay || 1) / C.avgLength()) * 100, 3, 100) + '%;background:' + (ph.phase === 'period' ? '#e0457b' : 'var(--accent)') + '"></i></div>' +
        '<div class="row between small muted" style="margin-top:6px"><span>上次 ' + U.dateShort(lastStart) + '</span><span>平均周期 ' + C.avgLength() + ' 天</span></div>' : '') +
      '<div class="cycle-facts">' +
      '<div><span>平均周期</span><b class="num">' + C.avgLength() + '<small>天</small></b></div>' +
      '<div><span>平均经期</span><b class="num">' + C.avgPeriodLength() + '<small>天</small></b></div>' +
      '<div><span>周期波动</span><b class="num">' + (reg ? '±' + U.num(reg.sd, 1) : '—') + '<small>' + (reg ? '天' : '') + '</small></b></div>' +
      '<div><span>记录周期</span><b class="num">' + Math.max(0, S.periods().length - 1) + '<small>个</small></b></div>' +
      '</div></div>';
  }

  function calendarCard() {
    const matrix = U.monthMatrix(month, S.s.settings.weekStart);
    const names = ['日', '一', '二', '三', '四', '五', '六'];
    const order = S.s.settings.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
    const head = order.map((i) => '<div class="cal-dow">' + names[i] + '</div>').join('');
    const ps = periodSet(), pr = predictedSet(), fe = fertileSet(), ov = ovSet();
    const cells = matrix.map((d) => {
      const cls = ['cal-cell'];
      const isMonth = d.slice(0, 7) === month;
      if (!isMonth) cls.push('is-out');
      if (d === U.todayKey()) cls.push('is-today');
      if (d === selected) cls.push('is-sel');
      if (ps.has(d)) cls.push('is-period');
      else if (pr.has(d)) cls.push('is-predicted');
      else if (fe.has(d)) cls.push('is-fertile');
      if (ov.has(d)) cls.push('is-ovulation');
      const log = S.log(d);
      const dots = [];
      if (log.flow) dots.push('<i style="background:#e0457b"></i>');
      if (log.symptoms && log.symptoms.length) dots.push('<i style="background:#8b5cf6"></i>');
      if (log.note) dots.push('<i style="background:#94a3b8"></i>');
      return '<button class="' + cls.join(' ') + '" data-act="cycle:pick" data-date="' + d + '">' + U.dayOfMonth(d) +
        (dots.length ? '<span class="mini">' + dots.join('') + '</span>' : '') + '</button>';
    }).join('');
    return '<div class="card cal-card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('calendar') + '周期日历</div><div class="card-sub">点选日期记录流量和症状</div></div>' +
      '<div class="row"><button class="icon-btn" data-act="cycle:month" data-n="-1">' + U.svgIcon('left') + '</button>' +
      '<strong style="font-size:13px">' + U.monthLabel(month) + '</strong>' +
      '<button class="icon-btn" data-act="cycle:month" data-n="1">' + U.svgIcon('right') + '</button></div></div>' +
      '<div class="cal">' + head + cells + '</div>' +
      '<div class="cal-legend"><span><i style="background:#e0457b"></i>经期</span><span><i style="background:#f3c2d2"></i>预测经期</span><span><i style="background:#bde3f5"></i>易孕期</span><span><i style="background:#3f9dc4"></i>排卵日</span><span><i style="background:#8b5cf6"></i>症状</span></div>' +
      '</div>';
  }

  function selectedCard() {
    const log = S.log(selected);
    const ps = periodSet();
    const inPeriod = ps.has(selected);
    const periodEntry = S.periods().find((p) => selected >= p.start && selected <= (p.end || p.start));
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.dateLabel(selected) + '</div><div class="card-sub">' + (inPeriod ? '这一天在经期内' : '记录当天的身体状态') + '</div></div>' +
      '<div class="row">' +
      (periodEntry ? '<button class="btn btn-sm" data-act="period:edit" data-id="' + esc(periodEntry.id) + '">编辑经期</button>' :
        '<button class="btn btn-soft btn-sm" data-act="period:start-here">把这一天设为经期开始</button>') +
      '</div></div>' +
      '<div class="field"><span>流量</span><div class="chips">' + FLOWS.map((f) =>
        '<button class="chip' + (log.flow === f.v ? ' is-on' : '') + '" data-act="cycle:flow" data-v="' + f.v + '">' + f.name + '</button>').join('') +
      (log.flow ? '<button class="chip" data-act="cycle:flow" data-v="">清除</button>' : '') + '</div></div>' +
      '<div class="field" style="margin-top:12px"><span>症状（可多选）</span><div class="chips">' + SYMPTOMS.map((s) =>
        '<button class="chip' + ((log.symptoms || []).indexOf(s) >= 0 ? ' is-on' : '') + '" data-act="cycle:symptom" data-v="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div></div>' +
      '<label class="field" style="margin-top:12px"><span>备注</span><input value="' + esc(log.note || '') + '" placeholder="例如 第一天腰酸，热敷后缓解" data-set="cycle:note" data-fkey="cycle-note"></label>' +
      ((log.symptoms && log.symptoms.length) || log.flow ? '<p class="hint" style="margin-top:8px">' + (log.flow ? FLOWS.find((f) => f.v === log.flow).name + '流量 ' : '') + ((log.symptoms || []).join('、')) + '</p>' : '') +
      '</div>';
  }

  function statsCard() {
    const reg = C.regularity();
    const periods = S.periods();
    const recentLogs = U.sortBy(Object.keys(S.s.cycle.logs), (k) => k).reverse().slice(0, 6);
    const regText = !reg ? '数据不足' : reg.sd <= 2 ? '很规律' : reg.sd <= 4 ? '比较规律' : '波动较大';
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('chart') + '周期统计</div><div class="card-sub">基于最近 6 个周期</div></div>' +
      '<span class="pill ' + (reg ? (reg.sd <= 2 ? 'good' : reg.sd <= 4 ? 'warn' : 'bad') : '') + '">' + regText + '</span></div>' +
      '<div class="mini-stats">' +
      '<div><b class="num">' + C.avgLength() + '</b><span>平均周期（天）</span></div>' +
      '<div><b class="num">' + C.avgPeriodLength() + '</b><span>平均经期（天）</span></div>' +
      '<div><b class="num">' + (reg ? reg.min + '–' + reg.max : '—') + '</b><span>最短–最长</span></div>' +
      '<div><b class="num">' + periods.length + '</b><span>已记录经期</span></div>' +
      '</div>' +
      (recentLogs.length ? '<div class="divider"></div><div class="small muted" style="margin-bottom:6px">最近的身体记录</div><div class="rows">' +
        recentLogs.map((d) => {
          const l = S.log(d);
          const flowName = l.flow ? (FLOWS.find((f) => f.v === l.flow) || {}).name + '流量' : '';
          const desc = [flowName, (l.symptoms || []).join('、')].filter(Boolean).join(' · ') || l.note || '—';
          return '<div class="row-item" data-act="cycle:pick" data-date="' + d + '" style="cursor:pointer">' +
            '<span class="date-chip">' + U.dateShort(d) + '</span>' +
            '<div class="row-main"><div class="row-title"><span class="truncate">' + esc(desc) + '</span></div>' +
            (l.note && desc !== l.note ? '<div class="row-sub">' + esc(l.note) + '</div>' : '') + '</div></div>';
        }).join('') + '</div>' : '') +
      '</div>';
  }

  function periodListCard() {
    const periods = S.periods().slice().reverse();
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('heart') + '经期记录</div><div class="card-sub">' + periods.length + ' 条</div></div>' +
      '<button class="btn btn-sm" data-act="period:add">' + U.svgIcon('plus') + '新增</button></div>' +
      (periods.length ? '<div class="rows">' + periods.map((p) => {
        const len = p.end ? U.diffDays(p.start, p.end) + 1 : U.diffDays(p.start, U.todayKey()) + 1;
        return '<div class="row-item">' +
          '<span class="period-badge" style="background:' + (p.end ? '#fbe3eb' : '#e0457b') + ';color:' + (p.end ? '#b93a63' : '#fff') + '">' + (p.end ? '经' : '进行中') + '</span>' +
          '<div class="row-main"><div class="row-title">' + U.dateShort(p.start) + (p.end ? ' – ' + U.dateShort(p.end) : ' – 至今') + '</div>' +
          '<div class="row-sub">' + len + ' 天' + (p.note ? ' · ' + esc(p.note) : '') + '</div></div>' +
          '<span class="row-actions"><button class="icon-btn" data-act="period:edit" data-id="' + esc(p.id) + '">' + U.svgIcon('edit') + '</button>' +
          '<button class="icon-btn is-danger" data-act="period:del" data-id="' + esc(p.id) + '">' + U.svgIcon('trash') + '</button></span></div>';
      }).join('') + '</div>' : '<div class="empty">' + U.svgIcon('heart') + '<p>还没有经期记录</p><button class="btn btn-soft btn-sm" data-act="period:add">记录第一次</button></div>') +
      '</div>';
  }

  function predictCard() {
    const list = C.futurePredictions(3);
    if (!list.length) return '<div class="card"><div class="card-head"><div class="card-title">' + U.svgIcon('calendar') + '预测</div></div><div class="empty">' + U.svgIcon('sparkle') + '<p>记录两次经期后可预测</p></div></div>';
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('sparkle') + '未来三次</div><div class="card-sub">按平均周期 ' + C.avgLength() + ' 天推算</div></div></div>' +
      '<div class="predict-list">' + list.map((p, i) =>
        '<div class="predict-row"><span class="pill ' + (i ? '' : 'bad') + '">' + (i + 1) + '</span>' +
        '<div><b>' + U.dateShort(p.start) + ' ' + U.weekday(p.start) + '</b><small>预计持续 ' + U.diffDays(p.start, p.end) + ' 天</small></div>' +
        '<span class="muted small nowrap">' + U.diffDays(U.todayKey(), p.start) + ' 天后</span></div>').join('') + '</div>' +
      '<div class="divider"></div>' +
      '<div class="predict-note"><b>排卵日</b><span>' + U.dateShort(list[0].ov) + ' 前后</span></div>' +
      '<div class="predict-note"><b>易孕窗口</b><span>' + U.dateShort(list[0].fertileStart) + ' – ' + U.dateShort(list[0].fertileEnd) + '</span></div>' +
      '<p class="hint" style="margin-top:8px">预测只是基于历史平均值的估算，可能提前或推迟数天；不能用于避孕或替代医疗建议。</p>' +
      '</div>';
  }

  function render() {
    return '<div class="tt-toolbar">' +
      '<div class="segmented"><button data-act="cycle:month" data-n="-1">' + U.svgIcon('left') + '</button>' +
      '<button data-act="cycle:this-month">本月</button>' +
      '<button data-act="cycle:month" data-n="1">' + U.svgIcon('right') + '</button></div>' +
      '<strong>' + U.monthLabel(month) + '</strong>' +
      '<span class="spacer"></span>' +
      '<span class="date-pill">' + S.periods().length + ' 次记录</span>' +
      '</div>' +
      '<div class="cycle-grid">' +
      '<div class="stack">' + statusCard() + calendarCard() + selectedCard() + '</div>' +
      '<div class="stack">' + predictCard() + statsCard() + periodListCard() + '</div>' +
      '</div>' +
      '<p class="disclaimer">' + U.svgIcon('info') + '所有预测仅根据你记录的历史周期估算，存在个体差异；若有异常出血、剧烈疼痛等情况，请及时就医。</p>';
  }

  /* ---------- 经期弹窗 ---------- */
  function openPeriod(id, defaults) {
    const p = id ? S.period(id) : null;
    const dlg = document.getElementById('dlg-period');
    const form = document.getElementById('form-period');
    document.getElementById('period-error').hidden = true;
    editing = p ? p.id : null;
    document.getElementById('period-title').textContent = p ? '编辑经期' : '记录经期';
    form.start.value = p ? p.start : ((defaults && defaults.start) || U.todayKey());
    form.end.value = p ? (p.end || '') : '';
    form.note.value = p ? (p.note || '') : '';
    document.getElementById('period-title').textContent = p ? '编辑经期' : '记录经期';
    const log = S.log(p ? p.start : form.start.value);
    document.getElementById('flow-chips').innerHTML = FLOWS.map((f) =>
      '<button type="button" class="chip' + ((p && p.flow === f.v) || (!p && log.flow === f.v) ? ' is-on' : '') + '" data-act="period:flow" data-v="' + f.v + '">' + f.name + '</button>').join('');
    const syms = (p && p.symptoms) || log.symptoms || [];
    document.getElementById('symptom-chips').innerHTML = SYMPTOMS.map((s) =>
      '<button type="button" class="chip' + (syms.indexOf(s) >= 0 ? ' is-on' : '') + '" data-act="period:symptom" data-v="' + esc(s) + '">' + esc(s) + '</button>').join('');
    document.getElementById('dlg-period').dataset.flow = (p && p.flow) || log.flow || '';
    document.getElementById('dlg-period').dataset.symptoms = JSON.stringify(syms);
    form.querySelector('[data-act="period:delete"]').hidden = !p;
    if (!dlg.open) dlg.showModal();
  }

  function savePeriod() {
    const form = document.getElementById('form-period');
    const dlg = document.getElementById('dlg-period');
    const start = form.start.value;
    const end = form.end.value;
    const flow = dlg.dataset.flow || '';
    const symptoms = JSON.parse(dlg.dataset.symptoms || '[]');
    const note = form.note.value.trim();
    if (!U.valid(start)) { document.getElementById('period-error').textContent = '请选择开始日期'; document.getElementById('period-error').hidden = false; return false; }
    if (end && !U.valid(end)) { document.getElementById('period-error').textContent = '结束日期无效'; document.getElementById('period-error').hidden = false; return false; }
    if (end && end < start) { document.getElementById('period-error').textContent = '结束日期不能早于开始日期'; document.getElementById('period-error').hidden = false; return false; }
    document.getElementById('period-error').hidden = true;
    if (editing) {
      const p = S.period(editing);
      if (p) { p.start = start; p.end = end || null; p.note = note; p.flow = flow; p.symptoms = symptoms; }
      UI.toast('已更新经期记录');
    } else {
      S.s.cycle.periods.push({ id: U.uid('pd'), start, end: end || null, note, flow, symptoms });
      UI.toast('已记录经期，开始为下次做预测', { type: 'good' });
    }
    editing = null;
    month = U.monthOf(start);
    selected = start;
    S.commit();
    return true;
  }

  UI.register('period', {
    add() { openPeriod(null); },
    save() { if (savePeriod()) document.getElementById('dlg-period').close(); },
    edit(el) { openPeriod(el.dataset.id); },
    'start-here'() { openPeriod(null, { start: selected }); },
    del(el) {
      const id = el.dataset.id;
      const idx = S.s.cycle.periods.findIndex((p) => p.id === id);
      if (idx < 0) return;
      const snap = S.s.cycle.periods[idx];
      S.s.cycle.periods.splice(idx, 1);
      S.commit();
      UI.toast('已删除', { action: () => { S.s.cycle.periods.splice(idx, 0, snap); S.commit(); } });
    },
    delete() {
      if (!editing) return;
      S.s.cycle.periods = S.s.cycle.periods.filter((p) => p.id !== editing);
      const d = document.getElementById('dlg-period'); d.returnValue = ''; d.close();
      editing = null;
      S.commit();
      UI.toast('已删除');
    },
    flow(el) {
      const dlg = document.getElementById('dlg-period');
      const v = el.dataset.v;
      dlg.dataset.flow = dlg.dataset.flow === v ? '' : v;
      document.getElementById('flow-chips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-on', c.dataset.v === dlg.dataset.flow));
    },
    symptom(el) {
      const dlg = document.getElementById('dlg-period');
      const list = JSON.parse(dlg.dataset.symptoms || '[]');
      const i = list.indexOf(el.dataset.v);
      if (i >= 0) list.splice(i, 1); else list.push(el.dataset.v);
      dlg.dataset.symptoms = JSON.stringify(list);
      document.getElementById('symptom-chips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-on', list.indexOf(c.dataset.v) >= 0));
    }
  });

  UI.register('cycle', {
    month(el) { month = U.monthOf(U.addMonths(month + '-01', Number(el.dataset.n) || 1)); App.refresh(); },
    'this-month'() { month = U.monthOf(U.todayKey()); selected = U.todayKey(); App.refresh(); },
    today() { month = U.monthOf(U.todayKey()); selected = U.todayKey(); App.refresh(); },
    pick(el) { selected = el.dataset.date; month = U.monthOf(selected); App.refresh(); },
    flow(el) {
      const v = el.dataset.v;
      const cur = S.log(selected).flow;
      S.setLog(selected, { flow: cur === v ? '' : v });
      if (v && !periodSet().has(selected)) UI.toast('提示：这一天还没被标为经期，可在右上角添加经期记录');
      App.refresh();
    },
    symptom(el) {
      const cur = (S.log(selected).symptoms || []).slice();
      const i = cur.indexOf(el.dataset.v);
      if (i >= 0) cur.splice(i, 1); else cur.push(el.dataset.v);
      S.setLog(selected, { symptoms: cur });
      App.refresh();
    },
    note(el) {
      S.setLog(selected, { note: el.value.trim() });
      App.refresh({ keepFocus: true });
    },
    'today-log'() { selected = U.todayKey(); month = U.monthOf(selected); App.go('cycle'); }
  });

  window.CycleView = { openPeriod };

  window.Views.cycle = {
    title: '月经周期',
    sub() { return '记录经期与身体信号，了解自己的节律'; },
    top() { return '<button class="btn btn-sm" data-act="cycle:today">今天</button><button class="btn btn-primary btn-sm" data-act="period:add">' + U.svgIcon('plus') + '<span>记录经期</span></button>'; },
    render
  };
})();

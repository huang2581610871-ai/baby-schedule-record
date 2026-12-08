/* ============================================================
   视图 · 日常（体重 / 睡眠 / 三餐 / 饮水 / 奶茶 / 心情）
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, C = window.Cycle, UI = window.UI;
  const esc = U.esc;
  const MOODS = [
    { v: 'great', icon: '😄', label: '很好' },
    { v: 'good', icon: '🙂', label: '不错' },
    { v: 'ok', icon: '😐', label: '一般' },
    { v: 'tired', icon: '😪', label: '疲惫' },
    { v: 'low', icon: '😣', label: '低落' }
  ];
  const MEALS = [['breakfast', '早餐'], ['lunch', '午餐'], ['dinner', '晚餐']];

  let date = U.todayKey();

  function mealHistory() {
    const set = [];
    Object.keys(S.s.daily).forEach((k) => {
      const m = (S.s.daily[k] || {}).meals || {};
      Object.keys(m).forEach((key) => String(m[key] || '').split(/[、,，\s]+/).forEach((n) => {
        const name = n.trim();
        if (name && set.indexOf(name) < 0) set.push(name);
      }));
    });
    return set.slice(0, 80);
  }

  function weightSeries(days) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = U.addDays(date, -i);
      out.push({ d, v: S.day(d).weight });
    }
    return out;
  }

  function weightCard() {
    const day = S.day(date);
    const series = weightSeries(30);
    const vals = series.map((x) => x.v).filter((v) => v != null);
    const prev1 = S.day(U.addDays(date, -1)).weight;
    const prev7 = S.day(U.addDays(date, -7)).weight;
    const prev30 = S.day(U.addDays(date, -30)).weight;
    const delta = (a, b) => {
      if (a == null || b == null) return '<span class="delta">—</span>';
      const d = Math.round((a - b) * 10) / 10;
      if (!d) return '<span class="delta">持平</span>';
      return '<span class="delta ' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '+' : '') + d.toFixed(1) + ' kg</span>';
    };
    const min = vals.length ? Math.min(...vals) : 0;
    const max = vals.length ? Math.max(...vals) : 0;
    return '<div class="card daily-card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('chart') + '体重</div><div class="card-sub">近 30 天有 ' + vals.length + ' 次记录' + (vals.length ? ' · 区间 ' + U.num(min, 1) + '–' + U.num(max, 1) + ' kg' : '') + '</div></div></div>' +
      '<div class="daily-big-input"><input id="d-weight" inputmode="decimal" value="' + (day.weight != null ? day.weight : '') + '" placeholder="—" data-set="daily:weight" data-fkey="d-weight"><span>kg</span></div>' +
      '<div class="delta-row"><div><span>较昨天</span>' + delta(day.weight, prev1) + '</div><div><span>较上周</span>' + delta(day.weight, prev7) + '</div><div><span>较上月</span>' + delta(day.weight, prev30) + '</div></div>' +
      (vals.length > 1 ? Chart.line({ values: series.map((x) => x.v), labels: series.map((x) => U.dateShort(x.d)), height: 120, color: 'var(--accent)', format: (v) => U.num(v, 1) }) : '<div class="chart-empty">记录两次以上就能看到趋势</div>') +
      '</div>';
  }

  function sleepCard() {
    const day = S.day(date);
    const night = U.sleepMinutes(day.sleep.night);
    const nap = U.sleepMinutes(day.sleep.nap);
    const deep = U.sleepMinutes(day.sleep.deep);
    const total = night + nap;
    const ratio = night ? Math.round((deep / night) * 100) : 0;
    const week = Array.from({ length: 14 }, (_, i) => {
      const d = U.addDays(date, -(13 - i));
      const dd = S.day(d);
      return { d, v: U.sleepMinutes(dd.sleep.night) + U.sleepMinutes(dd.sleep.nap) };
    });
    const goal = Number(S.s.settings.sleepGoal) || 8;
    return '<div class="card daily-card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('moon') + '睡眠</div><div class="card-sub">可填 7:30 或 7.5，深睡单独填</div></div>' +
      '<span class="pill ' + (total / 60 >= goal ? 'good' : total ? 'warn' : '') + '">目标 ' + goal + ' 小时</span></div>' +
      '<div class="grid cols-3 keep-2 sleep-inputs">' +
      '<label class="field"><span>夜间睡眠</span><input id="d-night" value="' + esc(day.sleep.night) + '" placeholder="7:30" data-set="daily:sleep" data-field="night" data-fkey="d-night"></label>' +
      '<label class="field"><span>午睡</span><input id="d-nap" value="' + esc(day.sleep.nap) + '" placeholder="0:30" data-set="daily:sleep" data-field="nap" data-fkey="d-nap"></label>' +
      '<label class="field"><span>深睡</span><input id="d-deep" value="' + esc(day.sleep.deep) + '" placeholder="1:30" data-set="daily:sleep" data-field="deep" data-fkey="d-deep"></label>' +
      '</div>' +
      '<div class="sleep-total"><div><b class="num">' + U.num(total / 60, 1) + '</b><span>小时合计</span></div>' +
      '<div><b class="num">' + (deep ? U.dur(deep) : '—') + '</b><span>深睡</span></div>' +
      '<div><b class="num">' + (ratio ? ratio + '%' : '—') + '</b><span>深睡占比</span></div></div>' +
      (total ? '<div class="progress" style="margin-top:10px"><i style="width:' + U.clamp((total / 60 / goal) * 100, 2, 100) + '%;background:' + (total / 60 >= goal ? 'var(--good)' : 'var(--accent)') + '"></i></div>' : '') +
      (U.sum(week, (x) => x.v) ? '<div class="small muted" style="margin-top:10px">近 14 天睡眠时长</div>' + Chart.bars({ items: week.map((x) => ({ label: String(U.dayOfMonth(x.d)), value: x.v, color: x.d === date ? 'var(--accent)' : '#b9b5e4' })), height: 96, maxLabels: 7, format: (v) => (v ? U.num(v / 60, 1) + 'h' : '0') }) : '') +
      '</div>';
  }

  function mealsCard() {
    const day = S.day(date);
    const hist = mealHistory();
    const datalist = '<datalist id="meal-list">' + hist.map((n) => '<option value="' + esc(n) + '">').join('') + '</datalist>';
    return '<div class="card daily-card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('cup') + '三餐</div><div class="card-sub">多项用顿号分隔，之后可从下拉选择</div></div></div>' +
      datalist +
      '<div class="stack">' + MEALS.map(([key, label]) =>
        '<label class="field meal-field"><span>' + label + '</span><input list="meal-list" value="' + esc(day.meals[key]) + '" placeholder="例如 燕麦、鸡蛋" data-set="daily:meal" data-field="' + key + '" data-fkey="d-' + key + '"></label>'
      ).join('') + '</div>' +
      (hist.length ? '<div class="chips" style="margin-top:10px">' + hist.slice(0, 10).map((n) => '<button class="chip" data-act="daily:quick-meal" data-name="' + esc(n) + '">+ ' + esc(n) + '</button>').join('') + '</div>' : '') +
      '</div>';
  }

  function waterCard() {
    const day = S.day(date);
    const goal = Number(S.s.settings.waterGoal) || 8;
    const cups = [1, 2, 3, 4, 5, 6, 7, 8];
    return '<div class="card daily-card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('water') + '饮水</div><div class="card-sub">目标 ' + goal + ' 杯（每杯约 250ml）</div></div>' +
      '<div class="row"><button class="icon-btn" data-act="daily:water" data-delta="-1">' + U.svgIcon('minus') + '</button>' +
      '<b class="num" style="min-width:26px;text-align:center">' + (day.water || 0) + '</b>' +
      '<button class="icon-btn" data-act="daily:water" data-delta="1">' + U.svgIcon('plus') + '</button></div></div>' +
      '<div class="cups">' + cups.map((i) =>
        '<button class="cup' + (i <= day.water ? ' is-on' : '') + '" data-act="daily:water-set" data-n="' + i + '" aria-label="' + i + ' 杯">' + U.svgIcon('water') + '</button>'
      ).join('') + '</div>' +
      '<div class="progress" style="margin-top:12px"><i style="width:' + U.clamp(((day.water || 0) / goal) * 100, 0, 100) + '%"></i></div>' +
      '<div class="muted small" style="margin-top:6px">' + ((day.water || 0) >= goal ? '今天的水喝够啦' : '还差 ' + Math.max(0, goal - (day.water || 0)) + ' 杯') + '</div>' +
      '</div>';
  }

  function cupsOf(d) { const m = S.day(d).milk; return m.had ? U.sum(Object.values(m.brands || {})) || 1 : 0; }

  function milkCard() {
    const day = S.day(date);
    const today = U.todayKey();
    const ws = U.startOfWeek(today, S.s.settings.weekStart);
    const lastWs = U.addDays(ws, -7);
    const weekCups = U.sum(U.rangeKeys(ws, U.addDays(ws, 6)), cupsOf);
    const lastCups = U.sum(U.rangeKeys(lastWs, U.addDays(lastWs, 6)), cupsOf);
    const monthCups = U.sum(U.rangeKeys(U.monthStart(today), U.monthEnd(today)), cupsOf);
    const yearCups = U.sum(U.rangeKeys(today.slice(0, 4) + '-01-01', today.slice(0, 4) + '-12-31'), cupsOf);
    const brands = day.milk.brands || {};
    const brandNames = Object.keys(brands);
    const allBrands = [];
    Object.values(S.s.daily).forEach((d) => {
      const m = d && d.milk;
      if (m && m.brands) Object.keys(m.brands).forEach((n) => { if (allBrands.indexOf(n) < 0) allBrands.push(n); });
    });
    const monthBrands = {};
    U.rangeKeys(U.monthStart(today), U.monthEnd(today)).forEach((d) => {
      const m = S.day(d).milk;
      if (m.had) Object.keys(m.brands || {}).forEach((n) => { monthBrands[n] = (monthBrands[n] || 0) + (m.brands[n] || 1); });
    });
    const rank = U.sortBy(Object.entries(monthBrands), (x) => -x[1]).slice(0, 5);
    const weeks = [];
    for (let i = 5; i >= 0; i--) {
      const s = U.addDays(ws, -7 * i);
      weeks.push({ label: U.dateShort(s), v: U.sum(U.rangeKeys(s, U.addDays(s, 6)), cupsOf) });
    }
    const delta = weekCups - lastCups;
    return '<div class="card daily-card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('cup') + '奶茶</div><div class="card-sub">今天' + (day.milk.had ? '喝了 ' + (U.sum(Object.values(brands)) || 1) + ' 杯' : '还没喝') + '</div></div>' +
      '<button class="btn btn-sm ' + (day.milk.had ? 'btn-soft' : '') + '" data-act="daily:milk-toggle">' + (day.milk.had ? '取消今天的记录' : '记录一杯') + '</button></div>' +
      '<div class="milk-stats">' +
      '<div><b class="num">' + weekCups + '</b><span>本周</span></div>' +
      '<div><b class="num">' + lastCups + '</b><span>上周</span></div>' +
      '<div><b class="num ' + (delta > 0 ? 'up' : delta < 0 ? 'down' : '') + '">' + (delta > 0 ? '+' : '') + delta + '</b><span>较上周</span></div>' +
      '<div><b class="num">' + monthCups + '</b><span>本月</span></div>' +
      '<div><b class="num">' + yearCups + '</b><span>本年</span></div>' +
      '</div>' +
      (day.milk.had ? '<div class="chips" style="margin-top:12px">' +
        (brandNames.length ? brandNames.map((n) => '<span class="chip is-on">' + esc(n) + ' ×' + brands[n] + '<button class="chip-x" data-act="daily:milk-minus" data-name="' + esc(n) + '">−</button></span>').join('') : '<span class="hint">选一个品牌，记录杯数</span>') +
        '</div><div class="row" style="margin-top:8px"><input id="milk-brand" class="input" style="height:32px;font-size:13px" placeholder="品牌名，回车添加" data-fkey="milk-brand" data-enter="daily:milk-add"><button class="btn btn-sm" data-act="daily:milk-add">添加</button></div>' : '') +
      '<div class="row wrap" style="margin-top:8px">' + ['喜茶', '霸王茶姬', '蜜雪冰城', '茶百道', '瑞幸', '古茗'].filter((n) => allBrands.indexOf(n) < 0).slice(0, 5).map((n) =>
        '<button class="chip" data-act="daily:milk-quick" data-name="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>' +
      (rank.length ? '<div class="divider"></div><div class="small muted" style="margin-bottom:6px">本月品牌排行</div>' +
        Chart.hbars({ items: rank.map(([n, v]) => ({ label: n, value: v, color: '#b98b5e' })), format: (v) => v + ' 杯' }) : '') +
      '<div class="divider"></div>' + Chart.bars({ items: weeks.map((x) => ({ label: x.label, value: x.v, color: '#c99a6b' })), height: 86, format: (v) => v + ' 杯' }) +
      '<div class="hint" style="margin-top:4px">近 6 周杯数</div>' +
      '</div>';
  }

  function moodCard() {
    const day = S.day(date);
    return '<div class="card daily-card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('sun') + '心情与记录</div><div class="card-sub">写点什么，留给以后的自己</div></div></div>' +
      '<div class="moods">' + MOODS.map((m) =>
        '<button class="mood' + (day.mood === m.v ? ' is-on' : '') + '" data-act="daily:mood" data-v="' + m.v + '">' +
        '<span>' + m.icon + '</span><small>' + m.label + '</small></button>').join('') + '</div>' +
      '<label class="field" style="margin-top:12px"><span>今天想记的事</span>' +
      '<textarea id="d-notes" rows="4" placeholder="身体感受、情绪、值得记住的小事…" data-set="daily:notes" data-fkey="d-notes">' + esc(day.notes) + '</textarea></label>' +
      '</div>';
  }

  function monthStrip() {
    const m = U.monthOf(date);
    const matrix = U.monthMatrix(m, S.s.settings.weekStart);
    const period = C.periodSet();
    const names = ['日', '一', '二', '三', '四', '五', '六'];
    const head = (S.s.settings.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6]).map((i) => '<div class="cal-dow">' + names[i] + '</div>').join('');
    const cells = matrix.map((d) => {
      const dd = S.day(d);
      const has = S.hasDay(d);
      const isMonth = d.slice(0, 7) === m;
      const cls = ['cal-cell'];
      if (!isMonth) cls.push('is-out');
      if (d === U.todayKey()) cls.push('is-today');
      if (d === date) cls.push('is-sel');
      if (period.has(d)) cls.push('is-period-soft');
      return '<button class="' + cls.join(' ') + '" data-act="daily:pick" data-date="' + d + '" title="' + U.dateLabel(d) + (has ? ' · 有记录' : '') + '">' + U.dayOfMonth(d) +
        '<span class="mini">' + (has ? '<i style="background:var(--accent)"></i>' : '') + (dd.weight != null ? '<i style="background:#16a34a"></i>' : '') + (dd.milk.had ? '<i style="background:#c99a6b"></i>' : '') + '</span></button>';
    }).join('');
    return '<div class="card cal-card"><div class="cal-head">' + monthNav(m) + '</div><div class="cal">' + head + cells + '</div>' +
      '<div class="cal-legend"><span><i style="background:var(--accent)"></i>有记录</span><span><i style="background:#16a34a"></i>体重</span><span><i style="background:#c99a6b"></i>奶茶</span><span><i style="background:#e0457b;opacity:.4"></i>经期</span></div></div>';
  }

  function monthNav(m) {
    return '<div class="row between"><strong>' + U.monthLabel(m) + '</strong>' +
      '<div class="row"><button class="icon-btn" data-act="daily:month" data-n="-1">' + U.svgIcon('left') + '</button>' +
      '<button class="icon-btn" data-act="daily:month" data-n="1">' + U.svgIcon('right') + '</button></div></div>';
  }

  function render() {
    const day = S.day(date);
    const total = U.sleepMinutes(day.sleep.night) + U.sleepMinutes(day.sleep.nap);
    return '<div class="tt-toolbar">' +
      '<div class="segmented"><button data-act="daily:step" data-n="-1">' + U.svgIcon('left') + '</button>' +
      '<button data-act="daily:today">今天</button>' +
      '<button data-act="daily:step" data-n="1">' + U.svgIcon('right') + '</button></div>' +
      '<input type="date" class="input" style="width:auto;height:32px" value="' + date + '" data-set="daily:date">' +
      '<strong>' + U.dateLabel(date) + '</strong>' +
      '<span class="spacer"></span>' +
      '<span class="date-pill">' + (S.hasDay(date) ? '已记录' : '尚未记录') + '</span>' +
      '<span class="date-pill">' + (total ? '睡眠 ' + U.num(total / 60, 1) + 'h' : '睡眠 —') + '</span>' +
      '</div>' +
      '<div class="grid daily-grid">' +
      '<div class="daily-main">' + weightCard() + '<div class="grid cols-2 keep-2" style="margin-top:14px">' + sleepCard() + waterCard() + '</div>' + '</div>' +
      '<div class="daily-side">' + monthStrip() + mealsCard() + moodCard() + '</div>' +
      '<div class="daily-full">' + milkCard() + '</div>' +
      '</div>';
  }

  UI.register('daily', {
    step(el) { date = U.addDays(date, Number(el.dataset.n) || 1); App.refresh(); },
    today() { date = U.todayKey(); App.refresh(); },
    date(el) { if (U.valid(el.value)) { date = el.value; App.refresh(); } },
    pick(el) { date = el.dataset.date; App.refresh(); },
    month(el) { date = U.addMonths(date, Number(el.dataset.n) || 1); App.refresh(); },
    weight(el) {
      const v = el.value.trim();
      const n = v === '' ? null : Number(String(v).replace(/[^\d.]/g, ''));
      if (v !== '' && (!isFinite(n) || n <= 0 || n > 400)) { UI.toast('请输入合理体重', { type: 'bad' }); App.refresh(); return; }
      S.saveDay(date, { weight: n });
      App.refresh({ keepFocus: true });
      if (n != null) UI.toast('体重已记录 ' + U.num(n, 1) + ' kg', { type: 'good', duration: 1400 });
    },
    sleep(el) {
      const field = el.dataset.field;
      const raw = el.value.trim();
      if (raw && !/^(\d{1,2}:\d{2}|\d+(\.\d+)?)$/.test(raw)) { UI.toast('请填 7:30 或 7.5 这样的格式', { type: 'bad' }); App.refresh(); return; }
      const d = S.day(date);
      const sleep = Object.assign({}, d.sleep, { [field]: raw });
      S.saveDay(date, { sleep });
      App.refresh({ keepFocus: true });
    },
    meal(el) {
      const d = S.day(date);
      S.saveDay(date, { meals: Object.assign({}, d.meals, { [el.dataset.field]: el.value.trim() }) });
      App.refresh({ keepFocus: true });
    },
    'quick-meal'(el) {
      const d = S.day(date);
      const name = el.dataset.name;
      const meals = Object.assign({}, d.meals);
      const slot = !meals.breakfast ? 'breakfast' : !meals.lunch ? 'lunch' : 'dinner';
      const cur = meals[slot];
      if (cur && cur.split(/[、,，]/).map((s) => s.trim()).indexOf(name) >= 0) { UI.toast('已经记过了'); return; }
      meals[slot] = cur ? cur + '、' + name : name;
      S.saveDay(date, { meals });
      App.refresh();
    },
    water(el) {
      const d = S.day(date);
      S.saveDay(date, { water: Math.max(0, (d.water || 0) + Number(el.dataset.delta)) });
      App.refresh();
    },
    'water-set'(el) {
      const d = S.day(date);
      const n = Number(el.dataset.n) || 0;
      S.saveDay(date, { water: (d.water || 0) === n ? n - 1 : n });
      App.refresh();
    },
    'milk-toggle'() {
      const d = S.day(date);
      const had = !d.milk.had;
      S.saveDay(date, { milk: Object.assign({}, d.milk, { had }) });
      App.refresh();
    },
    'milk-add'() {
      const input = document.getElementById('milk-brand');
      const name = (input && input.value.trim()) || '';
      if (!name) return;
      const d = S.day(date);
      const brands = Object.assign({}, d.milk.brands);
      brands[name] = (brands[name] || 0) + 1;
      S.saveDay(date, { milk: { had: true, brands } });
      App.refresh();
    },
    'milk-quick'(el) {
      const d = S.day(date);
      const brands = Object.assign({}, d.milk.brands);
      brands[el.dataset.name] = (brands[el.dataset.name] || 0) + 1;
      S.saveDay(date, { milk: { had: true, brands } });
      App.refresh();
      UI.toast('已记录 ' + el.dataset.name, { type: 'good', duration: 1200 });
    },
    'milk-minus'(el) {
      const d = S.day(date);
      const brands = Object.assign({}, d.milk.brands);
      const n = el.dataset.name;
      if (brands[n] > 1) brands[n] -= 1; else delete brands[n];
      S.saveDay(date, { milk: { had: true, brands } });
      App.refresh();
    },
    mood(el) {
      const d = S.day(date);
      S.saveDay(date, { mood: d.mood === el.dataset.v ? '' : el.dataset.v });
      App.refresh();
    },
    notes(el) {
      S.saveDay(date, { notes: el.value });
      App.refresh({ keepFocus: true });
    }
  });

  window.DailyView = { go(d) { date = d; App.go('daily'); } };

  window.Views.daily = {
    title: '日常记录',
    sub() { return '体重、睡眠、三餐、喝水和那杯奶茶'; },
    top() { return ''; },
    render
  };
})();

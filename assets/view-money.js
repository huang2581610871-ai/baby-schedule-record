/* ============================================================
   视图 · 记账
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, UI = window.UI;
  const esc = U.esc;

  let month = U.monthOf(U.todayKey());
  let filter = { type: 'all', cat: 'all', q: '' };
  let editing = null;
  let quickType = 'out';
  let quickCat = '';

  function monthTx() { return S.txBetween(month + '-01', U.monthEnd(month + '-01')); }
  function sumType(list, type) { return U.sum(list.filter((t) => t.type === type), (t) => t.amount); }

  function catsOf(type) { return S.s.cats.filter((c) => c.type === type); }
  function catChips(type, selectedId, act) {
    return '<div class="chips">' + catsOf(type).map((c) =>
      '<button class="chip' + (c.id === selectedId ? ' is-on' : '') + '" data-act="' + act + '" data-id="' + esc(c.id) + '"><i class="dot" style="background:' + U.safeColor(c.color) + '"></i>' + esc(c.name) + '</button>'
    ).join('') + '</div>';
  }

  function monthTiles() {
    const list = monthTx();
    const inc = sumType(list, 'in');
    const out = sumType(list, 'out');
    const net = inc - out;
    const prevMonth = U.monthOf(U.addMonths(month + '-01', -1));
    const prev = S.txBetween(prevMonth + '-01', U.monthEnd(prevMonth + '-01'));
    const prevOut = sumType(prev, 'out');
    const prevInc = sumType(prev, 'in');
    const delta = (a, b) => {
      if (!b) return '';
      const d = ((a - b) / b) * 100;
      if (!isFinite(d) || Math.abs(d) < 1) return '<span class="trend flat">与上月持平</span>';
      return '<span class="trend ' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '↑' : '↓') + ' ' + Math.abs(Math.round(d)) + '% 较上月</span>';
    };
    const budget = Number(S.s.settings.monthBudget) || 0;
    const usedPct = budget ? U.clamp((out / budget) * 100, 0, 100) : 0;
    return '<div class="grid cols-4">' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">支出</span><span class="kpi-value">' + U.money(out) + '</span>' + delta(out, prevOut) + '</div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">收入</span><span class="kpi-value" style="color:var(--good)">' + U.money(inc) + '</span>' + delta(inc, prevInc) + '</div></div>' +
      '<div class="tile"><div class="kpi"><span class="kpi-label">结余</span><span class="kpi-value" style="color:' + (net >= 0 ? 'var(--ink)' : 'var(--bad)') + '">' + U.money(net) + '</span>' +
      '<span class="kpi-sub">共 ' + list.length + ' 笔记录</span></div></div>' +
      '<div class="tile' + (budget && out > budget ? ' is-over' : '') + '"><div class="kpi"><span class="kpi-label">本月预算</span>' +
      '<span class="kpi-value">' + (budget ? U.money(Math.max(0, budget - out)) : '未设置') + '</span>' +
      (budget ? '<div class="progress ' + (out > budget ? 'is-bad' : usedPct > 80 ? 'is-warn' : 'is-good') + '" style="margin-top:6px"><i style="width:' + usedPct + '%"></i></div>' +
        '<span class="kpi-sub">已用 ' + Math.round((out / budget) * 100) + '% · 预算 ' + U.moneyShort(budget) + '</span>' :
        '<span class="kpi-sub"><button class="link-btn" data-act="app:go" data-route="settings">去设置 →</button></span>') +
      '</div></div>' +
      '</div>';
  }

  function quickForm() {
    const cats = catsOf(quickType);
    if (!quickCat || !cats.find((c) => c.id === quickCat)) quickCat = cats[0] ? cats[0].id : '';
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('plus') + '记一笔</div><div class="card-sub">金额支持算式，例如 12.5+8</div></div>' +
      '<div class="segmented"><button class="' + (quickType === 'out' ? 'is-on' : '') + '" data-act="money:qtype" data-type="out">支出</button>' +
      '<button class="' + (quickType === 'in' ? 'is-on' : '') + '" data-act="money:qtype" data-type="in">收入</button></div></div>' +
      '<form class="quick-money-2" data-form-act="money:quick-add">' +
      '<input id="m-amount" inputmode="decimal" placeholder="0.00" autocomplete="off" data-fkey="m-amount">' +
      '<select id="m-cat" data-set="money:qcat">' + cats.map((c) => '<option value="' + esc(c.id) + '"' + (c.id === quickCat ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>' +
      '<input type="date" id="m-date" value="' + U.todayKey() + '">' +
      '<input id="m-note" placeholder="备注（可选）" autocomplete="off" maxlength="40">' +
      '<button class="btn btn-primary" type="submit">保存</button>' +
      '</form>' +
      '<div class="chips" style="margin-top:10px">' + cats.slice(0, 8).map((c) =>
        '<button class="chip' + (c.id === quickCat ? ' is-on' : '') + '" data-act="money:qcat" data-id="' + esc(c.id) + '">' + esc(c.name) + '</button>').join('') + '</div>' +
      '</div>';
  }

  function ledger() {
    let list = monthTx();
    if (filter.type !== 'all') list = list.filter((t) => t.type === filter.type);
    if (filter.cat !== 'all') list = list.filter((t) => t.catId === filter.cat);
    if (filter.q) {
      const q = filter.q.toLowerCase();
      list = list.filter((t) => (t.note || '').toLowerCase().indexOf(q) >= 0 || S.cat(t.catId).name.toLowerCase().indexOf(q) >= 0);
    }
    list = list.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.id > a.id ? 1 : -1));
    const groups = Array.from(U.groupBy(list, (t) => t.date).entries());
    const rowsHTML = groups.map(([date, items]) => {
      const dayOut = U.sum(items.filter((t) => t.type === 'out'), (t) => t.amount);
      const dayIn = U.sum(items.filter((t) => t.type === 'in'), (t) => t.amount);
      return '<div class="ledger-day"><div class="ledger-day-head"><span>' + U.dateShort(date) + ' ' + U.weekday(date) + (date === U.todayKey() ? ' · 今天' : '') + '</span>' +
        '<span class="num muted small">' + (dayIn ? '收 ' + U.moneyShort(dayIn) + ' ' : '') + (dayOut ? '支 ' + U.moneyShort(dayOut) : '') + '</span></div>' +
        items.map((t) => {
          const c = S.cat(t.catId);
          return '<div class="row-item">' +
            '<span class="ledger-dot" style="background:' + U.safeColor(c.color) + '">' + esc(c.name.slice(0, 1)) + '</span>' +
            '<div class="row-main"><div class="row-title"><span class="truncate">' + esc(t.note || c.name) + '</span></div>' +
            '<div class="row-sub">' + esc(c.name) + (t.account ? ' · ' + esc(t.account) : '') + '</div></div>' +
            '<span class="row-amount ' + (t.type === 'in' ? 'in' : 'out') + '">' + (t.type === 'in' ? '+' : '−') + U.money(t.amount) + '</span>' +
            '<span class="row-actions"><button class="icon-btn" data-act="money:repeat" data-id="' + esc(t.id) + '" title="再记一笔">' + U.svgIcon('plus') + '</button>' +
            '<button class="icon-btn" data-act="money:edit" data-id="' + esc(t.id) + '" title="编辑">' + U.svgIcon('edit') + '</button>' +
            '<button class="icon-btn is-danger" data-act="money:del" data-id="' + esc(t.id) + '" title="删除">' + U.svgIcon('trash') + '</button></span>' +
            '</div>';
        }).join('') + '</div>';
    }).join('');

    const catOptions = S.s.cats.map((c) => '<option value="' + esc(c.id) + '"' + (filter.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">' + U.svgIcon('wallet') + '流水</div><div class="card-sub">' + list.length + ' 笔 · 支出 ' + U.money(sumType(list, 'out')) + ' · 收入 ' + U.money(sumType(list, 'in')) + '</div></div>' +
      '<div class="row"><button class="btn btn-sm" data-act="money:export">' + U.svgIcon('download') + 'CSV</button></div></div>' +
      '<div class="ledger-tools">' +
      '<div class="segmented"><button class="' + (filter.type === 'all' ? 'is-on' : '') + '" data-act="money:filter-type" data-type="all">全部</button>' +
      '<button class="' + (filter.type === 'out' ? 'is-on' : '') + '" data-act="money:filter-type" data-type="out">支出</button>' +
      '<button class="' + (filter.type === 'in' ? 'is-on' : '') + '" data-act="money:filter-type" data-type="in">收入</button></div>' +
      '<select data-set="money:filter-cat" class="input" style="width:auto;height:30px;font-size:12.5px"><option value="all">全部分类</option>' + catOptions + '</select>' +
      '<div class="search-box">' + U.svgIcon('search') + '<input placeholder="搜索备注 / 分类" value="' + esc(filter.q) + '" data-live="money:search" data-fkey="money-search"></div>' +
      '</div>' +
      (groups.length ? '<div class="ledger">' + rowsHTML + '</div>' : '<div class="empty">' + U.svgIcon('wallet') + '<p>' + (monthTx().length ? '没有符合条件的记录' : '这个月还没有记账') + '</p></div>') +
      '</div>';
  }

  function charts() {
    const list = monthTx();
    const days = U.daysInMonth(month + '-01');
    const daily = Array.from({ length: days }, (_, i) => {
      const d = month + '-' + String(i + 1).padStart(2, '0');
      return { d, v: U.sum(list.filter((t) => t.type === 'out' && t.date === d), (t) => t.amount) };
    });
    const byCat = U.sortBy(catsOf('out').map((c) => ({ c, v: U.sum(list.filter((t) => t.catId === c.id), (t) => t.amount) })).filter((x) => x.v > 0), (x) => -x.v);
    const monthsBack = [];
    for (let i = 5; i >= 0; i--) {
      const m = U.monthOf(U.addMonths(month + '-01', -i));
      const txs = S.txBetween(m + '-01', U.monthEnd(m + '-01'));
      monthsBack.push({ m, inc: sumType(txs, 'in'), out: sumType(txs, 'out') });
    }
    const usedCats = catsOf('out').filter((c) => Number(c.budget) > 0);

    return '<div class="stack">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">每日支出</div><div class="card-sub">' + U.monthLabel(month) + ' · 最高 ' + U.money(Math.max(0, ...daily.map((x) => x.v))) + '</div></div></div>' +
      Chart.bars({ items: daily.map((x) => ({ label: String(U.dayOfMonth(x.d)), value: x.v, color: x.d === U.todayKey() ? 'var(--accent)' : '#b9b5e4' })), height: 120, format: (v) => U.money(v) }) +
      '</div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">支出分类</div><div class="card-sub">' + (byCat.length ? '最大一项 ' + byCat[0].c.name + ' ' + U.money(byCat[0].v) : '本月还没有支出') + '</div></div></div>' +
      (byCat.length ? Chart.donut({
        items: byCat.map((x) => ({ label: x.c.name, value: x.v, color: U.safeColor(x.c.color) })),
        format: (v) => U.moneyShort(v),
        centerValue: U.moneyShort(sumType(list, 'out')), centerLabel: '本月支出'
      }) : Chart.empty('还没有支出记录')) +
      '</div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">近 6 个月</div><div class="card-sub">收入与支出对比</div></div></div>' +
      '<div class="legend" style="margin-bottom:6px"><span><i style="background:#16a34a"></i>收入</span><span><i style="background:#e11d48"></i>支出</span></div>' +
      Chart.bars2({ items: monthsBack.map((x) => ({ label: Number(x.m.slice(5)) + '月', a: x.inc, b: x.out })), height: 130, format: (v) => U.moneyShort(v) }) +
      '</div>' +
      (usedCats.length ? '<div class="card"><div class="card-head"><div><div class="card-title">分类预算</div><div class="card-sub">本月执行情况</div></div></div>' +
        '<div class="stack" style="gap:12px">' + usedCats.map((c) => {
          const used = U.sum(list.filter((t) => t.catId === c.id), (t) => t.amount);
          const pct = U.clamp((used / c.budget) * 100, 0, 100);
          return '<div><div class="row between small"><span class="row"><i class="dot" style="background:' + U.safeColor(c.color) + '"></i>' + esc(c.name) + '</span>' +
            '<span class="num muted">' + U.moneyShort(used) + ' / ' + U.moneyShort(c.budget) + '</span></div>' +
            '<div class="progress ' + (used > c.budget ? 'is-bad' : pct > 80 ? 'is-warn' : 'is-good') + '" style="margin-top:5px"><i style="width:' + pct + '%"></i></div></div>';
        }).join('') + '</div></div>' : '') +
      '</div>';
  }

  function render() {
    return '<div class="tt-toolbar">' +
      '<div class="segmented"><button data-act="money:step" data-n="-1">' + U.svgIcon('left') + '</button>' +
      '<button data-act="money:this-month">本月</button>' +
      '<button data-act="money:step" data-n="1">' + U.svgIcon('right') + '</button></div>' +
      '<strong>' + U.monthLabel(month) + '</strong>' +
      '<span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="money:cat-manage">' + U.svgIcon('settings') + '分类与预算</button>' +
      '</div>' +
      monthTiles() +
      '<div class="grid money-split">' +
      '<div class="stack">' + quickForm() + ledger() + '</div>' +
      '<div>' + charts() + '</div>' +
      '</div>';
  }

  /* ---------- 编辑弹窗 ---------- */
  function openEdit(id) {
    const t = id ? S.s.tx.find((x) => x.id === id) : null;
    const dlg = document.getElementById('dlg-tx');
    const form = document.getElementById('form-tx');
    document.getElementById('tx-error').hidden = true;
    document.getElementById('tx-title').textContent = t ? '编辑记录' : '记一笔';
    editing = t ? t.id : null;
    const type = t ? t.type : 'out';
    form.amount.value = t ? String(t.amount) : '';
    form.date.value = t ? t.date : U.todayKey();
    form.note.value = t ? (t.note || '') : '';
    const acc = document.getElementById('tx-accounts');
    acc.innerHTML = S.s.settings.accounts.map((a) => '<option value="' + esc(a) + '">' + esc(a) + '</option>').join('');
    acc.value = t && t.account ? t.account : S.s.settings.accounts[0];
    form.querySelector('[data-act="tx:delete"]').hidden = !t;
    const seg = document.getElementById('tx-type');
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.type === type));
    document.getElementById('tx-cats').innerHTML = catsOf(type).map((c) =>
      '<button type="button" class="chip' + (t && t.catId === c.id ? ' is-on' : '') + '" data-act="tx:pick-cat" data-id="' + esc(c.id) + '"><i class="dot" style="background:' + U.safeColor(c.color) + '"></i>' + esc(c.name) + '</button>').join('');
    document.getElementById('tx-cats').dataset.picked = t ? t.catId : (catsOf(type)[0] || {}).id;
    if (!dlg.open) dlg.showModal();
    setTimeout(() => form.amount.focus(), 60);
  }

  UI.register('tx', {
    new() { openEdit(null); },
    save() { if (saveTx()) document.getElementById('dlg-tx').close(); },
    pick(el) {
      const seg = document.getElementById('tx-type');
      const type = el.dataset.type;
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.type === type));
      document.getElementById('tx-cats').innerHTML = catsOf(type).map((c) =>
        '<button type="button" class="chip" data-act="tx:pick-cat" data-id="' + esc(c.id) + '"><i class="dot" style="background:' + U.safeColor(c.color) + '"></i>' + esc(c.name) + '</button>').join('');
      document.getElementById('tx-cats').dataset.picked = (catsOf(type)[0] || {}).id;
    },
    'pick-cat'(el) {
      document.getElementById('tx-cats').dataset.picked = el.dataset.id;
      document.querySelectorAll('#tx-cats .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.id === el.dataset.id));
    },
    delete() {
      if (!editing) return;
      const id = editing;
      S.s.tx = S.s.tx.filter((x) => x.id !== id);
      S.commit();
      const d = document.getElementById('dlg-tx'); d.returnValue = ''; d.close();
      editing = null;
      UI.toast('已删除');
    }
  });

  function saveTx() {
    const form = document.getElementById('form-tx');
    const amt = U.parseAmount(form.amount.value);
    const onBtn = document.getElementById('tx-type').querySelector('.is-on');
    const type = onBtn ? onBtn.dataset.type : 'out';
    const catId = document.getElementById('tx-cats').dataset.picked;
    if (!isFinite(amt) || amt <= 0) { document.getElementById('tx-error').textContent = '请输入有效金额'; document.getElementById('tx-error').hidden = false; return false; }
    if (!catId) { document.getElementById('tx-error').textContent = '请选择分类'; document.getElementById('tx-error').hidden = false; return false; }
    if (!U.valid(form.date.value)) { document.getElementById('tx-error').textContent = '请选择日期'; document.getElementById('tx-error').hidden = false; return false; }
    document.getElementById('tx-error').hidden = true;
    const payload = {
      date: form.date.value, type, amount: Math.round(amt * 100) / 100,
      catId, note: form.note.value.trim(), account: document.getElementById('tx-accounts').value
    };
    if (editing) {
      const t = S.s.tx.find((x) => x.id === editing);
      if (t) Object.assign(t, payload);
      UI.toast('已更新');
    } else {
      S.s.tx.push(Object.assign({ id: U.uid('tx') }, payload));
      UI.toast('已记录 ' + U.money(amt), { type: 'good' });
    }
    editing = null;
    S.commit();
    return true;
  }

  function addQuick(opts) {
    const d = Object.assign({ date: U.todayKey(), type: quickType, catId: quickCat }, opts || {});
    S.s.tx.push({ id: U.uid('tx'), date: d.date, type: d.type, amount: d.amount, catId: d.catId, note: d.note || '', account: S.s.settings.accounts[0] || '' });
    S.commit();
    UI.toast('已记 ' + U.money(d.amount), { type: 'good' });
  }

  UI.register('money', {
    step(el) { month = U.monthOf(U.addMonths(month + '-01', Number(el.dataset.n) || 1)); App.refresh(); },
    'this-month'() { month = U.monthOf(U.todayKey()); App.refresh(); },
    qtype(el) { quickType = el.dataset.type; quickCat = ''; App.refresh(); },
    qcat(el) { quickCat = el.dataset.id; App.refresh(); },
    'quick-add'() {
      const amtEl = document.getElementById('m-amount');
      const amt = U.parseAmount(amtEl.value);
      if (!isFinite(amt) || amt <= 0) { UI.toast('请输入有效金额', { type: 'bad' }); amtEl.focus(); return; }
      const catId = document.getElementById('m-cat').value;
      const date = document.getElementById('m-date').value || U.todayKey();
      const note = document.getElementById('m-note').value.trim();
      addQuick({ amount: Math.round(amt * 100) / 100, catId, date, note });
      if (U.monthOf(date) !== month) month = U.monthOf(date);
      App.refresh();
    },
    edit(el) { openEdit(el.dataset.id); },
    repeat(el) {
      const t = S.s.tx.find((x) => x.id === el.dataset.id);
      if (!t) return;
      addQuick({ amount: t.amount, catId: t.catId, note: t.note, type: t.type });
    },
    del(el) {
      const id = el.dataset.id;
      const t = S.s.tx.find((x) => x.id === id);
      if (!t) return;
      const snapshot = t;
      S.s.tx = S.s.tx.filter((x) => x.id !== id);
      S.commit();
      UI.toast('已删除 ' + S.cat(t.catId).name + ' ' + U.money(t.amount), { action: () => { S.s.tx.push(snapshot); S.commit(); }, actionLabel: '撤销' });
    },
    'filter-type'(el) { filter.type = el.dataset.type; App.refresh(); },
    'filter-cat'(el) { filter.cat = el.value; App.refresh(); },
    search(el) { filter.q = el.value.trim(); App.refresh({ keepFocus: true }); },
    export() {
      const list = S.txBetween(month + '-01', U.monthEnd(month + '-01')).slice().sort((a, b) => a.date.localeCompare(b.date));
      const rows = [['日期', '类型', '分类', '金额', '账户', '备注']].concat(list.map((t) => [t.date, t.type === 'in' ? '收入' : '支出', S.cat(t.catId).name, String(t.amount), t.account || '', t.note || '']));
      const csv = '\ufeff' + rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
      U.download('时间簿-账目-' + month + '.csv', csv, 'text/csv;charset=utf-8');
      UI.toast('已导出 CSV');
    },
    'cat-manage'() { App.go('settings', { tab: 'cats' }); }
  });

  window.MoneyView = { openEdit };

  window.Views.money = {
    title: '记账',
    sub() { return '每天记一笔，月底不慌张'; },
    top() { return '<button class="btn btn-primary btn-sm" data-act="tx:new">' + U.svgIcon('plus') + '<span>记一笔</span></button>'; },
    render
  };
})();

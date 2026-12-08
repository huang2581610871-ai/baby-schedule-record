/* ============================================================
   时间簿 · 应用外壳：路由 / 导航 / 快捷面板 / 示例数据
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, UI = window.UI;

  const NAV = [
    { id: 'today', name: '今日', icon: 'today' },
    { id: 'time', name: '时间表', icon: 'clock' },
    { id: 'money', name: '记账', icon: 'wallet' },
    { id: 'tasks', name: '待办', icon: 'task' },
    { id: 'daily', name: '日常', icon: 'sun' },
    { id: 'cycle', name: '周期', icon: 'heart' },
    { id: 'stats', name: '统计', icon: 'chart' },
    { id: 'settings', name: '设置', icon: 'settings' }
  ];

  const App = {
    route: 'today',
    params: {},
    views: window.Views,
    _rendering: false,
    go(route, params) {
      if (!App.views[route]) route = 'today';
      App.route = route;
      App.params = params || {};
      App.render({ scrollTop: true });
      if (location.hash !== '#' + route) {
        try { history.pushState(null, '', '#' + route); } catch (e) { /* file:// 下可能失败 */ }
      }
    },
    isView(id) { return App.route === id; },
    render(opts) {
      const o = opts || {};
      const view = App.views[App.route] || App.views.today;
      const root = document.getElementById('view-root');
      if (!root) return;
      App._rendering = true;
      try {
        root.innerHTML = view.render();
      } catch (err) {
        console.error(err);
        root.innerHTML = '<div class="card"><div class="card-title">页面渲染出错</div><p class="muted small">' + U.esc(err.message) + '</p>' +
          '<button class="btn btn-sm" data-act="app:go" data-route="today">回到今日</button></div>';
      }
      App._rendering = false;
      document.getElementById('page-title').textContent = view.title || '';
      document.getElementById('page-sub').textContent = view.sub ? view.sub() : '';
      document.getElementById('top-actions').innerHTML = view.top ? view.top() : '';
      document.title = '时间簿 · ' + (view.title || '');
      App.renderNav();
      App.renderMeta();
      updateTimer();
      if (o.scrollTop) window.scrollTo({ top: 0, behavior: 'auto' });
    },
    refresh(opts) {
      const o = opts || {};
      const ae = document.activeElement;
      let fk = null, ss = null, se = null;
      if (ae && ae.dataset && ae.dataset.fkey) {
        fk = ae.dataset.fkey;
        try { ss = ae.selectionStart; se = ae.selectionEnd; } catch (e) { ss = null; }
      }
      const y = window.scrollY;
      App.render();
      if (!o.scrollTop) window.scrollTo({ top: y, behavior: 'auto' });
      if (fk) {
        const el = document.querySelector('[data-fkey="' + fk + '"]');
        if (el) {
          el.focus({ preventScroll: true });
          if (ss != null) { try { el.setSelectionRange(ss, se); } catch (e) { /* ignore */ } }
        }
      }
    },
    renderNav() {
      const today = U.todayKey();
      const openTasks = S.s.tasks.filter((t) => !t.archived && window.Tasks.dueOn(t, today) && !window.Tasks.isDone(t, today)).length;
      const html = NAV.map((n) => {
        let badge = '';
        if (n.id === 'tasks' && openTasks) badge = '<span class="nav-badge is-hot">' + openTasks + '</span>';
        return '<button class="nav-item' + (App.route === n.id ? ' is-on' : '') + '" data-act="app:go" data-route="' + n.id + '" role="tab" aria-selected="' + (App.route === n.id) + '">' +
          U.svgIcon(n.icon) + '<span>' + n.name + '</span>' + badge + '</button>';
      }).join('');
      document.getElementById('nav').innerHTML = html;
    },
    renderMeta() {
      const el = document.getElementById('topbar-meta');
      if (!el) return;
      const parts = [];
      parts.push('<span class="date-pill">' + U.svgIcon('calendar') + U.dateLabel(U.todayKey()) + '</span>');
      if (S.s.timer) {
        const tag = S.s.tags.find((t) => t.id === S.s.timer.tagId) || { name: '计时中' };
        parts.push('<span class="timer-pill"><span class="dot-live"></span>' + U.esc(tag.name) +
          ' <b class="num" data-timer-elapsed data-start="' + S.s.timer.start + '">0:00</b>' +
          '<button data-act="app:timer-stop">保存</button><button data-act="app:timer-cancel" style="background:transparent;color:inherit;padding:0 4px">×</button></span>');
      }
      if (S.s.meta && S.s.meta.demo) {
        parts.push('<span class="pill warn">' + U.svgIcon('sparkle') + '示例数据</span>' +
          '<button class="link-btn small" data-act="app:clear-demo">清空示例开始记录</button>');
      }
      el.innerHTML = parts.join('');
    },
    timerStop() { UI.fire('today:timer-stop'); },
    timerCancel() { UI.fire('today:timer-cancel'); },

    /* ---------- 示例数据 ---------- */
    seedEmpty() {
      S.s.timer = null;
      const keep = {
        settings: S.s.settings, tags: S.s.tags, cats: S.s.cats
      };
      S.s = { v: 1, settings: keep.settings, tags: keep.tags, cats: keep.cats, blocks: [], tx: [], tasks: [], daily: {}, cycle: { periods: [], logs: {}, note: '' }, meta: { demo: false, createdAt: Date.now() } };
      S.save();
    },
    seedDemo() {
      let seed = 20261208;
      const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
      S.s = App.freshState();
      S.s.timer = null;
      const tags = S.s.tags;
      const tag = (name) => (tags.find((t) => t.name === name) || tags[0]).id;
      const today = U.todayKey();
      const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

      // 时间块
      for (let i = 59; i >= 0; i--) {
        const d = U.addDays(today, -i);
        const dow = U.dow(d);
        const weekend = dow === 0 || dow === 6;
        const plan = weekend ? [
          ['00:00', '08:20', '睡觉', '睡觉'], ['08:30', '09:20', '吃饭', '吃饭'], ['09:30', '11:00', '阅读', '阅读'],
          ['11:00', '12:00', '家务', '家务'], ['12:00', '13:00', '吃饭', '吃饭'], ['14:00', '17:00', '娱乐', '娱乐'],
          ['17:30', '18:30', '运动', '运动'], ['18:30', '19:30', '吃饭', '吃饭'], ['20:00', '23:00', '娱乐', '娱乐'], ['23:10', '24:00', '睡觉', '睡觉']
        ] : [
          ['00:00', '07:10', '睡觉', '睡觉'], ['07:20', '08:00', '通勤', '通勤'], ['08:00', '09:00', '吃饭', '吃饭'],
          ['09:00', '12:10', '工作', '工作'], ['12:10', '13:00', '吃饭', '吃饭'], ['13:00', '13:30', '休息', '休息'],
          ['13:30', '18:10', '工作', '工作'], ['18:10', '18:50', '通勤', '通勤'], ['19:00', '20:00', pick([['运动', '运动'], ['阅读', '阅读'], ['家务', '家务']])[0], ''],
          ['20:00', '21:00', '吃饭', '吃饭'], ['21:00', '23:00', '娱乐', '娱乐'], ['23:00', '24:00', '睡觉', '睡觉']
        ];
        plan.forEach((p, k) => {
          const start = p[0], end = p[1];
          if (end === '24:00') return;
          if (i === 0 && U.minutes(start) >= nowMin) return;
          const e = i === 0 ? Math.min(U.minutes(end), nowMin) : U.minutes(end);
          if (e - U.minutes(start) < 5) return;
          S.s.blocks.push({
            id: U.uid('blk'), date: d, start, end: U.hhmm(e),
            activity: p[2], tagId: tag(p[3] || p[2]), note: ''
          });
        });
      }

      // 账目
      const outCats = S.s.cats.filter((c) => c.type === 'out');
      const notes = {
        '餐饮': ['午饭', '晚饭', '早餐', '咖啡', '水果', '外卖'],
        '交通': ['地铁', '打车', '公交'],
        '购物': ['日用品', '衣服', '护肤品', '书'],
        '娱乐': ['电影', '游戏', '奶茶'],
        '医疗健康': ['药', '体检'],
        '人情': ['礼物', '红包']
      };
      for (let i = 59; i >= 0; i--) {
        const d = U.addDays(today, -i);
        const n = rnd() < 0.15 ? 0 : rnd() < 0.6 ? 1 : rnd() < 0.9 ? 2 : 3;
        for (let k = 0; k < n; k++) {
          const r = rnd();
          const cat = r < 0.55 ? '餐饮' : r < 0.72 ? '交通' : r < 0.88 ? '购物' : '娱乐';
          const c = S.s.cats.find((x) => x.name === cat) || outCats[0];
          const amount = cat === '餐饮' ? 12 + Math.round(rnd() * 60) : cat === '交通' ? 3 + Math.round(rnd() * 30) : cat === '购物' ? 29 + Math.round(rnd() * 260) : 20 + Math.round(rnd() * 120);
          S.s.tx.push({
            id: U.uid('tx'), date: d, type: 'out', amount, catId: c.id,
            note: pick(notes[cat] || ['支出']), account: pick(['微信', '支付宝', '银行卡'])
          });
        }
      }
      const salaryCat = S.s.cats.find((c) => c.name === '工资') || S.s.cats[0];
      [today, U.addMonths(today, -1)].forEach((d) => {
        const first = U.monthOf(d) + '-01';
        if (first > today) return;
        S.s.tx.push({ id: U.uid('tx'), date: first, type: 'in', amount: 12800, catId: salaryCat.id, note: '月薪', account: '银行卡' });
      });
      S.s.tx.push({ id: U.uid('tx'), date: U.addDays(today, -3), type: 'in', amount: 600, catId: (S.s.cats.find((c) => c.name === '理财') || salaryCat).id, note: '基金分红', account: '银行卡' });

      // 待办与习惯
      const mk = (title, date, prio, repeat, note) => ({ id: U.uid('tsk'), title, date, createdAt: U.addDays(date, -10), priority: prio, repeat: repeat || '', note: note || '', done: false, doneDates: [] });
      S.s.tasks.push(mk('交本月水电费', today, 2));
      S.s.tasks.push(mk('把照片整理成相册', today, 0, '', '挑 30 张冲印'));
      S.s.tasks.push(mk('预约牙科检查', U.addDays(today, 2), 1));
      S.s.tasks.push(mk('给妈妈打电话', U.addDays(today, 1), 1));
      S.s.tasks.push(mk('整理衣柜', U.addDays(today, 5), 0));
      [['整理季度周报', 1, 1], ['买猫粮', 3, 0], ['取快递', 2, 0]].forEach(([title, back, prio]) => {
        const t = mk(title, U.addDays(today, -back), prio);
        t.done = true; t.doneAt = U.addDays(today, -back);
        S.s.tasks.push(t);
      });
      const habitDefs = [
        ['每日阅读 20 页', 'daily', 34],
        ['喝水 2L', 'daily', 51],
        ['运动 30 分钟', 'weekdays', 22],
        ['睡前拉伸', 'daily', 14]
      ];
      habitDefs.forEach(([title, repeat, streak]) => {
        const start = U.addDays(today, -streak - 6);
        const t = mk(title, start, 0, repeat);
        t.createdAt = start;
        for (let i = 0; i < streak; i++) {
          const d = U.addDays(today, -i);
          if (window.Tasks.dueOn(t, d) && !(i === 4 && rnd() < 0.5) && !(i === 9 && rnd() < 0.5)) t.doneDates.push(d);
        }
        S.s.tasks.push(t);
      });

      // 日常
      const moods = ['great', 'good', 'ok', 'tired', 'good', 'good', 'ok'];
      for (let i = 29; i >= 0; i--) {
        const d = U.addDays(today, -i);
        const w = 54.2 + Math.sin(i / 3.4) * 0.5 + (rnd() - 0.5) * 0.5;
        const night = 400 + Math.round(rnd() * 90);
        S.s.daily[d] = {
          weight: Math.round(w * 10) / 10,
          sleep: { night: Math.floor(night / 60) + ':' + String(night % 60).padStart(2, '0'), nap: rnd() < 0.3 ? '0:30' : '', deep: '1:' + String(10 + Math.round(rnd() * 30)).padStart(2, '0') },
          meals: { breakfast: pick(['燕麦、鸡蛋', '豆浆、包子', '三明治']), lunch: pick(['米饭、青菜、鸡胸肉', '面条', '沙拉']), dinner: pick(['粥、小菜', '米饭、鱼', '饺子']) },
          water: 4 + Math.round(rnd() * 5),
          milk: rnd() < 0.28 ? { had: true, brands: { [pick(['喜茶', '霸王茶姬', '蜜雪冰城'])]: 1 } } : { had: false, brands: {} },
          mood: pick(moods),
          notes: i === 1 ? '下午头疼，喝了两杯水好一些。' : ''
        };
      }

      // 周期
      const starts = [100, 71, 43, 14].map((back) => U.addDays(today, -back));
      starts.forEach((st, i) => {
        S.s.cycle.periods.push({ id: U.uid('pd'), start: st, end: U.addDays(st, i === starts.length - 1 ? 4 : 4), note: '' });
      });
      starts.forEach((st) => {
        for (let k = 0; k < 5; k++) {
          const d = U.addDays(st, k);
          S.s.cycle.logs[d] = {
            flow: k === 0 ? 'medium' : k < 3 ? 'light' : 'spotting',
            symptoms: k === 0 ? ['痛经', '腰酸'] : k === 1 ? ['疲劳'] : [],
            note: ''
          };
        }
      });
      S.s.cycle.periods[S.s.cycle.periods.length - 1].end = U.addDays(starts[starts.length - 1], 4);

      S.s.settings.monthBudget = 4000;
      ['餐饮', '交通', '购物', '娱乐'].forEach((name) => {
        const c = S.s.cats.find((x) => x.name === name);
        if (c) c.budget = { '餐饮': 1800, '交通': 400, '购物': 1000, '娱乐': 600 }[name];
      });
      S.s.meta.demo = true;
      S.save();
    },
    freshState() {
      // 通过清空现有数据保留默认标签/分类生成新状态
      const clone = JSON.parse(JSON.stringify(S.s));
      clone.blocks = []; clone.tx = []; clone.tasks = []; clone.daily = {};
      clone.cycle = { periods: [], logs: {}, note: '' };
      clone.meta = { demo: true, createdAt: Date.now() };
      return clone;
    }
  };

  /* ---------- 计时器显示 ---------- */
  function fmtElapsed(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') : m + ':' + String(s).padStart(2, '0');
  }
  function updateTimer() {
    document.querySelectorAll('[data-timer-elapsed]').forEach((el) => {
      const start = Number(el.dataset.start);
      if (!start) return;
      el.textContent = fmtElapsed(Date.now() - start);
    });
  }

  /* ---------- 快速记录面板 ---------- */
  const Palette = {
    idx: 0,
    items: [],
    commands() {
      const cs = [];
      cs.push({ label: '记录一段活动', hint: '时间表', icon: 'clock', run: () => window.TimeView.openEditor({ date: U.todayKey() }) });
      cs.push({ label: '记一笔账', hint: '记账', icon: 'wallet', run: () => window.MoneyView.openEdit(null) });
      cs.push({ label: '新增事务 / 待办', hint: '待办', icon: 'task', run: () => window.TaskView.openEdit(null) });
      cs.push({ label: '记录经期', hint: '周期', icon: 'heart', run: () => window.CycleView.openPeriod(null) });
      cs.push({ label: '记体重', hint: '日常', icon: 'chart', run: () => { App.go('daily'); setTimeout(() => { const el = document.getElementById('d-weight'); if (el) el.focus(); }, 80); } });
      S.s.tags.slice(0, 6).forEach((t) => cs.push({
        label: '开始计时：' + t.name, hint: '计时器', icon: 'play', keywords: 'timer ' + t.name,
        run: () => { S.s.timer = { tagId: t.id, start: Date.now() }; S.save(); App.refresh(); UI.toast('计时开始', { type: 'good' }); }
      }));
      NAV.forEach((n, i) => cs.push({ label: '打开' + n.name, hint: 'g ' + (i + 1), icon: n.icon, keywords: 'go ' + n.id, run: () => App.go(n.id) }));
      cs.push({ label: '导出 JSON 备份', hint: '设置', icon: 'download', run: () => { App.go('settings', { tab: 'data' }); UI.fire('settings:export'); } });
      cs.push({ label: '打印 / 导出 PDF 报告', hint: '统计', icon: 'print', run: () => { App.go('stats'); setTimeout(() => UI.fire('stats:print'), 120); } });
      return cs;
    },
    open() {
      const dlg = document.getElementById('dlg-palette');
      const input = document.getElementById('palette-input');
      input.value = '';
      Palette.render('');
      dlg.showModal();
      setTimeout(() => input.focus(), 50);
    },
    render(q) {
      const ql = (q || '').trim().toLowerCase();
      Palette.items = Palette.commands().filter((c) => !ql || (c.label + ' ' + (c.keywords || '') + ' ' + (c.hint || '')).toLowerCase().indexOf(ql) >= 0);
      Palette.idx = 0;
      const list = document.getElementById('palette-list');
      list.innerHTML = Palette.items.length ? Palette.items.map((c, i) =>
        '<button class="palette-item' + (i === 0 ? ' is-on' : '') + '" data-act="app:palette-run" data-i="' + i + '">' +
        U.svgIcon(c.icon || 'sparkle') + '<span>' + U.esc(c.label) + '</span><small>' + U.esc(c.hint || '') + '</small></button>').join('')
        : '<div class="empty" style="margin:8px">' + U.svgIcon('search') + '<p>没有匹配的命令</p></div>';
    },
    move(delta) {
      if (!Palette.items.length) return;
      Palette.idx = (Palette.idx + delta + Palette.items.length) % Palette.items.length;
      const nodes = document.querySelectorAll('#palette-list .palette-item');
      nodes.forEach((n, i) => n.classList.toggle('is-on', i === Palette.idx));
      const cur = nodes[Palette.idx];
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
    },
    run(i) {
      const c = Palette.items[i == null ? Palette.idx : i];
      if (!c) return;
      document.getElementById('dlg-palette').close();
      setTimeout(c.run, 30);
    }
  };

  /* ---------- 事件注册 ---------- */
  UI.register('app', {
    go(el) { App.go(el.dataset.route, el.dataset.tab ? { tab: el.dataset.tab } : {}); },
    palette() { Palette.open(); },
    'palette-run'(el) { Palette.run(Number(el.dataset.i)); },
    'timer-stop'() { App.timerStop(); },
    'timer-cancel'() { App.timerCancel(); },
    'clear-demo'() {
      UI.confirm({ title: '清空示例数据', text: '将删除全部演示记录，保留你的标签与设置。确定开始自己的记录吗？', ok: '清空示例' }).then((ok) => {
        if (!ok) return;
        App.seedEmpty();
        S.save();
        App.go('today');
        UI.toast('已清空，开始记录吧', { type: 'good' });
      });
    }
  });

  document.getElementById('palette-input').addEventListener('input', (e) => { Palette.render(e.target.value); });
  document.getElementById('palette-input').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); Palette.move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); Palette.move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); Palette.run(); }
  });

  /* ---------- 全局快捷键 ---------- */
  let gPending = false;
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); Palette.open(); return; }
    if (typing || document.querySelector('dialog[open]')) { gPending = false; return; }
    if (e.key === 'g' && !e.altKey) { gPending = true; setTimeout(() => { gPending = false; }, 1200); return; }
    if (gPending && /^[1-8]$/.test(e.key)) { e.preventDefault(); App.go(NAV[Number(e.key) - 1].id); gPending = false; }
  });

  // 回车触发按钮动作
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const el = e.target.closest('[data-enter]');
    if (!el) return;
    if (el.tagName === 'TEXTAREA') return;
    e.preventDefault();
    UI.fire(el.dataset.enter, el, e);
  });

  /* ---------- 启动 ---------- */
  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    const raw = (function () { try { return localStorage.getItem('timebook:v1'); } catch (e) { return null; } })();
    Store.load();
    if (!raw) App.seedDemo();
    window.Theme.apply();
    const hash = (location.hash || '').replace('#', '');
    App.route = App.views[hash] ? hash : 'today';
    App.render();
    setInterval(updateTimer, 1000);
    if (location.search.indexOf('selftest=1') >= 0) runSelfTest();
  }

  function runSelfTest() {
    const results = [];
    const routes = Object.keys(App.views);
    routes.forEach((r) => {
      try {
        App.route = r; App.params = {};
        App.render();
        const root = document.getElementById('view-root');
        results.push({ route: r, ok: root.children.length > 0, html: root.innerHTML.length });
      } catch (e) {
        results.push({ route: r, ok: false, error: e.message });
      }
    });
    const checks = [];
    const chk = (name, pass, extra) => checks.push({ name, pass: !!pass, extra });
    chk('parseAmount 12.5+8', U.parseAmount('12.5+8') === 20.5);
    chk('parseAmount 100/4', U.parseAmount('100/4') === 25);
    chk('parseAmount bad', isNaN(U.parseAmount('abc')));
    chk('date addDays', U.addDays('2026-01-31', 1) === '2026-02-01');
    chk('minutes', U.minutes('09:30') === 570);
    chk('cycle avg', typeof window.Cycle.avgLength() === 'number');
    chk('blocks count', S.s.blocks.length > 100, S.s.blocks.length);
    chk('tx count', S.s.tx.length > 30, S.s.tx.length);
    chk('tasks', S.s.tasks.length >= 5, S.s.tasks.length);
    chk('periods', S.s.cycle.periods.length === 4, S.s.cycle.periods.length);
    chk('prediction', !!window.Cycle.next(), window.Cycle.next() && window.Cycle.next().start);
    // 交互冒烟：打开各个弹窗
    ['dlg-block', 'dlg-tx', 'dlg-task', 'dlg-period'].forEach((id) => {
      try { UI.open(id); chk('dialog ' + id, document.getElementById(id).open); UI.close(id); }
      catch (e) { chk('dialog ' + id, false, e.message); }
    });
    App.route = 'today'; App.render();
    const out = { routes: results, checks };
    const pre = document.createElement('pre');
    pre.id = 'selftest';
    pre.textContent = JSON.stringify(out, null, 1);
    pre.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff;color:#000;font-size:10px;max-height:100vh;overflow:auto;margin:0;padding:4px';
    document.body.appendChild(pre);
    document.title = 'SELFTEST ' + JSON.stringify({ routes: results, checks });
  }

  window.addEventListener('popstate', () => {
    const route = (location.hash || '').replace('#', '');
    if (App.views[route] && route !== App.route) {
      App.route = route; App.params = {}; App.render({ scrollTop: true });
    }
  });

  window.App = App;
  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') boot();
})();

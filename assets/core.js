/* ============================================================
   时间簿 · 核心：工具函数 / 数据存储 / UI 事件
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 通用工具 ---------- */
  const WEEKS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const pad = (n) => String(n).padStart(2, '0');

  const Util = {
    uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
    esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },
    todayKey() { return Util.keyOf(new Date()); },
    keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    parse(key) { const p = String(key).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); },
    valid(key) { return /^\d{4}-\d{2}-\d{2}$/.test(key || '') && !isNaN(Util.parse(key).getTime()); },
    addDays(key, n) { const d = Util.parse(key); d.setDate(d.getDate() + n); return Util.keyOf(d); },
    addMonths(key, n) { const d = Util.parse(key); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return Util.keyOf(d); },
    diffDays(a, b) { return Math.round((Util.parse(b) - Util.parse(a)) / 86400000); },
    dow(key) { return Util.parse(key).getDay(); },
    startOfWeek(key, weekStart) {
      const ws = weekStart == null ? 1 : weekStart;
      const d = Util.parse(key); const delta = (d.getDay() - ws + 7) % 7;
      return Util.addDays(key, -delta);
    },
    endOfWeek(key, weekStart) { return Util.addDays(Util.startOfWeek(key, weekStart), 6); },
    weekDays(key, weekStart) { const s = Util.startOfWeek(key, weekStart); return Array.from({ length: 7 }, (_, i) => Util.addDays(s, i)); },
    monthOf(key) { return String(key).slice(0, 7); },
    monthStart(key) { return Util.monthOf(key) + '-01'; },
    monthEnd(key) { const d = Util.parse(key); return Util.keyOf(new Date(d.getFullYear(), d.getMonth() + 1, 0)); },
    dayOfMonth(key) { return Number(String(key).slice(8, 10)); },
    daysInMonth(key) { return Util.parse(Util.monthEnd(key)).getDate(); },
    monthMatrix(key, weekStart) {
      const first = Util.monthStart(key);
      const start = Util.startOfWeek(first, weekStart);
      return Array.from({ length: 42 }, (_, i) => Util.addDays(start, i));
    },
    rangeKeys(a, b) { const out = []; let k = a; let guard = 0; while (k <= b && guard++ < 4000) { out.push(k); k = Util.addDays(k, 1); } return out; },
    minutes(hhmm) { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; },
    hhmm(min) { const m = Math.max(0, Math.round(min)); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); },
    dur(min) {
      const m = Math.round(Math.abs(min));
      if (m < 60) return m + '分钟';
      const h = Math.floor(m / 60); const r = m % 60;
      return h + '小时' + (r ? r + '分' : '');
    },
    durShort(min) { const m = Math.round(min); return (m / 60).toFixed(m % 60 === 0 ? 0 : 1) + 'h'; },
    hours(min) { return Math.round((min / 60) * 10) / 10; },
    dateLabel(key) { const d = Util.parse(key); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WEEKS[d.getDay()]; },
    dateShort(key) { const d = Util.parse(key); return (d.getMonth() + 1) + '/' + d.getDate(); },
    monthLabel(ym) { const p = String(ym).split('-'); return p[0] + '年' + Number(p[1]) + '月'; },
    weekLabel(startKey) { return Util.dateShort(startKey) + ' – ' + Util.dateShort(Util.addDays(startKey, 6)); },
    weekday(key) { return WEEKS[Util.dow(key)]; },
    money(n) {
      const v = Number(n) || 0;
      return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    moneyShort(n) {
      const v = Number(n) || 0;
      if (Math.abs(v) >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, '') + '万';
      return v.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    },
    num(v, digits) { const n = Number(v); if (!isFinite(n)) return '—'; return n.toFixed(digits == null ? 1 : digits).replace(/\.0+$/, ''); },
    pct(a, b) { return b ? Math.round((a / b) * 100) : 0; },
    clamp(v, a, b) { return Math.min(b, Math.max(a, v)); },
    sum(arr, fn) { return arr.reduce((s, x) => s + (Number(fn ? fn(x) : x) || 0), 0); },
    avg(arr) { return arr.length ? Util.sum(arr) / arr.length : 0; },
    sortBy(arr, fn) { return arr.slice().sort((a, b) => { const x = fn(a), y = fn(b); return x < y ? -1 : x > y ? 1 : 0; }); },
    groupBy(arr, fn) { const m = new Map(); arr.forEach((x) => { const k = fn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; },
    cola(color, alpha) { return 'color-mix(in srgb, ' + color + ' ' + Math.round(alpha * 100) + '%, transparent)'; },
    safeColor(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#5b57d1'; },
    sleepMinutes(v) { if (v == null || v === '') return 0; const s = String(v).trim(); const m = /^(\d+):([0-5]?\d)$/.exec(s); if (m) return Number(m[1]) * 60 + Number(m[2]); const n = Number(s); return isFinite(n) ? Math.round(n * 60) : 0; },
    parseAmount(input) {
      let s = String(input == null ? '' : input)
        .replace(/[，,\s]/g, '').replace(/[＋]/g, '+').replace(/[－—–−]/g, '-')
        .replace(/[×xX*]/g, '*').replace(/[÷/]/g, '/').replace(/[（]/g, '(').replace(/[）]/g, ')')
        .replace(/[。]/g, '.').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248));
      if (!s) return NaN;
      if (!/^[\d.+\-*/()]+$/.test(s)) return NaN;
      let i = 0;
      const peek = () => s[i];
      function number() {
        let st = i;
        while (i < s.length && /[\d.]/.test(s[i])) i++;
        if (st === i) throw new Error('bad');
        return parseFloat(s.slice(st, i));
      }
      function factor() {
        if (peek() === '-') { i++; return -factor(); }
        if (peek() === '+') { i++; return factor(); }
        if (peek() === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('bad'); i++; return v; }
        return number();
      }
      function term() { let v = factor(); while (peek() === '*' || peek() === '/') { const op = s[i++]; const r = factor(); v = op === '*' ? v * r : v / r; } return v; }
      function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const op = s[i++]; const r = term(); v = op === '+' ? v + r : v - r; } return v; }
      try { const v = expr(); if (i !== s.length) return NaN; return isFinite(v) ? Math.round(v * 100) / 100 : NaN; }
      catch (e) { return NaN; }
    },
    debounce(fn, ms) { let t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; },
    download(name, text, type) {
      const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
      a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
    },
    svgIcon(name, cls) { return '<svg class="ic ' + (cls || '') + '"><use href="#i-' + name + '"/></svg>'; }
  };

  /* ---------- 默认数据 ---------- */
  const PALETTE = ['#5b57d1', '#2f80ed', '#0d9488', '#16a34a', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b', '#ef4444', '#0ea5e9'];

  function defaultTags() {
    return [
      { id: 'tg_work', name: '工作', color: '#5b57d1' },
      { id: 'tg_study', name: '学习', color: '#2f80ed' },
      { id: 'tg_exercise', name: '运动', color: '#16a34a' },
      { id: 'tg_read', name: '阅读', color: '#0d9488' },
      { id: 'tg_meal', name: '吃饭', color: '#f59e0b' },
      { id: 'tg_commute', name: '通勤', color: '#64748b' },
      { id: 'tg_chore', name: '家务', color: '#8b5cf6' },
      { id: 'tg_fun', name: '娱乐', color: '#ec4899' },
      { id: 'tg_sleep', name: '睡觉', color: '#6366f1' },
      { id: 'tg_rest', name: '休息', color: '#94a3b8' }
    ];
  }
  function defaultCats() {
    return [
      { id: 'ct_food', name: '餐饮', type: 'out', color: '#f97316', budget: 0 },
      { id: 'ct_traffic', name: '交通', type: 'out', color: '#3b82f6', budget: 0 },
      { id: 'ct_shop', name: '购物', type: 'out', color: '#ec4899', budget: 0 },
      { id: 'ct_live', name: '居住', type: 'out', color: '#8b5cf6', budget: 0 },
      { id: 'ct_fun', name: '娱乐', type: 'out', color: '#14b8a6', budget: 0 },
      { id: 'ct_health', name: '医疗健康', type: 'out', color: '#ef4444', budget: 0 },
      { id: 'ct_social', name: '人情', type: 'out', color: '#f59e0b', budget: 0 },
      { id: 'ct_other', name: '其他', type: 'out', color: '#94a3b8', budget: 0 },
      { id: 'ct_salary', name: '工资', type: 'in', color: '#16a34a', budget: 0 },
      { id: 'ct_bonus', name: '奖金', type: 'in', color: '#22c55e', budget: 0 },
      { id: 'ct_invest', name: '理财', type: 'in', color: '#0ea5e9', budget: 0 },
      { id: 'ct_in_other', name: '其他收入', type: 'in', color: '#94a3b8', budget: 0 }
    ];
  }
  function defaultState() {
    return {
      v: 1,
      settings: {
        theme: 'light',
        accent: '#5b57d1',
        currency: '元',
        weekStart: 1,
        hourHeight: 46,
        monthBudget: 0,
        accounts: ['微信', '支付宝', '银行卡', '现金'],
        bg: { data: null, opacity: 0.32, scopes: { page: true, cal: true, editor: true, daily: true } },
        waterGoal: 8,
        sleepGoal: 8,
        cycleConfig: { periodLen: 5, luteal: 14, cycleOverride: 0 }
      },
      tags: defaultTags(),
      cats: defaultCats(),
      blocks: [],
      tx: [],
      tasks: [],
      daily: {},
      cycle: { periods: [], logs: {}, note: '' },
      meta: { demo: false, createdAt: Date.now(), updatedAt: Date.now() }
    };
  }

  /* ---------- 存储 ---------- */
  const KEY = 'timebook:v1';
  const Store = {
    s: null,
    _timer: null,
    load() {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
      let data = null;
      if (raw) { try { data = JSON.parse(raw); } catch (e) { data = null; } }
      this.s = this.migrate(data);
      return this.s;
    },
    migrate(data) {
      const base = defaultState();
      if (!data || typeof data !== 'object' || data.v !== 1) return base;
      const s = Object.assign({}, base, data);
      s.settings = Object.assign({}, base.settings, data.settings || {});
      s.settings.bg = Object.assign({}, base.settings.bg, (data.settings || {}).bg || {});
      s.settings.bg.scopes = Object.assign({}, base.settings.bg.scopes, ((data.settings || {}).bg || {}).scopes || {});
      s.settings.cycleConfig = Object.assign({}, base.settings.cycleConfig, (data.settings || {}).cycleConfig || {});
      s.cycle = Object.assign({}, base.cycle, data.cycle || {});
      s.cycle.periods = Array.isArray(s.cycle.periods) ? s.cycle.periods : [];
      s.cycle.logs = s.cycle.logs && typeof s.cycle.logs === 'object' ? s.cycle.logs : {};
      s.daily = s.daily && typeof s.daily === 'object' ? s.daily : {};
      s.blocks = Array.isArray(data.blocks) ? data.blocks : [];
      s.tx = Array.isArray(data.tx) ? data.tx : [];
      s.tasks = Array.isArray(data.tasks) ? data.tasks : [];
      s.tags = Array.isArray(data.tags) && data.tags.length ? data.tags : base.tags;
      s.cats = Array.isArray(data.cats) && data.cats.length ? data.cats : base.cats;
      s.meta = Object.assign({}, base.meta, data.meta || {});
      return s;
    },
    clear() {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    },
    save() {
      try {
        this.s.meta.updatedAt = Date.now();
        localStorage.setItem(KEY, JSON.stringify(this.s));
        const el = document.getElementById('save-state');
        if (el) { el.textContent = '已保存 ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }); el.classList.remove('is-warn'); }
        return true;
      } catch (e) {
        const el = document.getElementById('save-state');
        if (el) { el.textContent = '保存失败：浏览器存储空间不足'; el.classList.add('is-warn'); }
        console.error(e);
        return false;
      }
    },
    commit(render) {
      this.save();
      if (render !== false && window.App) window.App.refresh();
    },
    /* 时间块 */
    blocksOn(date) { return this.s.blocks.filter((b) => b.date === date).sort((a, b) => a.start.localeCompare(b.start)); },
    blocksBetween(a, b) { return this.s.blocks.filter((x) => x.date >= a && x.date <= b); },
    block(b) { return this.s.blocks.find((x) => x.id === b); },
    /* 账目 */
    txBetween(a, b) { return this.s.tx.filter((t) => t.date >= a && t.date <= b); },
    cat(id) { return this.s.cats.find((c) => c.id === id) || { id: 'unknown', name: '未分类', color: '#94a3b8', type: 'out' }; },
    catByName(name, type) { return this.s.cats.find((c) => c.name === name && c.type === type); },
    /* 日常 */
    day(date) {
      const d = this.s.daily[date] || {};
      return {
        weight: d.weight == null ? null : Number(d.weight),
        sleep: Object.assign({ night: '', nap: '', deep: '' }, d.sleep || {}),
        meals: Object.assign({ breakfast: '', lunch: '', dinner: '' }, d.meals || {}),
        water: Number(d.water) || 0,
        milk: d.milk && typeof d.milk === 'object' ? { had: !!d.milk.had, brands: d.milk.brands || {}, note: d.milk.note || '' } : { had: false, brands: {}, note: '' },
        mood: d.mood || '',
        notes: d.notes || '',
        weightNote: d.weightNote || ''
      };
    },
    hasDay(date) {
      const d = this.s.daily[date];
      if (!d) return false;
      const milk = d.milk && d.milk.had;
      const sleep = d.sleep && (d.sleep.night || d.sleep.nap || d.sleep.deep);
      const meals = d.meals && (d.meals.breakfast || d.meals.lunch || d.meals.dinner);
      return !!(d.weight != null || d.water || d.mood || d.notes || milk || sleep || meals);
    },
    saveDay(date, patch) {
      const cur = this.s.daily[date] || {};
      this.s.daily[date] = Object.assign({}, cur, patch);
      this.save();
    },
    /* 任务 */
    task(id) { return this.s.tasks.find((t) => t.id === id); },
    /* 周期 */
    periods() { return this.s.cycle.periods.slice().sort((a, b) => a.start.localeCompare(b.start)); },
    period(id) { return this.s.cycle.periods.find((p) => p.id === id); },
    log(date) { return this.s.cycle.logs[date] || {}; },
    setLog(date, patch) {
      const cur = this.s.cycle.logs[date] || {};
      const next = Object.assign({}, cur, patch);
      Object.keys(next).forEach((k) => {
        const v = next[k];
        if (v == null || v === '' || (Array.isArray(v) && !v.length)) delete next[k];
      });
      if (Object.keys(next).length) this.s.cycle.logs[date] = next; else delete this.s.cycle.logs[date];
      this.save();
    }
  };

  /* ---------- 任务逻辑 ---------- */
  const Tasks = {
    startDate(t) { return t.date || t.created || Util.todayKey(); },
    dueOn(t, date) {
      if (!t.repeat) return t.date === date;
      if (date < Tasks.startDate(t)) return false;
      const sd = Tasks.startDate(t);
      if (t.repeat === 'daily') return true;
      if (t.repeat === 'weekdays') return Util.dow(date) >= 1 && Util.dow(date) <= 5;
      if (t.repeat === 'weekly') return Util.dow(date) === Util.dow(sd);
      if (t.repeat === 'monthly') return Util.dayOfMonth(date) === Util.dayOfMonth(sd);
      return false;
    },
    doneDates(t) { return Array.isArray(t.doneDates) ? t.doneDates : []; },
    isDone(t, date) {
      if (!t.repeat) return !!t.done;
      return Tasks.doneDates(t).indexOf(date) >= 0;
    },
    toggle(t, date) {
      if (!t.repeat) { t.done = !t.done; t.doneAt = t.done ? date : null; return t.done; }
      const list = Tasks.doneDates(t).slice();
      const i = list.indexOf(date);
      if (i >= 0) list.splice(i, 1); else list.push(date);
      t.doneDates = list.sort();
      return i < 0;
    },
    todayList(date) {
      return Store.s.tasks.filter((t) => !t.archived && Tasks.dueOn(t, date));
    },
    upcoming(days) {
      const start = Util.todayKey();
      const out = [];
      for (let i = 1; i <= (days || 7); i++) {
        const d = Util.addDays(start, i);
        Store.s.tasks.forEach((t) => { if (!t.archived && Tasks.dueOn(t, d) && !Tasks.isDone(t, d)) out.push({ task: t, date: d }); });
      }
      return out;
    },
    streak(t) {
      if (!t.repeat) return 0;
      let n = 0; let d = Util.todayKey();
      if (!Tasks.isDone(t, d)) d = Util.addDays(d, -1);
      for (let i = 0; i < 400; i++) {
        if (!Tasks.dueOn(t, d)) { d = Util.addDays(d, -1); if (i > 380) break; continue; }
        if (Tasks.isDone(t, d)) { n++; d = Util.addDays(d, -1); } else break;
      }
      return n;
    },
    monthRate(t, ym) {
      const start = ym + '-01'; const end = Store.s ? Util.monthEnd(start) : start;
      let due = 0; let done = 0;
      Util.rangeKeys(start, end).forEach((d) => {
        if (d > Util.todayKey()) return;
        if (Tasks.dueOn(t, d)) { due++; if (Tasks.isDone(t, d)) done++; }
      });
      return { due, done, rate: due ? Math.round((done / due) * 100) : 0 };
    },
    label(t) {
      if (!t.repeat) return '一次性';
      return { daily: '每天', weekdays: '工作日', weekly: '每周', monthly: '每月' }[t.repeat] || '';
    }
  };

  /* ---------- 月经周期逻辑 ---------- */
  const Cycle = {
    cfg() { return Store.s.settings.cycleConfig; },
    lengths() {
      const ps = Store.periods();
      const out = [];
      for (let i = 1; i < ps.length; i++) {
        const d = Util.diffDays(ps[i - 1].start, ps[i].start);
        if (d >= 15 && d <= 70) out.push(d);
      }
      return out;
    },
    avgLength() {
      const override = Number(Cycle.cfg().cycleOverride);
      if (override > 0) return override;
      const ls = Cycle.lengths();
      if (!ls.length) return 28;
      const recent = ls.slice(-6);
      return Math.round(Util.avg(recent));
    },
    avgPeriodLength() {
      const done = Store.periods().filter((p) => p.end && p.end >= p.start);
      if (!done.length) return Cycle.cfg().periodLen || 5;
      const lens = done.slice(-6).map((p) => Util.diffDays(p.start, p.end) + 1).filter((n) => n >= 1 && n <= 15);
      return lens.length ? Math.round(Util.avg(lens)) : (Cycle.cfg().periodLen || 5);
    },
    lastStart() { const ps = Store.periods(); return ps.length ? ps[ps.length - 1].start : null; },
    ongoing() { const ps = Store.periods(); const last = ps[ps.length - 1]; return last && !last.end ? last : null; },
    phase(today) {
      const t = today || Util.todayKey();
      const last = Cycle.lastStart();
      if (!last) return { phase: 'unknown', day: 0 };
      const len = Cycle.avgLength();
      let day = Util.diffDays(last, t) + 1;
      if (day < 1) return { phase: 'unknown', day: 0 };
      while (day > len) day -= len;
      const periodLen = Cycle.avgPeriodLength();
      const ov = Math.round(len - Cycle.cfg().luteal);
      const ongoingPeriod = Cycle.ongoing();
      const isBleed = (day <= periodLen) || (ongoingPeriod && t >= ongoingPeriod.start);
      if (isBleed) return { phase: 'period', day, cycleDay: day };
      if (day < Math.round(ov - 5)) return { phase: 'follicular', day, cycleDay: day };
      if (day <= Math.round(ov + 1)) return { phase: 'fertile', day, cycleDay: day, ov: ov };
      return { phase: 'luteal', day, cycleDay: day };
    },
    futurePredictions(n) {
      const last = Cycle.lastStart();
      if (!last) return [];
      const len = Cycle.avgLength();
      const periodLen = Cycle.avgPeriodLength();
      const out = [];
      for (let i = 1; i <= (n || 3); i++) {
        const start = Util.addDays(last, len * i);
        out.push({
          start,
          end: Util.addDays(start, periodLen - 1),
          ov: Util.addDays(start, len - Cycle.cfg().luteal),
          fertileStart: Util.addDays(start, len - Cycle.cfg().luteal - 5),
          fertileEnd: Util.addDays(start, len - Cycle.cfg().luteal + 1)
        });
      }
      return out;
    },
    next() { return Cycle.futurePredictions(1)[0] || null; },
    daysUntilNext(today) {
      const nx = Cycle.next();
      if (!nx) return null;
      return Util.diffDays(today || Util.todayKey(), nx.start);
    },
    periodSet() {
      const set = new Set();
      Store.periods().forEach((p) => {
        const end = p.end || Util.todayKey();
        Util.rangeKeys(p.start, end).forEach((k) => set.add(k));
      });
      return set;
    },
    predictedSet() {
      const set = new Set();
      Cycle.futurePredictions(3).forEach((p) => Util.rangeKeys(p.start, p.end).forEach((k) => set.add(k)));
      return set;
    },
    fertileSet() {
      const set = new Set();
      Cycle.futurePredictions(3).forEach((p) => Util.rangeKeys(p.fertileStart, p.fertileEnd).forEach((k) => set.add(k)));
      return set;
    },
    ovulationSet() {
      const set = new Set();
      Cycle.futurePredictions(3).forEach((p) => set.add(p.ov));
      return set;
    },
    regularity() {
      const ls = Cycle.lengths().slice(-6);
      if (ls.length < 2) return null;
      const avg = Util.avg(ls);
      const sd = Math.sqrt(Util.avg(ls.map((x) => (x - avg) ** 2)));
      return { avg, min: Math.min.apply(null, ls), max: Math.max.apply(null, ls), sd, n: ls.length };
    }
  };

  /* ---------- UI ---------- */
  const UI = {
    actions: {},
    register(prefix, map) { Object.keys(map).forEach((k) => { UI.actions[prefix + ':' + k] = map[k]; }); },
    fire(name, el, e) {
      const fn = UI.actions[name];
      if (!fn) { console.warn('no action', name); return; }
      try { fn(el, e); } catch (err) { console.error(err); UI.toast('操作出错了：' + err.message, { type: 'bad' }); }
    },
    toast(msg, opts) {
      const o = opts || {};
      const box = document.getElementById('toasts');
      const el = document.createElement('div');
      el.className = 'toast' + (o.type ? ' is-' + o.type : '');
      el.innerHTML = '<span>' + Util.esc(msg) + '</span>' + (o.action ? '<button type="button">' + Util.esc(o.actionLabel || '撤销') + '</button>' : '');
      if (o.action) el.querySelector('button').addEventListener('click', () => { el.remove(); o.action(); });
      box.appendChild(el);
      const ttl = o.duration || (o.action ? 6500 : 2600);
      setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, ttl);
    },
    open(id) {
      const dlg = document.getElementById(id);
      if (!dlg) return null;
      if (!dlg.open) dlg.showModal();
      return dlg;
    },
    close(id) { const dlg = document.getElementById(id); if (dlg && dlg.open) dlg.close('dismiss'); },
    confirm(opts) {
      const dlg = document.getElementById('dlg-confirm');
      document.getElementById('confirm-title').textContent = opts.title || '确认';
      document.getElementById('confirm-text').textContent = opts.text || '';
      document.getElementById('confirm-ok').textContent = opts.ok || '确定';
      document.getElementById('confirm-ok').classList.toggle('btn-danger', !!opts.danger);
      document.getElementById('confirm-ok').classList.toggle('btn-primary', !opts.danger);
      if (UI._confirm) UI._confirm(false);
      return new Promise((resolve) => {
        UI._confirm = (ok) => { UI._confirm = null; resolve(ok); };
        if (!dlg.open) dlg.showModal();
      });
    },
    fieldError(id, msg) {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = msg || '';
      el.hidden = !msg;
    },
    setSegmented(groupId, value, attr) {
      const g = document.getElementById(groupId);
      if (!g) return;
      g.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset[attr || 'type'] === value));
    }
  };

  /* ---------- 主题 / 背景 ---------- */
  const Theme = {
    apply() {
      const s = Store.s.settings;
      const root = document.documentElement;
      let theme = s.theme;
      if (theme === 'auto') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.setAttribute('data-theme', theme);
      root.style.setProperty('--accent', Util.safeColor(s.accent));
      document.querySelector('meta[name="theme-color"]').setAttribute('content', theme === 'dark' ? '#100f18' : '#f6f6fb');
      root.style.setProperty('--hour-h', (Math.max(28, Math.min(80, Number(s.hourHeight) || 46))) + 'px');
      Theme.background();
    },
    background() {
      const bg = Store.s.settings.bg;
      const root = document.documentElement;
      ['page', 'cal', 'editor', 'daily'].forEach((k) => root.removeAttribute('data-bg-' + k));
      if (!bg.data) return;
      root.style.setProperty('--bg-image', 'url("' + bg.data + '")');
      root.style.setProperty('--bg-opacity', String(bg.opacity == null ? 0.32 : bg.opacity));
      Object.keys(bg.scopes || {}).forEach((k) => { if (bg.scopes[k]) root.setAttribute('data-bg-' + k, ''); });
    }
  };

  /* ---------- 全局事件绑定 ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.hasAttribute('disabled')) return;
    const name = el.dataset.act;
    if (!name || !name.includes(':')) return;
    e.preventDefault();
    UI.fire(name, el, e);
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-set]');
    if (!el) return;
    UI.fire(el.dataset.set, el, e);
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-live]');
    if (!el) return;
    UI.fire(el.dataset.live, el, e);
  });
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-form-act]');
    if (!form) return;
    const sub = e.submitter;
    if (sub && sub.value === 'cancel') return; // 取消：交给 method=dialog 关闭
    e.preventDefault();
    UI.fire(form.dataset.formAct, form, e);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const open = document.querySelector('dialog[open]');
      if (open && open.id !== 'dlg-confirm') open.close('cancel');
    }
  });

  // 确认弹窗按钮
  UI.register('ui', {
    confirm() { const d = document.getElementById('dlg-confirm'); if (UI._confirm) UI._confirm(true); d.close('ok'); },
    cancel() { const d = document.getElementById('dlg-confirm'); if (UI._confirm) UI._confirm(false); d.close('cancel'); }
  });
  document.getElementById('dlg-confirm').addEventListener('close', () => {
    if (UI._confirm) UI._confirm(false);
  });

  window.Util = Util;
  window.Store = Store;
  window.Tasks = Tasks;
  window.Cycle = Cycle;
  window.UI = UI;
  window.Theme = Theme;
  window.PALETTE = PALETTE;
})();

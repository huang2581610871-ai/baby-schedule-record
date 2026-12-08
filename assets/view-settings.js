/* ============================================================
   视图 · 设置
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util, S = window.Store, C = window.Cycle, UI = window.UI;
  const esc = U.esc;

  let tab = 'look';
  let pendingImport = null;

  function tabs() {
    const items = [['look', '外观'], ['tags', '时间标签'], ['cats', '分类与预算'], ['cycle', '周期参数'], ['data', '数据与备份'], ['about', '关于']];
    return '<div class="tabs">' + items.map(([k, n]) =>
      '<button class="tab' + (tab === k ? ' is-on' : '') + '" data-act="settings:tab" data-tab="' + k + '">' + n + '</button>').join('') + '</div>';
  }

  function lookPanel() {
    const st = S.s.settings;
    const bg = st.bg;
    return '<div class="card"><div class="card-head"><div><div class="card-title">主题</div><div class="card-sub">浅色适合白天，深色适合夜里</div></div></div>' +
      '<div class="segmented is-accent">' +
      [['light', '浅色'], ['dark', '深色'], ['auto', '跟随系统']].map(([v, n]) =>
        '<button class="' + (st.theme === v ? 'is-on' : '') + '" data-act="settings:theme" data-v="' + v + '">' + n + '</button>').join('') +
      '</div>' +
      '<div class="field" style="margin-top:16px"><span>主题色</span>' +
      '<div class="row wrap" style="gap:8px;align-items:center">' +
      window.PALETTE.map((c) => '<button class="swatch' + (U.safeColor(st.accent).toLowerCase() === c.toLowerCase() ? ' is-on' : '') + '" style="background:' + c + '" data-act="settings:accent" data-v="' + c + '" aria-label="主题色 ' + c + '"></button>').join('') +
      '<input type="color" value="' + U.safeColor(st.accent) + '" data-set="settings:accent-custom" style="width:34px;height:34px;padding:2px;border:1px solid var(--line-strong);border-radius:9px;background:var(--surface)">' +
      '</div></div>' +
      '<div class="field" style="margin-top:16px"><span>时间表小时高度：<b class="num" id="hour-h-label">' + st.hourHeight + '</b> px</span>' +
      '<input type="range" min="28" max="80" step="2" value="' + st.hourHeight + '" data-live="settings:hour-height" data-fkey="hour-h"></div>' +
      '</div>' +

      '<div class="card"><div class="card-head"><div><div class="card-title">背景图片</div><div class="card-sub">图片会被压缩后保存在本机，不会上传</div></div></div>' +
      (bg.data ? '<div class="bg-preview" style="background-image:url(' + bg.data + ')"></div>' : '<div class="empty">' + U.svgIcon('sun') + '<p>还没有设置背景图</p></div>') +
      '<div class="row wrap" style="margin-top:12px">' +
      '<label class="btn btn-sm" style="cursor:pointer">' + U.svgIcon('upload') + '选择图片<input type="file" accept="image/*" data-set="settings:bg-file" hidden></label>' +
      (bg.data ? '<button class="btn btn-sm btn-danger-ghost" data-act="settings:bg-clear">' + U.svgIcon('trash') + '移除</button>' : '') +
      '</div>' +
      (bg.data ? '<div class="field" style="margin-top:14px"><span>不透明度：<b class="num" id="opacity-label">' + Math.round((bg.opacity || 0.32) * 100) + '</b>%</span>' +
        '<input type="range" min="5" max="80" step="1" value="' + Math.round((bg.opacity || 0.32) * 100) + '" data-live="settings:bg-opacity" data-fkey="opacity"></div>' +
        '<div class="field" style="margin-top:12px"><span>显示范围</span><div class="row wrap" style="gap:14px">' +
        [['page', '整页'], ['cal', '时间表/日历'], ['editor', '卡片'], ['daily', '日常']].map(([k, n]) =>
          '<label class="switch"><input type="checkbox" ' + (bg.scopes[k] ? 'checked' : '') + ' data-set="settings:bg-scope" data-k="' + k + '">' + n + '</label>').join('') +
        '</div></div>' : '') +
      '</div>' +

      '<div class="card"><div class="card-head"><div><div class="card-title">目标与习惯</div><div class="card-sub">用于进度提示</div></div></div>' +
      '<div class="grid cols-2 keep-2">' +
      '<label class="field"><span>每日饮水目标（杯）</span><input type="number" min="1" max="20" value="' + st.waterGoal + '" data-set="settings:water-goal"></label>' +
      '<label class="field"><span>每日睡眠目标（小时）</span><input type="number" min="4" max="12" step="0.5" value="' + st.sleepGoal + '" data-set="settings:sleep-goal"></label>' +
      '<label class="field"><span>每周起始日</span><select data-set="settings:week-start"><option value="1"' + (st.weekStart === 1 ? ' selected' : '') + '>周一</option><option value="0"' + (st.weekStart === 0 ? ' selected' : '') + '>周日</option></select></label>' +
      '<label class="field"><span>金额单位</span><input value="' + esc(st.currency) + '" data-set="settings:currency" maxlength="4"></label>' +
      '</div></div>';
  }

  function tagsPanel() {
    const tags = S.s.tags;
    const usage = {};
    S.s.blocks.forEach((b) => { usage[b.tagId] = (usage[b.tagId] || 0) + 1; });
    return '<div class="card"><div class="card-head"><div><div class="card-title">时间标签</div><div class="card-sub">用于给时间段分类，颜色会显示在时间表上</div></div></div>' +
      '<div class="rows">' + tags.map((t) =>
        '<div class="row-item">' +
        '<input type="color" value="' + U.safeColor(t.color) + '" class="color-input" data-set="settings:tag-color" data-id="' + esc(t.id) + '">' +
        '<input class="input" style="height:32px;flex:1" value="' + esc(t.name) + '" data-set="settings:tag-name" data-id="' + esc(t.id) + '">' +
        '<span class="muted small nowrap">' + (usage[t.id] || 0) + ' 次</span>' +
        '<button class="icon-btn is-danger" data-act="settings:tag-del" data-id="' + esc(t.id) + '">' + U.svgIcon('trash') + '</button>' +
        '</div>').join('') + '</div>' +
      '<div class="row" style="margin-top:12px">' +
      '<input class="input" id="new-tag-name" placeholder="新标签名称" style="flex:1" data-fkey="new-tag-name" data-enter="settings:tag-add">' +
      '<input type="color" id="new-tag-color" value="#5b57d1" class="color-input">' +
      '<button class="btn btn-soft" data-act="settings:tag-add">添加</button></div>' +
      '</div>';
  }

  function catsPanel() {
    const st = S.s.settings;
    const month = U.monthOf(U.todayKey());
    const used = {};
    S.txBetween(month + '-01', U.monthEnd(month + '-01')).forEach((t) => { used[t.catId] = (used[t.catId] || 0) + t.amount; });
    const group = (type, title) => {
      const list = S.s.cats.filter((c) => c.type === type);
      return '<div class="card"><div class="card-head"><div><div class="card-title">' + title + '</div><div class="card-sub">' + list.length + ' 个分类' + (type === 'out' ? ' · 可设置月度预算' : '') + '</div></div></div>' +
        '<div class="rows">' + list.map((c) =>
          '<div class="row-item">' +
          '<input type="color" value="' + U.safeColor(c.color) + '" class="color-input" data-set="settings:cat-color" data-id="' + esc(c.id) + '">' +
          '<input class="input" style="height:32px;flex:1;min-width:70px" value="' + esc(c.name) + '" data-set="settings:cat-name" data-id="' + esc(c.id) + '">' +
          (type === 'out' ? '<input class="input" type="number" min="0" step="10" style="height:32px;width:96px" placeholder="预算" value="' + (Number(c.budget) || '') + '" data-set="settings:cat-budget" data-id="' + esc(c.id) + '">' : '<span class="muted small nowrap">' + U.moneyShort(used[c.id] || 0) + '</span>') +
          '<button class="icon-btn is-danger" data-act="settings:cat-del" data-id="' + esc(c.id) + '">' + U.svgIcon('trash') + '</button>' +
          '</div>').join('') + '</div>' +
        '<div class="row" style="margin-top:12px">' +
        '<input class="input" id="new-cat-' + type + '" placeholder="新分类名称" style="flex:1" data-fkey="new-cat-' + type + '" data-enter="settings:cat-add" data-type="' + type + '">' +
        '<input type="color" id="new-cat-color-' + type + '" value="' + (type === 'out' ? '#f97316' : '#16a34a') + '" class="color-input">' +
        '<button class="btn btn-soft" data-act="settings:cat-add" data-type="' + type + '">添加</button></div>' +
        '</div>';
    };
    return '<div class="card"><div class="card-head"><div><div class="card-title">月度总预算</div><div class="card-sub">0 表示不启用预算提醒</div></div></div>' +
      '<div class="row"><input class="input" type="number" min="0" step="100" style="max-width:200px" value="' + (Number(st.monthBudget) || 0) + '" data-set="settings:month-budget"><span class="muted small">元 / 月</span></div>' +
      '</div>' +
      '<div class="grid cols-2" style="margin-top:14px">' + group('out', '支出分类') + group('in', '收入分类') + '</div>';
  }

  function cyclePanel() {
    const cfg = S.s.settings.cycleConfig;
    const reg = C.regularity();
    return '<div class="card"><div class="card-head"><div><div class="card-title">周期参数</div><div class="card-sub">默认会根据你的记录自动计算，也可手动固定</div></div></div>' +
      '<div class="grid cols-3 keep-2">' +
      '<label class="field"><span>平均周期（0 = 自动）</span><input type="number" min="0" max="90" value="' + (Number(cfg.cycleOverride) || 0) + '" data-set="settings:cycle-override"></label>' +
      '<label class="field"><span>经期天数（无记录时）</span><input type="number" min="1" max="15" value="' + (Number(cfg.periodLen) || 5) + '" data-set="settings:cycle-period"></label>' +
      '<label class="field"><span>黄体期天数</span><input type="number" min="8" max="20" value="' + (Number(cfg.luteal) || 14) + '" data-set="settings:cycle-luteal"></label>' +
      '</div>' +
      '<div class="mini-stats" style="margin-top:14px">' +
      '<div><b class="num">' + C.avgLength() + '</b><span>当前使用周期</span></div>' +
      '<div><b class="num">' + C.avgPeriodLength() + '</b><span>平均经期</span></div>' +
      '<div><b class="num">' + (reg ? reg.min + '–' + reg.max : '—') + '</b><span>历史最短–最长</span></div>' +
      '</div>' +
      '<p class="hint" style="margin-top:12px">改变这些参数会立即影响日历上的预测颜色。预测仅用于生活参考。</p></div>';
  }

  function dataPanel() {
    const counts = [
      ['时间记录', S.s.blocks.length], ['账目', S.s.tx.length], ['事务', S.s.tasks.length],
      ['日常记录', Object.keys(S.s.daily).length], ['经期记录', S.s.periods().length], ['身体日志', Object.keys(S.s.cycle.logs).length]
    ];
    const size = (() => {
      try { return Math.round(JSON.stringify(S.s).length / 1024) + ' KB'; } catch (e) { return '—'; }
    })();
    return '<div class="card"><div class="card-head"><div><div class="card-title">数据概览</div><div class="card-sub">保存在本机浏览器的 localStorage · 约 ' + size + '</div></div></div>' +
      '<div class="mini-stats">' + counts.map(([n, v]) => '<div><b class="num">' + v + '</b><span>' + n + '</span></div>').join('') + '</div>' +
      '<div class="row wrap" style="margin-top:16px">' +
      '<button class="btn" data-act="settings:export">' + U.svgIcon('download') + '导出 JSON 备份</button>' +
      '<label class="btn" style="cursor:pointer">' + U.svgIcon('upload') + '导入备份<input type="file" accept="application/json,.json" data-set="settings:import-file" hidden></label>' +
      '<button class="btn" data-act="settings:demo">载入示例数据</button>' +
      '<button class="btn btn-danger-ghost" data-act="settings:reset">' + U.svgIcon('trash') + '清空全部数据</button>' +
      '</div>' +
      '<p class="hint" style="margin-top:12px">导入会覆盖当前所有数据；建议先导出备份。清除浏览器数据会丢失记录，请定期导出。</p>' +
      '</div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">存储说明</div></div></div>' +
      '<ul class="tips"><li>所有记录都只存在这台设备的浏览器里，不上传服务器。</li>' +
      '<li>换设备或清缓存前，先导出 JSON 备份，在新设备导入即可。</li>' +
      '<li>用同一个浏览器打开同一个文件，数据才是一致的。</li></ul></div>';
  }

  function aboutPanel() {
    return '<div class="card"><div class="card-head"><div><div class="card-title">时间簿 v1.0</div><div class="card-sub">本地优先的个人生活记录本</div></div></div>' +
      '<ul class="tips">' +
      '<li>时间表：在空白时段拖动即可新建，点击色块编辑；「现在」卡片可一键开始计时。</li>' +
      '<li>记账：金额栏支持 <code>12.5+8</code> 这类算式；右上角可切换月份。</li>' +
      '<li>待办：设置重复后自动变成习惯，每天打卡累计连续天数。</li>' +
      '<li>日常：体重、睡眠、三餐、饮水、奶茶都能记录，图表自动生成。</li>' +
      '<li>周期：记录经期起止后会推算排卵日与易孕期，仅供生活参考。</li>' +
      '<li>统计：周/月/年三种口径，可打印为 PDF 或导出 CSV。</li>' +
      '</ul>' +
      '<div class="divider"></div>' +
      '<div class="row wrap" style="gap:16px">' +
      '<span class="kbd-hint"><kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>K</kbd> 快速记录</span>' +
      '<span class="kbd-hint"><kbd>Esc</kbd> 关闭弹窗</span>' +
      '<span class="kbd-hint"><kbd>g</kbd> 然后 <kbd>1</kbd>–<kbd>8</kbd> 切换页面</span>' +
      '</div></div>';
  }

  function render() {
    return '<div class="settings-wrap">' + tabs() +
      (tab === 'look' ? lookPanel() : tab === 'tags' ? tagsPanel() : tab === 'cats' ? catsPanel() : tab === 'cycle' ? cyclePanel() : tab === 'data' ? dataPanel() : aboutPanel()) + '</div>';
  }

  function readFileAsDataURL(file, maxSide) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, (maxSide || 1400) / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          try { resolve(canvas.toDataURL('image/jpeg', 0.8)); } catch (e) { resolve(reader.result); }
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  UI.register('settings', {
    tab(el) { tab = el.dataset.tab; App.go('settings', { tab }); },
    theme(el) { S.s.settings.theme = el.dataset.v; S.save(); Theme.apply(); App.refresh(); },
    accent(el) { S.s.settings.accent = el.dataset.v; S.save(); Theme.apply(); App.refresh(); },
    'accent-custom'(el) { S.s.settings.accent = el.value; S.save(); Theme.apply(); App.refresh(); },
    'hour-height'(el) {
      S.s.settings.hourHeight = Number(el.value);
      S.save();
      document.documentElement.style.setProperty('--hour-h', S.s.settings.hourHeight + 'px');
      const label = document.getElementById('hour-h-label');
      if (label) label.textContent = S.s.settings.hourHeight;
    },
    'water-goal'(el) { S.s.settings.waterGoal = Math.max(1, Number(el.value) || 8); S.save(); App.refresh(); },
    'sleep-goal'(el) { S.s.settings.sleepGoal = Math.max(4, Number(el.value) || 8); S.save(); App.refresh(); },
    'week-start'(el) { S.s.settings.weekStart = Number(el.value); S.save(); App.refresh(); },
    currency(el) { S.s.settings.currency = el.value || '元'; S.save(); App.refresh(); },
    'bg-file'(el) {
      const file = el.files && el.files[0];
      if (!file) return;
      UI.toast('正在处理图片…');
      readFileAsDataURL(file).then((data) => {
        S.s.settings.bg.data = data;
        if (!S.s.settings.bg.opacity) S.s.settings.bg.opacity = 0.32;
        S.save(); Theme.apply(); App.refresh();
        UI.toast('背景已更新', { type: 'good' });
      }).catch(() => UI.toast('图片读取失败', { type: 'bad' }));
    },
    'bg-opacity'(el) {
      S.s.settings.bg.opacity = Number(el.value) / 100;
      S.save(); Theme.apply();
      const label = document.getElementById('opacity-label');
      if (label) label.textContent = el.value;
    },
    'bg-scope'(el) {
      S.s.settings.bg.scopes[el.dataset.k] = el.checked;
      S.save(); Theme.apply();
    },
    'bg-clear'() { S.s.settings.bg.data = null; S.save(); Theme.apply(); App.refresh(); UI.toast('已移除背景'); },
    'tag-name'(el) {
      const t = S.s.tags.find((x) => x.id === el.dataset.id);
      if (t) { t.name = el.value.trim() || t.name; S.save(); App.refresh({ keepFocus: true }); }
    },
    'tag-color'(el) {
      const t = S.s.tags.find((x) => x.id === el.dataset.id);
      if (t) { t.color = el.value; S.save(); App.refresh(); }
    },
    'tag-add'() {
      const nameEl = document.getElementById('new-tag-name');
      const name = nameEl.value.trim();
      if (!name) { nameEl.focus(); return; }
      if (S.s.tags.find((t) => t.name === name)) { UI.toast('已有同名标签', { type: 'bad' }); return; }
      S.s.tags.push({ id: U.uid('tg'), name, color: document.getElementById('new-tag-color').value });
      S.save(); App.refresh();
      UI.toast('已添加标签');
    },
    'tag-del'(el) {
      const id = el.dataset.id;
      const t = S.s.tags.find((x) => x.id === id);
      if (!t) return;
      if (S.s.tags.length <= 1) { UI.toast('至少保留一个标签', { type: 'bad' }); return; }
      const idx = S.s.tags.findIndex((x) => x.id === id);
      const fallback = S.s.tags.find((x) => x.id !== id);
      UI.confirm({ title: '删除标签', text: '「' + t.name + '」下的时间记录会改为「' + fallback.name + '」，确定删除吗？', ok: '删除', danger: true }).then((ok) => {
        if (!ok) return;
        S.s.blocks.forEach((b) => { if (b.tagId === id) b.tagId = fallback.id; });
        S.s.tags.splice(idx, 1);
        S.save(); App.refresh();
        UI.toast('已删除标签');
      });
    },
    'cat-name'(el) {
      const c = S.s.cats.find((x) => x.id === el.dataset.id);
      if (c) { c.name = el.value.trim() || c.name; S.save(); App.refresh({ keepFocus: true }); }
    },
    'cat-color'(el) {
      const c = S.s.cats.find((x) => x.id === el.dataset.id);
      if (c) { c.color = el.value; S.save(); App.refresh(); }
    },
    'cat-budget'(el) {
      const c = S.s.cats.find((x) => x.id === el.dataset.id);
      if (c) { c.budget = Math.max(0, Number(el.value) || 0); S.save(); App.refresh({ keepFocus: true }); }
    },
    'cat-add'(el) {
      const type = el.dataset.type || 'out';
      const input = document.getElementById('new-cat-' + type) || document.getElementById('new-cat-out');
      const name = (input && input.value.trim()) || '';
      if (!name) { if (input) input.focus(); return; }
      if (S.s.cats.find((c) => c.name === name && c.type === type)) { UI.toast('已有同名分类', { type: 'bad' }); return; }
      const colorEl = document.getElementById('new-cat-color-' + type);
      S.s.cats.push({ id: U.uid('ct'), name, type, color: colorEl ? colorEl.value : '#94a3b8', budget: 0 });
      S.save(); App.refresh();
      UI.toast('已添加分类');
    },
    'cat-del'(el) {
      const id = el.dataset.id;
      const c = S.s.cats.find((x) => x.id === id);
      if (!c) return;
      const used = S.s.tx.filter((t) => t.catId === id).length;
      if (used) { UI.toast('该分类下还有 ' + used + ' 笔记录，先修改它们再删除', { type: 'bad' }); return; }
      const idx = S.s.cats.findIndex((x) => x.id === id);
      S.s.cats.splice(idx, 1); S.save(); App.refresh();
      UI.toast('已删除分类');
    },
    'month-budget'(el) { S.s.settings.monthBudget = Math.max(0, Number(el.value) || 0); S.save(); App.refresh({ keepFocus: true }); },
    'cycle-override'(el) { S.s.settings.cycleConfig.cycleOverride = Math.max(0, Number(el.value) || 0); S.save(); App.refresh(); },
    'cycle-period'(el) { S.s.settings.cycleConfig.periodLen = Math.max(1, Number(el.value) || 5); S.save(); App.refresh(); },
    'cycle-luteal'(el) { S.s.settings.cycleConfig.luteal = Math.max(8, Number(el.value) || 14); S.save(); App.refresh(); },
    export() {
      const data = JSON.stringify(S.s, null, 2);
      const d = new Date();
      U.download('时间簿-备份-' + U.keyOf(d) + '.json', data, 'application/json');
      UI.toast('已导出备份', { type: 'good' });
    },
    'import-file'(el) {
      const file = el.files && el.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || typeof parsed !== 'object' || !parsed.v) throw new Error('格式不正确');
          UI.confirm({ title: '导入备份', text: '导入会覆盖当前全部数据，确定继续吗？', ok: '覆盖导入', danger: true }).then((ok) => {
            if (!ok) { el.value = ''; return; }
            S.s = S.migrate(parsed);
            S.save(); Theme.apply(); App.refresh();
            UI.toast('导入成功', { type: 'good' });
          });
        } catch (e) {
          UI.toast('文件解析失败：' + e.message, { type: 'bad' });
        }
        el.value = '';
      };
      reader.readAsText(file);
    },
    demo() {
      UI.confirm({ title: '载入示例数据', text: '会覆盖当前数据，并填入一批演示用的记录。确定继续吗？', ok: '载入示例' }).then((ok) => {
        if (!ok) return;
        App.seedDemo();
        App.refresh();
        UI.toast('示例数据已载入', { type: 'good' });
      });
    },
    reset() {
      UI.confirm({ title: '清空全部数据', text: '所有时间记录、账目、待办、日常与周期数据都会被删除，且无法恢复。建议先导出备份。', ok: '确认清空', danger: true }).then((ok) => {
        if (!ok) return;
        S.clear();
        App.seedEmpty();
        App.refresh();
        UI.toast('已清空');
      });
    }
  });

  window.Views.settings = {
    title: '设置',
    sub() { return '外观、分类、周期参数与数据备份'; },
    top() { return ''; },
    render: function () {
      tab = (App.params && App.params.tab) || tab;
      return render();
    }
  };
})();

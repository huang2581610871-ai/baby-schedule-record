/* ============================================================
   时间簿 · 轻量图表（纯 HTML/SVG，无依赖）
   ============================================================ */
(function () {
  'use strict';
  const U = window.Util;
  const esc = U.esc;

  const Chart = {
    /* 柱状图：items=[{label, value, color, sub, label2}] */
    bars(opts) {
      const o = opts || {};
      const items = o.items || [];
      const max = o.max != null ? o.max : Math.max(1, ...items.map((i) => Number(i.value) || 0));
      const h = o.height || 130;
      const showVal = o.showVal;
      const cols = items.map((it) => {
        const v = Number(it.value) || 0;
        const pct = U.clamp((v / max) * 100, v > 0 ? 3 : 0, 100);
        const color = it.color || 'var(--accent)';
        const tip = (it.label || '') + '：' + (o.format ? o.format(v) : v);
        return '<div class="bar-col" title="' + esc(tip) + '">' +
          (showVal && v > 0 ? '<span class="bar-top">' + esc(o.format ? o.format(v) : v) + '</span>' : '') +
          '<div class="bar" style="height:' + pct.toFixed(1) + '%;background:' + color + '"></div>' +
          '</div>';
      }).join('');
      const sparse = items.length > (o.maxLabels || 14);
      let labels;
      if (sparse && items.length > 2) {
        const idxs = [0, Math.floor((items.length - 1) / 2), items.length - 1];
        labels = idxs.map((i) => '<span style="left:' + ((i / (items.length - 1)) * 100).toFixed(2) + '%">' + esc(items[i].label == null ? '' : items[i].label) + '</span>').join('');
      } else {
        labels = items.map((it) => '<span>' + esc(it.label == null ? '' : it.label) + '</span>').join('');
      }
      const labelsCls = sparse ? 'bar-labels is-sparse' : 'bar-labels';
      return '<div class="bars-wrap" style="--h:' + h + 'px">' +
        '<div class="bars">' + cols + '</div>' +
        '<div class="' + labelsCls + '">' + labels + '</div></div>';
    },

    /* 双色柱（收入/支出对比）：items=[{label, a, b, colorA, colorB}] */
    bars2(opts) {
      const o = opts || {};
      const items = o.items || [];
      const max = Math.max(1, ...items.map((i) => Math.max(i.a || 0, i.b || 0)));
      const h = o.height || 140;
      const cols = items.map((it) => {
        const pa = U.clamp(((it.a || 0) / max) * 100, it.a > 0 ? 2 : 0, 100);
        const pb = U.clamp(((it.b || 0) / max) * 100, it.b > 0 ? 2 : 0, 100);
        return '<div class="bar-col bar-col-2" title="' + esc(it.label + '：' + (o.format ? o.format(it.a) : it.a) + ' / ' + (o.format ? o.format(it.b) : it.b)) + '">' +
          '<div class="bar bar-a" style="height:' + pa.toFixed(1) + '%;background:' + (it.colorA || '#16a34a') + '"></div>' +
          '<div class="bar bar-b" style="height:' + pb.toFixed(1) + '%;background:' + (it.colorB || '#e11d48') + '"></div>' +
          '</div>';
      }).join('');
      const step2 = Math.max(1, Math.ceil(items.length / (o.maxLabels || 12)));
      const labels = items.map((it, i) => '<span>' + esc(i % step2 === 0 || i === items.length - 1 ? it.label : '') + '</span>').join('');
      return '<div class="bars-wrap" style="--h:' + h + 'px"><div class="bars">' + cols + '</div><div class="bar-labels">' + labels + '</div></div>';
    },

    /* 折线图：values=[numbers], labels=[string]，空值跳过 */
    line(opts) {
      const o = opts || {};
      const vals = (o.values || []).map((v) => (v == null || isNaN(v) ? null : Number(v)));
      const h = o.height || 140;
      const color = o.color || 'var(--accent)';
      const labels = o.labels || [];
      const pts = [];
      vals.forEach((v, i) => { if (v != null) pts.push({ i, v }); });
      if (pts.length < 1) return '<div class="chart-empty">暂无数据</div>';
      let min = Math.min(...pts.map((p) => p.v));
      let max = Math.max(...pts.map((p) => p.v));
      if (min === max) { min -= 1; max += 1; }
      const span = max - min;
      const n = Math.max(1, vals.length - 1);
      const X = (i) => (i / n) * 100;
      const Y = (v) => 94 - ((v - min) / span) * 88;
      const d = pts.map((p, k) => (k === 0 ? 'M' : 'L') + X(p.i).toFixed(2) + ' ' + Y(p.v).toFixed(2)).join(' ');
      const area = d + ' L' + X(pts[pts.length - 1].i).toFixed(2) + ' 100 L' + X(pts[0].i).toFixed(2) + ' 100 Z';
      const dots = pts.map((p) => '<i style="left:' + X(p.i).toFixed(2) + '%;top:' + Y(p.v).toFixed(2) + '%"></i>').join('');
      const step = Math.ceil(labels.length / 7);
      const xlabels = labels.map((l, i) => (i % step === 0 || i === labels.length - 1) ? '<span style="left:' + X(i).toFixed(2) + '%">' + esc(l) + '</span>' : '').join('');
      return '<div class="line-wrap" style="--h:' + h + 'px">' +
        '<svg class="line-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="' + area + '" fill="' + color + '" fill-opacity="0.10"/>' +
        '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
        '</svg>' +
        '<div class="line-dots" style="color:' + color + '">' + dots + '</div>' +
        (xlabels ? '<div class="line-labels">' + xlabels + '</div>' : '') +
        '<div class="line-range"><span>' + esc(o.format ? o.format(max) : max) + '</span><span>' + esc(o.format ? o.format(min) : min) + '</span></div>' +
        '</div>';
    },

    /* 环形图 */
    donut(opts) {
      const o = opts || {};
      let items = (o.items || []).filter((i) => (Number(i.value) || 0) > 0);
      items = U.sortBy(items, (i) => -Number(i.value));
      if (!items.length) return '<div class="chart-empty">暂无数据</div>';
      const total = U.sum(items, (i) => i.value);
      let acc = 0;
      const R = 15.9155;
      const C = 2 * Math.PI * R;
      const rings = items.map((it) => {
        const part = (Number(it.value) / total) * C;
        const dash = part.toFixed(3) + ' ' + (C - part + 0.0001).toFixed(3);
        const off = (-acc).toFixed(3);
        acc += part;
        return '<circle class="donut-seg" cx="21" cy="21" r="' + R + '" fill="none" stroke="' + (it.color || 'var(--accent)') + '" stroke-width="4.6" stroke-dasharray="' + dash + '" stroke-dashoffset="' + off + '"/>';
      }).join('');
      const legend = items.map((it) => '<span><i style="background:' + (it.color || 'var(--accent)') + '"></i>' + esc(it.label) + '<b class="num">' + esc(o.format ? o.format(it.value) : it.value) + '</b></span>').join('');
      const legendHTML = o.legend === false ? '' : '<div class="legend donut-legend">' + legend + '</div>';
      return '<div class="donut-wrap">' +
        '<svg class="donut" viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="' + R + '" fill="none" stroke="var(--surface-3)" stroke-width="4.6"/>' + rings + '</svg>' +
        '<div class="donut-center"><b>' + esc(o.centerValue != null ? o.centerValue : '') + '</b><span>' + esc(o.centerLabel || '') + '</span></div>' +
        '</div>' + legendHTML;
    },

    /* 横向条形列表 */
    hbars(opts) {
      const o = opts || {};
      const items = o.items || [];
      if (!items.length) return '<div class="chart-empty">暂无数据</div>';
      const max = Math.max(1, ...items.map((i) => Number(i.value) || 0));
      return '<div class="hbars">' + items.map((it) => {
        const pct = U.clamp(((Number(it.value) || 0) / max) * 100, it.value > 0 ? 2 : 0, 100);
        return '<div class="hbar-row" title="' + esc(it.label + '：' + (o.format ? o.format(it.value) : it.value)) + '">' +
          '<span class="hbar-name"><i class="dot" style="background:' + (it.color || 'var(--accent)') + '"></i>' + esc(it.label) + '</span>' +
          '<span class="hbar-track"><i style="width:' + pct.toFixed(1) + '%;background:' + (it.color || 'var(--accent)') + '"></i></span>' +
          '<b class="hbar-val num">' + esc(o.format ? o.format(it.value) : it.value) + '</b>' +
          '</div>';
      }).join('') + '</div>';
    },

    empty(text) { return '<div class="chart-empty">' + esc(text || '暂无数据') + '</div>'; }
  };

  window.Chart = Chart;
})();

// Renders snapshots.json (written by the Friday job): one card per metric with the latest Friday value, the change since
// the previous Friday, and a weekly trend line. The programme's headline metric (hero: true) gets the navy hero card.
(async function () {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v);
    for (const k of [].concat(kids)) if (k != null) n.append(k);
    return n;
  };
  const day = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const shortDay = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const fmt = (v, f) => f === 'int' ? Math.round(v).toLocaleString('en-IN')
    : v.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ICONS = {
    cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/><path d="M22 9v6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>',
    cube: '<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M4 7.4l8 4.6 8-4.6M12 12v9.2"/>',
    spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  };
  const icon = (name) => {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.7'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICONS[name] || ICONS.spark; return s;
  };

  let data;
  try { data = await (await fetch('snapshots.json', { cache: 'no-cache' })).json(); }
  catch { document.getElementById('asof').textContent = 'Numbers are not available right now'; return; }
  document.getElementById('asof').textContent = data.latestFriday ? `Latest: Friday ${day(data.latestFriday)}` : 'No snapshot yet';

  const root = document.getElementById('programmes');
  let uid = 0;
  for (const p of data.programmes || []) {
    const grid = $('div', { class: 'grid' });
    root.append($('section', { class: 'programme', 'aria-label': p.name }, [
      $('div', { class: 'programme-head' }, [$('div', { class: 'icon' }, icon(p.icon)),
        $('div', {}, [$('h2', { text: p.name }), $('p', { class: 'blurb', text: p.blurb })])]),
      grid]));
    for (const m of p.metrics) grid.append(card(m, data.metrics[m.id] || []));
    const extra = (data.details || {})[p.id];
    if (extra && (extra.models || []).length) root.lastChild.append(modelTable(extra));
  }

  // The programme's public models, latest figures, busiest first.
  function modelTable(x) {
    const num = (v) => v == null ? '–' : Math.round(v).toLocaleString('en-IN');
    const rows = x.models.map((m) => $('tr', {}, [
      $('td', {}, [$('a', { href: m.url, target: '_blank', rel: 'noopener', text: m.name }), $('div', { class: 'mt-task', text: m.task })]),
      $('td', { class: 'num', text: num(m.downloads30d) }), $('td', { class: 'num', text: num(m.downloadsAllTime) }), $('td', { class: 'num', text: num(m.likes) })]));
    return $('div', { class: 'card model-card' }, [
      $('div', { class: 'model-head' }, [$('h3', { text: `Our ${x.models.length} models` }),
        $('a', { href: x.link, target: '_blank', rel: 'noopener', class: 'model-link', text: 'Full history on Model Pulse ↗' })]),
      $('div', { class: 'mscroll' }, $('table', { class: 'model-table' }, [
        $('thead', {}, $('tr', {}, [$('th', { text: 'Model' }), $('th', { class: 'num', text: 'Last 30 days' }), $('th', { class: 'num', text: 'All time' }), $('th', { class: 'num', text: 'Likes' })])),
        $('tbody', {}, rows)])),
      x.asOf ? $('p', { class: 'model-note', text: `Downloads as recorded on ${day(x.asOf)}.` }) : null]);
  }

  function card(m, all) {
    // weeks before a programme started read 0; start the line at its first real week
    const first = all.findIndex((x) => x.value !== 0);
    all = first < 0 ? [] : all.slice(first);
    if (m.comingSoon || !all.length) {
      return $('article', { class: 'card soon' }, [$('div', { class: 'label', text: m.label }), $('div', { class: 'soon-value', text: '—' }),
        $('span', { class: 'soon-badge', text: 'Coming soon' }), $('p', { class: 'explain', text: m.explain })]);
    }
    const s = all.slice(m.hero ? -26 : -12);
    const last = s[s.length - 1], prev = s[s.length - 2];
    const c = $('article', { class: 'card' + (m.hero ? ' hero' : '') });
    const head = [$('div', { class: 'label', text: m.label }), $('div', { class: 'value', text: fmt(last.value, m.format) }), deltaRow(m, last, prev)];
    if (m.hero && m.goal) {
      const pct = Math.min(100, last.value / m.goal * 100);
      head.push($('div', { class: 'goal' }, [
        $('div', { class: 'goal-text' }, [$('span', { text: `Goal: ${m.goalLabel}` }), $('strong', { text: `${pct.toFixed(1)}% there` })]),
        $('div', { class: 'meter', role: 'img', 'aria-label': `${pct.toFixed(1)}% of the goal` }, $('span', { style: `width:${Math.max(pct, 1)}%` }))]));
    }
    if (m.hero) {
      c.append($('div', {}, head), s.length > 1 ? $('div', { class: 'hero-chart' }, [spark(m, s, c), axis(m, s)]) : null);
    } else {
      c.append(...head);
      if (s.length > 1) c.append(spark(m, s, c), axis(m, s));
    }
    c.append($('p', { class: 'explain', text: m.explain }));
    c.append($('details', {}, [$('summary', { text: 'Weekly numbers' }),
      $('table', {}, s.slice().reverse().map((x) => $('tr', {}, [$('td', { text: `Fri ${day(x.date)}` }), $('td', { text: fmt(x.value, m.format) })])))]));
    return c;
  }

  function deltaRow(m, last, prev) {
    if (!prev || !prev.value) return $('div', { class: 'delta-row' }, $('span', { class: 'ref', text: `As of Fri ${shortDay(last.date)} · first week recorded` }));
    const pct = (last.value - prev.value) / Math.abs(prev.value) * 100;
    const dir = Math.abs(pct) < 0.05 ? 'flat' : pct > 0 ? 'up' : 'down';
    const txt = dir === 'flat' ? '■ No change' : `${dir === 'up' ? '▲' : '▼'} ${Math.abs(pct).toFixed(1)}%`;
    return $('div', { class: 'delta-row' }, [
      $('span', { class: `pill ${dir}` }, [$('span', { text: txt }), $('span', { class: 'sr', text: dir === 'up' ? ' up' : dir === 'down' ? ' down' : '' })]),
      $('span', { class: 'ref', text: `vs Fri ${shortDay(prev.date)} (${fmt(prev.value, m.format)})` })]);
  }

  // Under each trend line: the first and latest value with their dates, and the change between them
  function axis(m, s) {
    const a = s[0], b = s[s.length - 1], d = b.value - a.value, pct = a.value ? d / Math.abs(a.value) * 100 : null;
    const dir = Math.abs(d) < 1e-9 ? 'flat' : d > 0 ? 'up' : 'down';
    const sign = dir === 'up' ? '+' : dir === 'down' ? '−' : '';
    const end = (x, cls) => $('div', { class: `end ${cls}` }, [$('span', { class: 'end-val', text: fmt(x.value, m.format) }), $('span', { class: 'end-date', text: `Fri ${shortDay(x.date)}` })]);
    return $('div', {}, [
      $('div', { class: 'axis' }, [end(a, 'start'), end(b, 'now')]),
      $('div', { class: 'since' }, [$('span', { text: `Since Fri ${shortDay(a.date)}: ` }),
        $('strong', { class: dir, text: `${sign}${fmt(Math.abs(d), m.format)}${pct == null ? '' : ` (${sign}${Math.abs(pct) >= 100 ? Math.round(Math.abs(pct)).toLocaleString('en-IN') : Math.abs(pct).toFixed(1)}%)`}` }),
        $('span', { class: 'weeks', text: ` over ${s.length - 1} week${s.length === 2 ? '' : 's'}` })])]);
  }

  function spark(m, s, cardEl) {
    const W = 300, H = m.hero ? 120 : 64, pad = 6, id = `sparkFill${uid++}`;
    const vs = s.map((x) => x.value), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
    const x = (i) => pad + i * (W - 2 * pad) / (s.length - 1), y = (v) => H - pad - (v - lo) / span * (H - 2 * pad);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'spark'); svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${m.label}, weekly: ` + s.map((p) => `${shortDay(p.date)} ${fmt(p.value, m.format)}`).join('; '));
    const el = (n, a, parent = svg) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); parent.append(e); return e; };
    const defs = el('defs', {}), g = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0%', 'stop-color': 'currentColor', 'stop-opacity': m.hero ? .35 : .22 }, g);
    el('stop', { offset: '100%', 'stop-color': 'currentColor', 'stop-opacity': 0 }, g);
    svg.style.color = 'var(--primary)';
    const pts = s.map((p, i) => `${x(i)},${y(p.value)}`);
    el('path', { d: `M${pts.join('L')}L${x(s.length - 1)},${H}L${x(0)},${H}Z`, fill: `url(#${id})` });
    el('polyline', { class: 'line', points: pts.join(' '), 'vector-effect': 'non-scaling-stroke' });
    const vline = el('line', { class: 'hover-line', y1: 0, y2: H, 'vector-effect': 'non-scaling-stroke', style: 'display:none' });
    const lastDot = el('circle', { class: 'last', cx: x(s.length - 1), cy: y(vs[vs.length - 1]), r: 4.5, 'vector-effect': 'non-scaling-stroke' });
    const dot = el('circle', { class: 'hover-dot', r: 4.5, style: 'display:none' });
    el('rect', { class: 'hit', x: 0, y: 0, width: W, height: H });
    const tip = $('div', { class: 'tip' }); cardEl.append(tip);
    // keep the dots round although the SVG stretches horizontally
    const fix = () => { const r = svg.getBoundingClientRect(); if (!r.width) return; const k = (r.height / H) / (r.width / W);
      for (const d of [lastDot, dot]) if (d.getAttribute("cx") != null) d.setAttribute('transform', `translate(${d.getAttribute('cx')},${d.getAttribute('cy')}) scale(${k},1) translate(${-d.getAttribute('cx')},${-d.getAttribute('cy')})`); };
    requestAnimationFrame(fix); window.addEventListener('resize', fix);
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const i = Math.max(0, Math.min(s.length - 1, Math.round(((e.clientX - r.left) / r.width * W - pad) / ((W - 2 * pad) / (s.length - 1)))));
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(s[i].value)); dot.style.display = ''; fix();
      vline.setAttribute('x1', x(i)); vline.setAttribute('x2', x(i)); vline.style.display = '';
      const cr = cardEl.getBoundingClientRect();
      tip.textContent = `Fri ${shortDay(s[i].date)} · ${fmt(s[i].value, m.format)}`;
      tip.style.left = `${r.left - cr.left + x(i) / W * r.width}px`; tip.style.top = `${r.top - cr.top + y(s[i].value) / H * r.height - 10}px`;
      tip.style.display = 'block';
    });
    svg.addEventListener('pointerleave', () => { dot.style.display = 'none'; vline.style.display = 'none'; tip.style.display = 'none'; });
    return svg;
  }
})();

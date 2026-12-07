// Renders data/snapshots.json (copied to public/snapshots.json by the Friday job): one tile per metric with the latest
// Friday value, the change since the previous Friday, and a 12-Friday trend line.
(async function () {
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

  let data;
  try { data = await (await fetch('snapshots.json', { cache: 'no-cache' })).json(); }
  catch { document.getElementById('asof').textContent = 'Numbers are not available right now.'; return; }

  document.getElementById('asof').textContent = data.latestFriday ? `Latest snapshot: Friday ${day(data.latestFriday)}` : '';
  const root = document.getElementById('programmes');

  for (const p of data.programmes || []) {
    const grid = $('div', { class: 'grid' });
    root.append($('h2', { text: p.name }), $('p', { class: 'blurb', text: p.blurb }), grid);
    for (const m of p.metrics) grid.append(tile(m, (data.metrics[m.id] || []).slice(-12)));
  }

  function tile(m, s) {
    const t = $('div', { class: 'tile' }, [$('div', { class: 'label', text: m.label })]);
    if (!s.length) { t.append($('div', { class: 'pending', text: 'Coming soon' }), $('div', { class: 'explain', text: m.explain })); return t; }
    const last = s[s.length - 1], prev = s[s.length - 2];
    t.append($('div', { class: 'value', text: fmt(last.value, m.format) }));
    if (prev && prev.value) {
      const pct = (last.value - prev.value) / Math.abs(prev.value) * 100;
      const dir = Math.abs(pct) < 0.05 ? 'flat' : pct > 0 ? 'up' : 'down';
      const arrow = dir === 'up' ? '▲' : dir === 'down' ? '▼' : '■';
      const word = dir === 'up' ? 'up' : dir === 'down' ? 'down' : 'no change';
      t.append($('div', { class: `delta ${dir}` }, [
        $('span', { class: 'arrow', 'aria-hidden': 'true', text: arrow + ' ' }),
        $('span', { class: 'pct', text: dir === 'flat' ? 'No change' : `${pct > 0 ? '+' : '−'}${Math.abs(pct).toFixed(1)}%` }),
        $('span', { class: 'ref', text: ` vs Fri ${shortDay(prev.date)} (${fmt(prev.value, m.format)})` }),
        $('span', { class: 'sr', style: 'position:absolute;left:-9999px', text: ` ${word}` }),
      ]));
    } else t.append($('div', { class: 'delta ref', text: `As of Fri ${shortDay(last.date)}` }));
    if (s.length > 1) t.append(spark(m, s, t));
    t.append($('div', { class: 'explain', text: m.explain }));
    t.append($('details', {}, [$('summary', { text: 'Weekly numbers' }),
      $('table', {}, s.slice().reverse().map((x) => $('tr', {}, [$('td', { text: `Fri ${day(x.date)}` }), $('td', { text: fmt(x.value, m.format) })])))]));
    return t;
  }

  function spark(m, s, tileEl) {
    const W = 220, H = 48, pad = 5, NS = 'http://www.w3.org/2000/svg';
    const vs = s.map((x) => x.value), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
    const x = (i) => pad + i * (W - 2 * pad) / (s.length - 1), y = (v) => H - pad - (v - lo) / span * (H - 2 * pad);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'spark'); svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${m.label}, last ${s.length} Fridays: ` + s.map((p) => `${shortDay(p.date)} ${fmt(p.value, m.format)}`).join('; '));
    const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; };
    el('polyline', { class: 'line', points: s.map((p, i) => `${x(i)},${y(p.value)}`).join(' '), 'vector-effect': 'non-scaling-stroke' });
    el('circle', { class: 'last', cx: x(s.length - 1), cy: y(vs[vs.length - 1]), r: 4 });
    const dot = el('circle', { class: 'hover-dot', r: 4, style: 'display:none' });
    const tip = $('div', { class: 'tip' }); tileEl.append(tip);
    el('rect', { class: 'hit', x: 0, y: 0, width: W, height: H });
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(s.length - 1, Math.round(((e.clientX - r.left) / r.width * W - pad) / ((W - 2 * pad) / (s.length - 1)))));
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(s[i].value)); dot.style.display = '';
      const tr = tileEl.getBoundingClientRect();
      tip.textContent = `Fri ${shortDay(s[i].date)}: ${fmt(s[i].value, m.format)}`;
      tip.style.left = `${r.left - tr.left + x(i) / W * r.width}px`; tip.style.top = `${r.top - tr.top + y(s[i].value) / H * r.height - 8}px`;
      tip.style.display = 'block';
    });
    svg.addEventListener('pointerleave', () => { dot.style.display = 'none'; tip.style.display = 'none'; });
    return svg;
  }
})();

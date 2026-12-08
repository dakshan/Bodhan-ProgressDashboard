// Goals & details page: the 2027 goals, the milestones that feed them, and the latest per programme.
// Reads details.json (built from the weekly programme review deck by deck/extract.py) and snapshots.json (live figures).
(async function () {
  const $ = (tag, attrs = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k === 'text' ? (n.textContent = v) : n.setAttribute(k, v);
    for (const k of [].concat(kids)) if (k != null) n.append(k);
    return n;
  };
  const day = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const shortDay = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const monthLabel = (ym) => new Date(ym + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  const num = (v) => Math.round(v).toLocaleString('en-IN');

  let d, snap = {};
  try { d = await (await fetch('details.json', { cache: 'no-cache' })).json(); }
  catch { document.getElementById('asof').textContent = 'Details are not available right now'; return; }
  try { snap = await (await fetch('snapshots.json', { cache: 'no-cache' })).json(); } catch { /* live figures optional */ }
  const latest = (id) => { const s = (snap.metrics || {})[id] || []; return s.length ? s[s.length - 1] : null; };
  document.getElementById('asof').textContent = d.updatedAsOf ? `Updated as of ${day(d.updatedAsOf)}` : 'Update date not found';

  const GOAL_NAMES = { teachers: 'Teachers trained', tutor: 'Tutor bot students', fln: 'FLN students', states: 'States' };
  const goalById = Object.fromEntries((d.goals || []).map((g) => [g.id, g]));
  const inits = d.initiatives || [];
  const rollout = (d.states || []).filter((s) => s.stage === 'rollout');
  const root = document.getElementById('details');

  // ---------- 1. the four goals ----------
  const cert = latest('certified-teachers'), active = latest('tutor-active-students');
  const progress = {
    teachers: cert && { value: cert.value, target: 1e6, text: `${num(cert.value)} certified so far`, sub: `as of Fri ${shortDay(cert.date)}` },
    states: rollout.length ? { value: rollout.length, target: 9, text: `${rollout.length} of 9 states rolling out`, sub: `${(d.states || []).length} states engaged in all` } : null,
  };
  const latestLine = {
    tutor: [active && `${num(active.value)} students used the tutor in the week to Fri ${shortDay(active.date)}`,
      d.tutorBot && d.tutorBot.items[0] && d.tutorBot.items[0].status].filter(Boolean),
    fln: ['No FLN update in this week’s review'],
  };
  const goalGrid = $('div', { class: 'goal-grid' });
  for (const g of d.goals || []) {
    const p = progress[g.id];
    const linked = inits.filter((i) => i.goals.includes(g.id));
    const card = $('a', { class: `goal-card goal-${g.id}`, href: `#goal-${g.id}` }, [
      $('div', { class: 'goal-value', text: g.value }), $('div', { class: 'goal-label', text: g.label }),
      $('p', { class: 'goal-detail', text: g.detail })]);
    if (p) {
      const pct = Math.min(100, p.value / p.target * 100);
      card.append($('div', { class: 'goal-progress' }, [
        $('div', { class: 'goal-progress-text' }, [$('strong', { text: p.text }), $('span', { text: `${pct < 1 ? pct.toFixed(1) : Math.round(pct)}%` })]),
        $('div', { class: 'meter light', role: 'img', 'aria-label': `${pct.toFixed(1)}% of the goal` }, $('span', { style: `width:${Math.max(pct, 0.8)}%` })),
        $('div', { class: 'goal-sub', text: p.sub })]));
    } else if (latestLine[g.id]) {
      card.append($('div', { class: 'goal-progress' }, latestLine[g.id].map((t) => $('div', { class: 'goal-sub strong', text: t }))));
    }
    card.append(pills(linked, true));
    goalGrid.append(card);
  }
  root.append(section('2027 goals', 'Where each goal stands', 'The four targets we have committed to, with live progress where it is measured.', goalGrid));

  // ---------- 2. milestones: timeline + how each one feeds the goals ----------
  root.append(section('Next milestones', 'How the next milestones build toward 2027',
    'Each initiative has a near-term milestone. The dots show which 2027 goals it moves forward.', [timeline(), matrix()]));

  // ---------- 3. one section per goal ----------
  for (const g of d.goals || []) root.append(goalSection(g));

  function section(eyebrow, title, lead, kids, id, beside) {
    return $('section', Object.assign({ class: 'dsection' }, id ? { id } : {}), [
      $('div', { class: 'eyebrow', text: eyebrow }),
      $('div', { class: 'dtitle-row' }, [$('h2', { class: 'dtitle', text: title }), beside || null]),
      lead ? $('p', { class: 'dlead', text: lead }) : null, ...[].concat(kids)]);
  }

  // Compact "fed by" pills: one per initiative milestone, full milestone on hover.
  function pills(linked, compact) {
    if (!linked.length) return null;
    return $('div', { class: `mpills${compact ? ' compact' : ''}`, 'aria-label': 'Milestones feeding this goal' },
      linked.map((i) => $('span', { class: 'mpill', title: `${i.name}, due ${i.dueLabel}: ${i.milestone}` },
        [$('span', { class: 'mpill-name', text: i.short || i.name }), $('span', { class: 'mpill-due', text: i.dueLabel })])));
  }

  function timeline() {
    const start = (d.updatedAsOf || '2026-12-01').slice(0, 7), end = '2027-12';
    const m = (ym) => { const [y, mo] = ym.split('-').map(Number); return y * 12 + mo - 1; };
    const span = m(end) - m(start) || 1, x = (ym) => Math.max(0, Math.min(100, (m(ym) - m(start)) / span * 100));
    const track = $('div', { class: 'tl-track' });
    for (let k = m(start); k <= m(end); k++) {
      const ym = `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`;
      if (k % 3 === 0 || k === m(start)) track.append($('div', { class: 'tl-tick', style: `left:${x(ym)}%` }, $('span', { text: monthLabel(ym) })));
    }
    const groups = {};
    for (const i of inits) if (i.due) (groups[i.due] = groups[i.due] || []).push(i);
    track.append($('div', { class: 'tl-mark now', style: `left:${x(start)}%` }, [$('div', { class: 'tl-dot' }), $('div', { class: 'tl-label', text: `Today` })]));
    for (const [ym, list] of Object.entries(groups)) {
      track.append($('div', { class: 'tl-mark', style: `left:${x(ym)}%` }, [$('div', { class: 'tl-dot' }),
        $('div', { class: 'tl-label' }, [$('strong', { text: monthLabel(ym) }), ...list.map((i) => $('div', { text: i.name }))])]));
    }
    track.append($('div', { class: 'tl-mark tl-end', style: `left:100%` }, [$('div', { class: 'tl-dot' }), $('div', { class: 'tl-label' }, [$('strong', { text: 'Dec 2027' }), $('div', { text: '2027 goals' })])]));
    return $('div', { class: 'card tl-card' }, [$('div', { class: 'tl-fill', style: `width:0` }), track]);
  }

  function matrix() {
    const ids = (d.goals || []).map((g) => g.id);
    const head = $('tr', {}, [$('th', { text: 'Initiative and next milestone' }), ...ids.map((id) => $('th', { class: 'mcol', text: GOAL_NAMES[id] }))]);
    const rows = inits.map((i) => $('tr', {}, [
      $('td', { class: 'mname' }, [$('div', { class: 'mhead' }, [$('strong', { text: i.name }), $('span', { class: 'due', text: `Due ${i.dueLabel}` })]),
        $('div', { class: 'mmilestone', text: i.milestone }), i.how ? $('div', { class: 'mhow', text: i.how }) : null]),
      ...ids.map((id) => $('td', { class: 'mcol' }, i.goals.includes(id)
        ? $('span', { class: 'mdot', role: 'img', 'aria-label': `Moves ${GOAL_NAMES[id]}` }) : $('span', { class: 'mnone', 'aria-label': 'Not linked', text: '–' })))]));
    return $('div', { class: 'card mcard' }, $('div', { class: 'mscroll' }, $('table', { class: 'matrix' }, [$('thead', {}, head), $('tbody', {}, rows)])));
  }

  function goalSection(g) {
    const linked = inits.filter((i) => i.goals.includes(g.id));
    const kids = [];
    if (g.id === 'teachers' && d.aiLiteracy) kids.push(aiLiteracy(d.aiLiteracy));
    if (g.id === 'states' && (d.states || []).length) kids.push(statePipeline(d.states));
    if (g.id === 'tutor') kids.push(tutor());
    if (g.id === 'fln') kids.push($('div', { class: 'card empty-card' }, [$('strong', { text: 'No FLN programme update this week' }),
      $('p', { text: 'The FLN goal is supported by the shared platform (DPI) and research milestones shown beside the heading.' })]));
    return section(`Goal · ${g.value} ${g.label.toLowerCase()}`, sectionTitle(g), g.detail, kids, `goal-${g.id}`, pills(linked));
  }
  function sectionTitle(g) {
    return { teachers: 'AI Literacy for Teachers', tutor: 'Tutor Bot and Bodhan Classrooms', fln: 'Foundational Literacy & Numeracy', states: 'State partnerships' }[g.id] || g.label;
  }

  function aiLiteracy(a) {
    const target = a.kpis.find((k) => /target/i.test(k.label)), plan = a.kpis.find((k) => /plan/i.test(k.label));
    const parse = (v) => { const m = /([\d.]+)\s*([KkLM]?)/.exec(v || ''); if (!m) return null; return Number(m[1]) * ({ K: 1e3, k: 1e3, L: 1e5, M: 1e6 }[m[2]] || 1); };
    const t = parse(target && target.value), p = parse(plan && plan.value), c = cert && cert.value;
    const kids = [$('p', { class: 'card-headline', text: a.headline })];
    if (t && p) {
      const seg = (v, cls, label) => $('span', { class: `seg ${cls}`, style: `width:${Math.min(100, v / t * 100)}%`, title: label });
      kids.push($('div', { class: 'stack', role: 'img', 'aria-label': `Toward ${num(t)} teachers by 31 Dec: ${c ? num(c) + ' certified, ' : ''}${num(p)} in the rollout plan` }, [
        c ? seg(c, 'done', `${num(c)} certified`) : null, seg(Math.max(0, p - (c || 0)), 'plan', `${num(p)} in plan`)]),
        $('div', { class: 'stack-legend' }, [c ? $('span', {}, [$('i', { class: 'done' }), `${num(c)} certified (live)`]) : null,
          $('span', {}, [$('i', { class: 'plan' }), `${plan.value} in the rollout plan`]), $('span', {}, [$('i', { class: 'rest' }), `${target.value} target by 31 Dec`])]));
    }
    kids.push($('div', { class: 'kpi-row' }, a.kpis.map((k) => $('div', { class: 'kpi' }, [$('div', { class: 'kpi-value', text: k.value }),
      $('div', { class: 'kpi-label', text: k.label }), k.note ? $('div', { class: 'kpi-note', text: k.note }) : null]))));
    kids.push($('div', { class: 'items' }, a.items.map((i) => $('div', { class: 'item' }, [$('strong', { text: i.title }), $('span', { text: i.body })]))));
    return $('div', { class: 'card' }, kids);
  }

  function statePipeline(states) {
    const stages = [];
    for (const s of states) { let st = stages.find((x) => x.stage === s.stage); if (!st) stages.push(st = { stage: s.stage, label: s.stageLabel, list: [] }); st.list.push(s); }
    const cols = $('div', { class: 'pipeline' }, stages.map((st, i) => $('div', { class: `pcol p${i}` }, [
      $('div', { class: 'phead' }, [$('span', { text: st.label }), $('b', { text: String(st.list.length) })]),
      ...st.list.map((s) => $('div', { class: 'pstate', text: s.name }))])));
    return $('div', { class: 'card' }, [
      $('p', { class: 'card-headline', text: `${states.length} states engaged · ${rollout.length} rolling out · goal: 9 states` }),
      $('div', { class: 'pipe-note', text: 'Most advanced stage on the left' }), cols]);
  }

  function tutor() {
    const kids = [];
    const items = (d.tutorBot && d.tutorBot.items) || [];
    const ap = inits.find((i) => i.id === 'tutorbot');
    kids.push($('div', { class: 'card' }, [$('div', { class: 'sub-title', text: 'Tutor Bot in Andhra Pradesh' }),
      ...items.map((i) => $('div', { class: 'items' }, [$('div', { class: 'item' }, [$('strong', { text: 'Pilot' }), $('span', { text: i.goal })]),
        $('div', { class: 'item' }, [$('strong', { text: 'Now' }), $('span', { text: i.status })])])),
      ap ? $('div', { class: 'items' }, $('div', { class: 'item' }, [$('strong', { text: `By ${ap.dueLabel}` }), $('span', { text: ap.milestone })])) : null,
      active ? $('div', { class: 'items' }, $('div', { class: 'item' }, [$('strong', { text: 'Live usage' }), $('span', { text: `${num(active.value)} students active in the week to Fri ${shortDay(active.date)} (see the weekly report)` })])) : null]));
    if (d.classrooms) kids.push($('div', { class: 'card' }, [$('div', { class: 'sub-title', text: 'Bodhan Classrooms' }),
      $('p', { class: 'card-headline', text: d.classrooms.headline }),
      $('div', { class: 'items' }, d.classrooms.items.map((i) => $('div', { class: 'item' }, [$('strong', { text: i.title }), $('span', { text: i.body })])))]));
    return $('div', { class: 'two-col' }, kids);
  }
})();

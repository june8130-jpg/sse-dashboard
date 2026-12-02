(function () {
  const COLORS = ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--c7', '--c8'].map((v) => 'var(' + v + ')');
  const state = {q: '', region: '', kw: '', type: '', hide: false};
  let EVENTS = [], BRIEFS = [];
  const $ = (id) => document.getElementById(id);
  const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Seoul'}).format(new Date());
  const plus = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  const fmt = (d) => { if (!d) return ''; const t = new Date(d + 'T00:00:00Z'); return (t.getUTCMonth() + 1) + '/' + t.getUTCDate() + '(' + '일월화수목금토'[t.getUTCDay()] + ')'; };
  const safe = (u) => (typeof u === 'string' && /^https?:\/\//.test(u) ? u : null);
  const clean = (s) => (s == null ? '' : String(s).replace(/\\([\\~\[\]*_`#>|-])/g, '$1'));
  const link = (text, url) => { const h = safe(url); const a = document.createElement(h ? 'a' : 'span'); if (h) { a.href = h; a.target = '_blank'; a.rel = 'noopener'; } a.textContent = text; return a; };
  const last = (r) => r.end || r.start || r.deadline;
  const live = () => { const t = today(); return EVENTS.filter((r) => !last(r) || last(r) >= t); };

  function normalizeEvents(raw) {
    return raw.filter((r) => r['상태'] !== '종료' && r['상태'] !== '취소').map((r) => {
      let kw = [];
      try { kw = JSON.parse(r['키워드'] || '[]'); } catch (e) { kw = []; }
      return {
        name: clean(r['행사명']), start: r['date:일정:start'] || null, end: r['date:일정:end'] || null,
        deadline: r['date:신청 마감일:start'] || null, region: r['지역'] || null, type: r['행사 유형'] || null,
        kw, mode: r['진행 방식'] || '', host: clean(r['주최·주관']), place: clean(r['장소 상세']),
        target: clean(r['참가 대상']), status: r['상태'] || '', link: r['원문 링크'] || null, memo: clean(r['메모']),
        checked: r['date:최종 확인일:start'] || null,
        registered: r['등록일'] ? new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Seoul'}).format(new Date(r['등록일'])) : null
      };
    });
  }
  function normalizeBriefs(raw) {
    return raw.filter((r) => r['상태'] === '발행').map((r) => ({
      no: r['호수'], title: clean(r['제목']), date: r['date:발행일:start'], from: r['date:대상 기간:start'], to: r['date:대상 기간:end'],
      points: clean(r['핵심 요약']).split(/<br\s*\/?>|\n/).map((x) => x.trim()).filter(Boolean),
      page: 'briefings/' + String(r['호수']).padStart(2, '0') + '.html'
    })).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function tipFor(el) { const t = document.createElement('div'); t.className = 'tip'; t.hidden = true; el.append(t); return t; }
  function moveTip(tip, el, ev) {
    const box = el.getBoundingClientRect(); tip.hidden = false;
    tip.style.left = Math.min(Math.max(4, ev.clientX - box.left + 12), Math.max(4, box.width - tip.offsetWidth - 4)) + 'px';
    tip.style.top = Math.max(0, ev.clientY - box.top - tip.offsetHeight - 8) + 'px';
  }

  function renderHeader() {
    const t = today(), L = live();
    const soon7 = L.filter((r) => r.deadline && r.deadline >= t && r.deadline <= plus(t, 7)).length;
    const soon3 = L.filter((r) => r.deadline && r.deadline >= t && r.deadline <= plus(t, 3)).length;
    const lastCheck = EVENTS.map((r) => r.checked).filter(Boolean).sort().pop();
    $('asof').textContent = '기준 ' + fmt(t) + (lastCheck ? ' · 마지막 수집 ' + fmt(lastCheck) : '');
    $('l-up').textContent = L.length; $('l-soon').textContent = soon7;
    const reg = byRegion(); $('l-region').textContent = reg.length ? '지역별로는 ' + reg[0][0] + '이(가) ' + reg[0][1] + '건으로 가장 많습니다.' : '';
    $('k-up').textContent = L.length; $('k-soon').textContent = soon7;
    $('k-soon-chip').className = 'chip' + (soon3 ? ' warn' : ''); $('k-soon-chip').textContent = soon3 ? '3일 안 ' + soon3 + '건' : '3일 안 마감 없음';
    const d7 = plus(t, -6), d14 = plus(t, -13);
    const n7 = EVENTS.filter((r) => r.registered && r.registered >= d7).length;
    const p7 = EVENTS.filter((r) => r.registered && r.registered >= d14 && r.registered < d7).length;
    const first = EVENTS.map((r) => r.registered).filter(Boolean).sort()[0] || t;
    const nd = days(first, t) + 1;
    $('k-new').textContent = n7;
    const chip = $('k-new-chip');
    if (nd < 14) { chip.className = 'chip'; chip.textContent = '지난주 비교는 집계 중 (' + nd + '일째)'; }
    else { const diff = n7 - p7; chip.className = 'chip' + (diff > 0 ? ' up' : diff < 0 ? ' down' : ''); chip.textContent = (diff > 0 ? '+' : '') + diff + '건 · 지난주 ' + p7 + '건'; }
    $('k-accel').textContent = L.filter((r) => r.kw.includes('액셀러레이터') || r.kw.includes('데모데이')).length;
    $('k-check').textContent = L.filter((r) => r.status === '확인 필요').length;
    $('count').textContent = '행사 ' + EVENTS.length + '건 수록.';
  }

  function renderBrief() {
    const b = BRIEFS[0];
    $('b-title').replaceChildren(); $('b-points').replaceChildren(); $('b-archive').replaceChildren();
    if (!b) { $('b-title').textContent = '아직 발행된 브리핑이 없습니다.'; $('b-meta').textContent = '—'; return; }
    $('b-meta').textContent = fmt(b.date) + ' 발행 · 대상 ' + fmt(b.from) + '~' + fmt(b.to);
    const a = document.createElement('a'); a.href = b.page; a.textContent = b.title + ' 전문 보기'; $('b-title').append(a);
    b.points.forEach((p) => { const li = document.createElement('li'); li.textContent = p; $('b-points').append(li); });
    const past = BRIEFS.slice(1, 6);
    if (!past.length) { const li = document.createElement('li'); li.className = 'note'; li.textContent = '지난 호가 쌓이면 여기에 나옵니다.'; $('b-archive').append(li); }
    past.forEach((p) => { const li = document.createElement('li'); const x = document.createElement('a'); x.href = p.page; x.textContent = p.title; li.append(x); $('b-archive').append(li); });
  }

  function renderTimeline() {
    const el = $('timeline'); el.replaceChildren();
    const t = today();
    const rows = d3.range(28).map((i) => { const d = plus(t, i); return {d, s: EVENTS.filter((r) => r.start === d), m: EVENTS.filter((r) => r.deadline === d)}; });
    const width = Math.max(260, el.clientWidth), height = 220, m = {top: 12, right: 8, bottom: 30, left: 26};
    const x = d3.scaleBand().domain(rows.map((r) => r.d)).range([m.left, width - m.right]).padding(0.25);
    const ymax = Math.max(2, d3.max(rows, (r) => Math.max(r.s.length, r.m.length)));
    const y = d3.scaleLinear().domain([0, ymax]).nice().range([height - m.bottom, m.top]);
    const svg = d3.select(el).append('svg').attr('viewBox', [0, 0, width, height]).attr('height', height).attr('role', 'img')
      .attr('aria-label', '앞으로 4주 일별 일정. 시작 행사 ' + d3.sum(rows, (r) => r.s.length) + '건, 신청 마감 ' + d3.sum(rows, (r) => r.m.length) + '건');
    svg.append('g').attr('transform', 'translate(' + m.left + ',0)').call(d3.axisLeft(y).ticks(Math.min(ymax, 4)).tickFormat(d3.format('d')).tickSize(-(width - m.left - m.right))).call((g) => g.select('.domain').remove());
    const step = width < 480 ? 7 : width < 760 ? 3 : 2;
    svg.append('g').attr('transform', 'translate(0,' + (height - m.bottom) + ')').call(d3.axisBottom(x).tickValues(rows.filter((r, i) => i % step === 0).map((r) => r.d)).tickFormat((d) => { const q = new Date(d + 'T00:00:00Z'); return (q.getUTCMonth() + 1) + '/' + q.getUTCDate(); }).tickSizeOuter(0));
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.d)).attr('width', x.bandwidth()).attr('rx', 2).attr('y', (r) => y(r.s.length)).attr('height', (r) => y(0) - y(r.s.length)).style('fill', COLORS[0]);
    svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.d) + x.bandwidth() / 2).y((r) => y(r.m.length))).style('fill', 'none').style('stroke', 'var(--warn)').style('stroke-width', 2);
    svg.append('g').selectAll('circle').data(rows.filter((r) => r.m.length)).join('circle').attr('cx', (r) => x(r.d) + x.bandwidth() / 2).attr('cy', (r) => y(r.m.length)).attr('r', 3.5).style('fill', 'var(--warn)');
    const tip = tipFor(el);
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.d) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('y', m.top).attr('height', height - m.top - m.bottom).style('fill', 'transparent')
      .on('mousemove', (e, r) => {
        tip.replaceChildren(); const h = document.createElement('b'); h.textContent = fmt(r.d); tip.append(h);
        const add = (lbl, list) => { if (!list.length) return; const p = document.createElement('div'); p.textContent = lbl + ' ' + list.length + '건: ' + list.slice(0, 3).map((z) => z.name).join(', ') + (list.length > 3 ? ' 외' : ''); tip.append(p); };
        add('시작', r.s); add('마감', r.m);
        if (!r.s.length && !r.m.length) { const p = document.createElement('div'); p.textContent = '일정 없음'; tip.append(p); }
        moveTip(tip, el, e);
      }).on('mouseleave', () => { tip.hidden = true; });
    const busiest = rows.slice().sort((a, b) => (b.s.length + b.m.length) - (a.s.length + a.m.length))[0];
    $('timeline-note').textContent = '4주 동안 시작하는 행사 ' + d3.sum(rows, (r) => r.s.length) + '건' + (busiest && (busiest.s.length + busiest.m.length) ? ' · 가장 바쁜 날은 ' + fmt(busiest.d) + '(시작 ' + busiest.s.length + ', 마감 ' + busiest.m.length + ')' : '') + '. 일정이 없는 모집 공고는 마감일만 선으로 보입니다.';
  }

  function kwTop() {
    const c = new Map(); live().forEach((r) => r.kw.forEach((k) => c.set(k, (c.get(k) || 0) + 1)));
    const all = Array.from(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
    const top = all.slice(0, 7).map(([k, n]) => ({k, n})); const rest = all.slice(7);
    if (rest.length) top.push({k: '기타', n: d3.sum(rest, (r) => r[1]), rest: rest.map((r) => r[0])});
    return top.map((d, i) => Object.assign(d, {color: COLORS[i % COLORS.length]}));
  }
  function pickKw(k) { if (k === '기타') return; state.kw = state.kw === k ? '' : k; $('f-kw').value = state.kw; redraw(); }
  function renderDonut() {
    const el = $('donut'); el.replaceChildren(); $('klist').replaceChildren();
    const data = kwTop(); if (!data.length) { el.textContent = '키워드가 붙은 행사가 없습니다.'; return; }
    const total = d3.sum(data, (d) => d.n), size = 168, r = size / 2;
    const svg = d3.select(el).append('svg').attr('viewBox', [-r, -r, size, size]).attr('role', 'img').attr('aria-label', '키워드별 비중: ' + data.map((d) => d.k + ' ' + d.n + '건').join(', '));
    const tip = tipFor(el);
    svg.selectAll('path').data(d3.pie().sort(null).value((d) => d.n)(data)).join('path').attr('d', d3.arc().innerRadius(r * 0.6).outerRadius(r - 2).padAngle(0.012))
      .style('fill', (a) => a.data.color).style('opacity', (a) => (!state.kw || state.kw === a.data.k) ? 1 : 0.3).style('cursor', 'pointer')
      .on('mousemove', (e, a) => { tip.textContent = a.data.k + ' ' + a.data.n + '건 (' + Math.round(a.data.n / total * 100) + '%)'; moveTip(tip, el, e); })
      .on('mouseleave', () => { tip.hidden = true; }).on('click', (e, a) => pickKw(a.data.k));
    svg.append('text').attr('text-anchor', 'middle').attr('dy', '-0.1em').attr('class', 'val').style('font-size', '22px').style('font-family', 'var(--font-display)').text(total);
    svg.append('text').attr('text-anchor', 'middle').attr('dy', '1.4em').text('키워드 태그');
    data.forEach((d) => {
      const li = document.createElement('li'); li.tabIndex = 0; li.style.opacity = (!state.kw || state.kw === d.k) ? '1' : '0.45';
      const sw = document.createElement('i'); sw.className = 'sw'; sw.style.background = d.color;
      const nm = document.createElement('span'); nm.textContent = d.k; if (d.rest) nm.title = d.rest.join(', ');
      const n = document.createElement('span'); n.className = 'n'; n.textContent = d.n + '건 · ' + Math.round(d.n / total * 100) + '%';
      li.append(sw, nm, n); li.onclick = () => pickKw(d.k); li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickKw(d.k); } };
      $('klist').append(li);
    });
    $('kw-note').textContent = data[0].k + '이(가) 전체 키워드 태그의 ' + Math.round(data[0].n / total * 100) + '%로 가장 많습니다. 행사 하나에 키워드가 여럿 붙을 수 있어 합계가 행사 수보다 큽니다. 항목을 누르면 표가 그 키워드로 좁혀집니다.';
  }

  function renderSoon() {
    const ul = $('soon'); ul.replaceChildren(); const t = today();
    const list = EVENTS.filter((r) => r.deadline && r.deadline >= t && days(t, r.deadline) <= 14).sort((a, b) => a.deadline.localeCompare(b.deadline));
    if (!list.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = '14일 안에 마감되는 행사가 없습니다.'; ul.append(li); return; }
    list.forEach((r) => {
      const li = document.createElement('li'); const n = days(t, r.deadline);
      const b = document.createElement('span'); b.className = 'dday' + (n <= 2 ? ' urgent' : n <= 7 ? ' near' : ''); b.textContent = n === 0 ? '오늘' : 'D-' + n;
      const body = document.createElement('span'); const meta = document.createElement('span'); meta.className = 'meta';
      meta.textContent = [r.region, fmt(r.deadline) + ' 마감', r.host].filter(Boolean).join(' · ');
      body.append(link(r.name, r.link), meta); li.append(b, body); ul.append(li);
    });
  }

  function byRegion() { const c = new Map(); live().forEach((r) => { const k = r.region || '미정'; c.set(k, (c.get(k) || 0) + 1); }); return Array.from(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')); }
  function renderRegions() {
    const el = $('regions'); el.replaceChildren(); const rows = byRegion();
    const sel = $('f-region'); const cur = state.region;
    sel.replaceChildren(new Option('전체 지역', ''), ...rows.map(([k, n]) => new Option(k + ' (' + n + ')', k))); sel.value = cur;
    const width = Math.max(240, el.clientWidth), barH = 20, gap = 7, height = rows.length * (barH + gap);
    const svg = d3.select(el).append('svg').attr('viewBox', [0, 0, width, height]).attr('height', height).attr('role', 'img').attr('aria-label', '지역별 행사 수: ' + rows.map((r) => r[0] + ' ' + r[1] + '건').join(', '));
    const tmp = svg.append('g').selectAll('text').data(rows).join('text').text((r) => r[0]);
    let left = 0; tmp.each(function () { left = Math.max(left, this.getComputedTextLength()); }); tmp.remove(); left = Math.ceil(left) + 10;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r[1]) || 1]).range([0, Math.max(40, width - left - 30)]);
    const tip = tipFor(el);
    const g = svg.selectAll('g.r').data(rows).join('g').attr('class', 'r').attr('transform', (r, i) => 'translate(0,' + i * (barH + gap) + ')');
    g.append('text').attr('x', left - 10).attr('y', barH / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r[0]);
    g.append('rect').attr('x', left).attr('height', barH).attr('rx', 3).attr('width', (r) => Math.max(2, x(r[1])))
      .style('fill', (r) => (!state.region || state.region === r[0]) ? COLORS[0] : 'var(--muted-bar)').style('cursor', 'pointer')
      .on('mousemove', (e, r) => { tip.textContent = r[0] + ' ' + r[1] + '건 · 누르면 표 거르기'; moveTip(tip, el, e); }).on('mouseleave', () => { tip.hidden = true; })
      .on('click', (e, r) => { state.region = state.region === r[0] ? '' : r[0]; redraw(); });
    g.append('text').attr('class', 'val').attr('x', (r) => left + Math.max(2, x(r[1])) + 6).attr('y', barH / 2).attr('dy', '0.35em').text((r) => r[1]);
  }

  function renderTable() {
    const tb = $('rows'); tb.replaceChildren(); const t = today(); const q = state.q.toLowerCase();
    const rows = live().filter((r) => !state.region || r.region === state.region).filter((r) => !state.kw || r.kw.includes(state.kw))
      .filter((r) => !state.type || r.type === state.type).filter((r) => !state.hide || r.status !== '확인 필요')
      .filter((r) => !q || [r.name, r.host, r.place, r.target].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (a.start || a.deadline || '9999').localeCompare(b.start || b.deadline || '9999'));
    const on = [state.region, state.kw, state.type, state.q ? '"' + state.q + '"' : '', state.hide ? '확인 필요 제외' : ''].filter(Boolean);
    $('shown').textContent = '예정 행사 ' + rows.length + '건' + (on.length ? ' · 필터: ' + on.join(', ') : '');
    if (!rows.length) { tb.innerHTML = '<tr><td colspan="6" class="empty">조건에 맞는 행사가 없습니다. 필터를 바꿔 보세요.</td></tr>'; return; }
    rows.forEach((r) => {
      const tr = document.createElement('tr');
      const td = (cls) => { const c = document.createElement('td'); if (cls) c.className = cls; tr.append(c); return c; };
      td('date').textContent = r.start ? (r.end && r.end !== r.start ? fmt(r.start) + '~' + fmt(r.end) : fmt(r.start)) : '상시·모집';
      const n = td('name'); const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = [r.host, r.place, r.mode, r.target].filter(Boolean).join(' · ');
      n.append(link(r.name, r.link), meta);
      if (r.kw.length) { const tags = document.createElement('span'); tags.className = 'meta'; r.kw.forEach((k) => { const s = document.createElement('span'); s.className = 'tag'; s.textContent = '#' + k; tags.append(s); }); n.append(tags); }
      if (r.memo) { const mm = document.createElement('span'); mm.className = 'meta'; mm.textContent = r.memo; n.append(mm); }
      td().textContent = r.region || ''; td().textContent = r.type || '';
      const dl = td('date');
      if (r.deadline) { const d = days(t, r.deadline); dl.textContent = fmt(r.deadline) + (d >= 0 && d <= 14 ? (d === 0 ? ' · 오늘' : ' · D-' + d) : d < 0 ? ' · 마감' : ''); } else dl.textContent = '—';
      const p = document.createElement('span'); p.className = 'pill' + (r.status === '신청 중' ? ' open' : r.status === '마감 임박' ? ' soon' : r.status === '확인 필요' ? ' check' : ''); p.textContent = r.status; td().append(p);
      tb.append(tr);
    });
  }

  function redraw() { renderTable(); renderRegions(); renderDonut(); }
  function renderAll() { renderHeader(); renderBrief(); renderTimeline(); renderSoon(); redraw(); }

  $('f-q').addEventListener('input', (e) => { state.q = e.target.value.trim(); renderTable(); });
  $('f-region').addEventListener('change', (e) => { state.region = e.target.value; redraw(); });
  $('f-kw').addEventListener('change', (e) => { state.kw = e.target.value; redraw(); });
  $('f-type').addEventListener('change', (e) => { state.type = e.target.value; renderTable(); });
  $('f-hide').addEventListener('change', (e) => { state.hide = e.target.checked; renderTable(); });
  $('f-reset').addEventListener('click', () => { Object.assign(state, {q: '', region: '', kw: '', type: '', hide: false}); $('f-q').value = ''; $('f-kw').value = ''; $('f-type').value = ''; $('f-hide').checked = false; redraw(); });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { renderTimeline(); renderRegions(); renderDonut(); }, 150); });

  Promise.all([fetch('data/events.json', {cache: 'no-cache'}).then((r) => r.json()), fetch('data/briefings.json', {cache: 'no-cache'}).then((r) => r.json())])
    .then(([ev, br]) => { EVENTS = normalizeEvents(ev); BRIEFS = normalizeBriefs(br); renderAll(); })
    .catch(() => { $('rows').innerHTML = '<tr><td colspan="6" class="empty">데이터를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.</td></tr>'; $('asof').textContent = '데이터 불러오기 실패'; });
})();

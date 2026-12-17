/* Minha Dieta — app pessoal, sem servidor. Os dados ficam no localStorage do aparelho. */
(function () {
  'use strict';

  /* ================= Utilidades ================= */
  const STORE_KEY = 'minha-dieta:v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
  const num = (v) => {
    if (v === null || v === undefined) return null;
    const s = String(v).trim().replace(',', '.');
    if (s === '') return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DOW_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const UNITS = ['g', 'ml', 'un', 'col. chá', 'col. sopa', 'fatia', 'xícara', ''];
  const PORTIONS = [[0.5, '½'], [0.75, '¾'], [1, '1×'], [1.25, '1¼'], [1.5, '1½'], [2, '2×']];

  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  const todayISO = () => toISO(new Date());
  const weekStartISO = (iso) => { const d = fromISO(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return toISO(d); };
  const shortDate = (iso) => { const d = fromISO(iso); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const daysBetween = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 86400000);

  const ICONS = {
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    up: '<path d="m18 15-6-6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    edit: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    dumbbell: '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"/>',
    swap: '<path d="M7 16V4M3 8l4-4 4 4M17 8v12M21 16l-4 4-4-4"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'
  };
  const ic = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  /* ================= Estado ================= */
  function freshState() {
    const p = clone(window.DEFAULT_PLAN);
    return { version: 1, settings: p.settings, dayTypes: p.dayTypes, meals: p.meals, logs: {}, weights: [], shopping: { counts: {}, checked: {}, custom: [] } };
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return migrate(JSON.parse(raw));
    } catch (e) { console.warn('Falha ao ler dados salvos', e); }
    return freshState();
  }
  function migrate(s) {
    const f = freshState();
    Object.keys(f).forEach((k) => { if (s[k] === undefined) s[k] = f[k]; });
    Object.keys(f.settings).forEach((k) => { if (s.settings[k] === undefined) s.settings[k] = f.settings[k]; });
    if (!s.shopping.custom) s.shopping.custom = [];
    return s;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('Não foi possível salvar no aparelho.'); }
  }
  function snapshot() {
    const s = JSON.stringify(state);
    return () => { state = JSON.parse(s); save(); render(); };
  }

  let state = load();
  const ui = { view: 'hoje', date: todayISO(), open: new Set(), shopPlanOpen: false };

  /* ================= Regras do plano ================= */
  const optMid = (o) => {
    const a = num(o.kcalMin), b = num(o.kcalMax);
    if (a == null && b == null) return 0;
    if (a == null) return b;
    if (b == null) return a;
    return Math.round((a + b) / 2);
  };
  const optRange = (o) => {
    const a = num(o.kcalMin), b = num(o.kcalMax);
    if (a == null && b == null) return '— kcal';
    if (a == null || b == null || a === b) return `${fmt(a ?? b)} kcal`;
    return `${fmt(a)}–${fmt(b)} kcal`;
  };
  const dayType = (id) => state.dayTypes.find((d) => d.id === id) || state.dayTypes[0];
  const dayTypeOf = (iso) => {
    const ov = state.logs[iso] && state.logs[iso].dayType;
    if (ov && state.dayTypes.some((d) => d.id === ov)) return ov;
    return state.settings.weekdayMap[fromISO(iso).getDay()] || (state.dayTypes[0] && state.dayTypes[0].id);
  };
  const mealsFor = (dt) => state.meals.filter((m) => !m.days || m.days.includes(dt));
  const mealById = (id) => state.meals.find((m) => m.id === id);
  const getLog = (iso, create) => {
    if (!state.logs[iso] && create) state.logs[iso] = { entries: [] };
    // Guarda a meta vigente no dia, para o relatório não mudar quando a meta for ajustada depois.
    if (create && state.logs[iso].meta == null) state.logs[iso].meta = num(state.settings.metaKcal) || 0;
    return state.logs[iso] || null;
  };
  const dayTotals = (iso) => {
    const log = state.logs[iso];
    const t = { kcal: 0, prot: 0, hasProt: false, entries: 0 };
    if (!log) return t;
    log.entries.forEach((e) => {
      t.kcal += e.kcal || 0;
      if (e.prot != null) { t.prot += e.prot; t.hasProt = true; }
      t.entries++;
    });
    return t;
  };
  const itemLabel = (it) => {
    if (it.qty == null || it.qty === '') return it.name;
    const q = it.qty === 0.5 ? '½' : fmt(it.qty, 2);
    if (it.unit === 'un') return `${q}× ${it.name.toLowerCase()}`;
    return `${q}${it.unit && it.unit.length <= 2 ? '' : ' '}${it.unit || ''} de ${it.name.toLowerCase()}`;
  };
  const itemsSummary = (items) => (items || []).filter((i) => i.name).map(itemLabel).join(' · ');
  const entryCalc = (opt, portion, off) => {
    let k = optMid(opt);
    (opt.items || []).forEach((it, i) => { if (it.optional && off.includes(i)) k -= num(it.kcal) || 0; });
    const p = num(opt.prot);
    return { kcal: Math.max(0, Math.round(k * portion)), prot: p == null ? null : Math.round(p * portion) };
  };
  const portionLabel = (p) => { const f = PORTIONS.find((x) => x[0] === p); return f ? f[1] : `${fmt(p, 2)}×`; };
  const sumTargets = () => state.meals.reduce((a, m) => a + (num(m.target) || 0), 0);
  const allIngredientNames = () => {
    const set = new Set();
    state.meals.forEach((m) => m.options.forEach((o) => (o.items || []).forEach((i) => i.name && set.add(i.name))));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  };

  /* ================= Roteamento ================= */
  const TITLES = { hoje: 'Hoje', plano: 'Meu plano', peso: 'Peso e consistência', compras: 'Lista de compras' };
  function readHash() {
    const v = location.hash.replace('#/', '') || 'hoje';
    ui.view = TITLES[v] ? v : 'hoje';
  }
  window.addEventListener('hashchange', () => { readHash(); render(); window.scrollTo(0, 0); });

  function render() {
    $$('[data-nav]').forEach((a) => {
      const on = a.dataset.nav === ui.view;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('#page-title').textContent = TITLES[ui.view];
    document.title = `${TITLES[ui.view]} · Minha Dieta`;
    const views = { hoje: viewToday, plano: viewPlan, peso: viewWeight, compras: viewShop };
    $('#view').innerHTML = views[ui.view]();
  }

  /* ================= Tela: Hoje ================= */
  function viewToday() {
    const iso = ui.date;
    const d = fromISO(iso);
    const isToday = iso === todayISO();
    const dt = dayType(dayTypeOf(iso));
    const overridden = !!(state.logs[iso] && state.logs[iso].dayType);
    const meals = mealsFor(dt.id);
    const log = state.logs[iso];
    const entries = log ? log.entries : [];
    const tot = dayTotals(iso);
    const meta = num(state.settings.metaKcal) || 0;
    const pct = meta ? tot.kcal / meta : 0;
    const doneMeals = meals.filter((m) => entries.some((e) => e.mealId === m.id)).length;
    const remaining = meta - tot.kcal;

    // Anel de progresso
    const R = 52, C = 2 * Math.PI * R;
    const off = C * (1 - clamp(pct, 0, 1));
    const ringCls = pct > 1.1 ? 'is-over' : pct >= 0.97 ? 'is-done' : '';

    // Semana
    const ws = weekStartISO(iso);
    let week = '';
    for (let i = 0; i < 7; i++) {
      const di = addDays(ws, i);
      const t = dayTotals(di);
      const p = meta ? clamp(t.kcal / meta, 0, 1) : 0;
      const dd = fromISO(di);
      week += `<button type="button" data-action="date-set" data-date="${di}" class="${di === iso ? 'is-sel' : ''} ${di === todayISO() ? 'is-today' : ''}" aria-label="${DOW_LONG[dd.getDay()]}, ${shortDate(di)}">
        ${DOW[dd.getDay()]}<b>${dd.getDate()}</b><span class="bar"><i style="width:${Math.round(p * 100)}%"></i></span></button>`;
    }

    // Linha do tempo
    let timeline = '';
    let trainingShown = !dt.training;
    const trainingEl = () => `<div class="training">${ic('dumbbell')} Treino · ${esc(dt.training)}</div>`;
    meals.forEach((m) => {
      const time = (m.times && m.times[dt.id]) || '';
      if (!trainingShown && time && time > dt.training) { timeline += trainingEl(); trainingShown = true; }
      timeline += mealCard(m, time, entries.filter((e) => e.mealId === m.id));
    });
    if (!trainingShown) timeline += trainingEl();

    const extras = entries.filter((e) => e.mealId === 'extra');

    const protMeta = num(state.settings.metaProt);
    const protBlock = tot.hasProt && protMeta ? `
      <div class="stat-line">
        <div class="row-between"><span>Proteína</span><b>${fmt(tot.prot)} / ${fmt(protMeta)} g</b></div>
        <div class="meter"><i style="width:${Math.round(clamp(tot.prot / protMeta, 0, 1) * 100)}%"></i></div>
      </div>` : '';

    return `
      <div class="datebar">
        <button class="icon-btn" type="button" data-action="date-prev" aria-label="Dia anterior">${ic('left')}</button>
        <div class="date-label">
          <strong>${isToday ? 'Hoje' : DOW_LONG[d.getDay()].replace(/^./, (c) => c.toUpperCase())}, ${d.getDate()} de ${MONTHS[d.getMonth()]}</strong>
          <button type="button" class="daytype-btn" data-action="change-daytype">${dt.training ? ic('dumbbell') : ic('clock')} ${esc(dt.name)}${overridden ? ' · alterado' : ''} ${ic('down', 'ic-sm')}</button>
        </div>
        <button class="icon-btn" type="button" data-action="date-next" aria-label="Próximo dia">${ic('right')}</button>
      </div>
      ${!isToday ? `<div style="text-align:center;margin:-6px 0 12px"><button class="btn btn-ghost btn-sm" type="button" data-action="date-today">Voltar para hoje</button></div>` : ''}

      <div class="week">${week}</div>

      <section class="card summary" aria-label="Resumo do dia">
        <div class="ring ${ringCls}">
          <svg viewBox="0 0 124 124" aria-hidden="true">
            <circle class="track" cx="62" cy="62" r="${R}" fill="none" stroke-width="11"/>
            <circle class="prog" cx="62" cy="62" r="${R}" fill="none" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
          </svg>
          <div class="ring-center"><strong>${fmt(tot.kcal)}</strong><span>de ${fmt(meta)} kcal</span></div>
        </div>
        <div class="summary-stats">
          <div class="big">${remaining > 0 ? `Faltam <span class="tnum">${fmt(remaining)}</span> kcal` : remaining === 0 ? 'Meta do dia atingida' : `<span class="tnum">${fmt(-remaining)}</span> kcal acima da meta`}</div>
          <div class="stat-line">
            <div class="row-between"><span>Refeições</span><b>${doneMeals} de ${meals.length}</b></div>
            <div class="meter"><i style="width:${meals.length ? Math.round((doneMeals / meals.length) * 100) : 0}%"></i></div>
          </div>
          ${protBlock}
        </div>
      </section>

      <div class="section">
        <div class="section-head"><h2>Refeições</h2>${dt.training ? '' : '<span class="badge">Horários flexíveis</span>'}</div>
        ${meals.length ? `<div class="timeline">${timeline}</div>` : `
          <div class="empty"><strong>Nenhuma refeição para este tipo de dia</strong>Cadastre refeições na aba Plano.<br><a class="btn btn-primary" href="#/plano">Abrir plano</a></div>`}
      </div>

      <div class="section">
        <div class="section-head"><h2>Extras do dia</h2><button class="btn btn-ghost btn-sm" type="button" data-action="log-meal" data-meal="extra">${ic('plus', 'ic-sm')} Adicionar</button></div>
        ${extras.length ? `<div class="card card-pad"><div class="entries" style="margin-top:0">${extras.map(entryBtn).join('')}</div></div>`
          : `<p class="muted small">Comeu algo fora do plano ou um reforço (ex.: copo de leite)? Registre aqui para entrar no total.</p>`}
      </div>`;
  }

  function entryBtn(e) {
    const parts = [];
    if (e.portion && e.portion !== 1) parts.push(`porção ${portionLabel(e.portion)}`);
    if (e.offNames && e.offNames.length) parts.push(`sem ${e.offNames.join(', ').toLowerCase()}`);
    if (e.prot != null) parts.push(`${fmt(e.prot)} g prot.`);
    return `<button type="button" class="entry" data-action="edit-entry" data-id="${e.id}">
      <span class="grow"><strong>${esc(e.name)}</strong>${parts.length ? `<span>${esc(parts.join(' · '))}</span>` : ''}</span>
      <span class="kcal">${fmt(e.kcal)} kcal</span>${ic('edit', 'ic-sm muted')}</button>`;
  }

  function mealCard(m, time, entries) {
    const done = entries.length > 0;
    const kc = entries.reduce((a, e) => a + (e.kcal || 0), 0);
    const target = num(m.target) || 0;
    const head = `<div class="meal-head"><h3>${esc(m.name)}</h3><span class="meal-target">${done ? `${fmt(kc)} / ` : ''}${target ? `${fmt(target)} kcal` : 'sem meta'}</span></div>`;
    const note = m.note && !done ? `<p class="meal-note">${esc(m.note)}</p>` : '';
    let body;
    if (done) {
      body = `<div class="entries">${entries.map(entryBtn).join('')}</div>
        <button class="btn btn-ghost btn-sm add-more" type="button" data-action="log-meal" data-meal="${m.id}">${ic('plus', 'ic-sm')} Adicionar mais</button>`;
    } else {
      body = `<div class="chips">${m.options.map((o) => `<button type="button" class="chip" data-action="quick-log" data-meal="${m.id}" data-opt="${o.id}">${esc(o.name)}${optMid(o) ? ` <small>${fmt(optMid(o))}</small>` : ''}</button>`).join('')}
        <button type="button" class="chip chip-ghost" data-action="log-meal" data-meal="${m.id}">${ic('plus', 'ic-sm')} Outro / ajustar</button></div>`;
    }
    return `<article class="meal ${done ? 'is-done' : ''}">
      <div class="meal-time">${time ? `<span>${esc(time)}</span>` : '<span class="flex">livre</span>'}<span class="status-dot">${ic('check')}</span></div>
      <div class="meal-body">${head}${note}${body}</div></article>`;
  }

  /* --- Registrar refeição (folha) --- */
  function openLogSheet(mealId, entryId) {
    const iso = ui.date;
    const log = getLog(iso, false);
    const entry = entryId && log ? log.entries.find((e) => e.id === entryId) : null;
    const mid = entry ? entry.mealId : mealId;
    const meal = mid === 'extra' ? null : mealById(mid);
    const opts = meal ? meal.options : [];
    let sel = entry ? (entry.optionId && opts.some((o) => o.id === entry.optionId) ? entry.optionId : 'other') : (opts[0] ? opts[0].id : 'other');
    let portion = entry && entry.portion ? entry.portion : 1;
    let off = entry && entry.off ? entry.off.slice() : [];

    const optsHtml = opts.map((o) => `
      <label class="opt-card"><input type="radio" name="opt" value="${o.id}" ${sel === o.id ? 'checked' : ''}>
        <div class="grow"><strong>${esc(o.name)}</strong><span>${esc(itemsSummary(o.items) || o.note || '')}</span></div>
        <div class="kc">${optRange(o)}</div></label>`).join('');

    const body = `
      ${opts.length ? `<div class="field"><span>O que você comeu?</span><div class="opt-list">${optsHtml}
        <label class="opt-card"><input type="radio" name="opt" value="other" ${sel === 'other' ? 'checked' : ''}>
          <div class="grow"><strong>Outro alimento</strong><span>Informe nome e calorias manualmente.</span></div></label></div></div>` : ''}
      <div id="ls-custom" class="stack">
        <label class="field"><span>Nome</span><input class="input" name="cname" maxlength="80" placeholder="Ex.: copo de leite" value="${esc(entry && sel === 'other' ? entry.name : '')}"></label>
        <div class="grid-2">
          <label class="field"><span>Calorias (kcal)</span><input class="input" name="ckcal" inputmode="decimal" placeholder="0" value="${entry && sel === 'other' ? entry.kcal : ''}"></label>
          <label class="field"><span>Proteína (g) <span class="muted">· opcional</span></span><input class="input" name="cprot" inputmode="decimal" placeholder="—" value="${entry && sel === 'other' && entry.prot != null ? entry.prot : ''}"></label>
        </div>
      </div>
      <div id="ls-optional"></div>
      <div id="ls-portion" class="field"><span>Porção</span>
        <div class="seg">${PORTIONS.map(([v, l]) => `<button type="button" data-p="${v}">${l}</button>`).join('')}</div>
        <span class="hint">Use ½ se dividiu a refeição em dois horários.</span></div>
      <div class="preview-total"><span class="muted">Total registrado</span><strong id="ls-total">0 kcal</strong></div>`;

    const footer = `${entry ? `<button type="button" class="btn btn-danger" data-m="delete">${ic('trash', 'ic-sm')} Remover</button><span class="spacer"></span>` : ''}
      <button type="button" class="btn" data-close>Cancelar</button>
      <button type="button" class="btn btn-primary" data-m="save">${entry ? 'Salvar' : 'Registrar'}</button>`;

    openModal({
      title: meal ? meal.name : 'Extra do dia',
      body, footer,
      onMount(root) {
        const custom = $('#ls-custom', root), optionalBox = $('#ls-optional', root), portionBox = $('#ls-portion', root), total = $('#ls-total', root);
        const update = () => {
          const isOther = sel === 'other';
          custom.style.display = isOther ? '' : 'none';
          portionBox.style.display = isOther ? 'none' : '';
          $$('[data-p]', root).forEach((b) => b.classList.toggle('is-on', Number(b.dataset.p) === portion));
          const o = opts.find((x) => x.id === sel);
          const optItems = o ? (o.items || []).map((it, i) => ({ it, i })).filter((x) => x.it.optional) : [];
          optionalBox.innerHTML = optItems.length ? `<div class="field"><span>Itens opcionais</span>${optItems.map(({ it, i }) => `
            <label class="check"><input type="checkbox" data-off="${i}" ${off.includes(i) ? '' : 'checked'}> ${esc(itemLabel(it))} <span class="muted small">(${fmt(num(it.kcal) || 0)} kcal)</span></label>`).join('')}</div>` : '';
          let k;
          if (isOther) k = num($('[name=ckcal]', root).value) || 0;
          else k = entryCalc(o, portion, off).kcal;
          total.textContent = `${fmt(k)} kcal`;
        };
        root.addEventListener('change', (ev) => {
          const t = ev.target;
          if (t.name === 'opt') { sel = t.value; off = []; portion = 1; update(); if (sel === 'other') $('[name=cname]', root).focus(); }
          if (t.dataset.off !== undefined) {
            const i = Number(t.dataset.off);
            off = t.checked ? off.filter((x) => x !== i) : off.concat(i);
            update();
          }
        });
        root.addEventListener('input', (ev) => { if (ev.target.name === 'ckcal') update(); });
        root.addEventListener('click', (ev) => {
          const pb = ev.target.closest('[data-p]');
          if (pb) { portion = Number(pb.dataset.p); update(); return; }
          const act = ev.target.closest('[data-m]');
          if (!act) return;
          if (act.dataset.m === 'delete') {
            const undo = snapshot();
            log.entries = log.entries.filter((e) => e.id !== entry.id);
            save(); closeModal(); render(); toast('Registro removido', undo);
          }
          if (act.dataset.m === 'save') {
            let data;
            if (sel === 'other') {
              const nameEl = $('[name=cname]', root), kEl = $('[name=ckcal]', root);
              const name = nameEl.value.trim(), k = num(kEl.value);
              nameEl.classList.toggle('is-invalid', !name);
              kEl.classList.toggle('is-invalid', k == null || k < 0);
              if (!name || k == null || k < 0) return;
              data = { optionId: null, name, kcal: Math.round(k), prot: num($('[name=cprot]', root).value), portion: 1, off: [], offNames: [] };
            } else {
              const o = opts.find((x) => x.id === sel);
              const c = entryCalc(o, portion, off);
              data = { optionId: o.id, name: o.name, kcal: c.kcal, prot: c.prot, portion, off: off.slice(), offNames: off.map((i) => o.items[i] && o.items[i].name).filter(Boolean) };
            }
            const lg = getLog(iso, true);
            if (entry) Object.assign(lg.entries.find((e) => e.id === entry.id) || {}, data);
            else lg.entries.push(Object.assign({ id: uid(), mealId: mid, at: Date.now() }, data));
            save(); closeModal(); render();
            toast(entry ? 'Registro atualizado' : `${data.name} registrado`);
          }
        });
        update();
      }
    });
  }

  function quickLog(mealId, optId) {
    const meal = mealById(mealId);
    const o = meal && meal.options.find((x) => x.id === optId);
    if (!o) return;
    const undo = snapshot();
    const c = entryCalc(o, 1, []);
    getLog(ui.date, true).entries.push({ id: uid(), mealId, optionId: o.id, name: o.name, kcal: c.kcal, prot: c.prot, portion: 1, off: [], offNames: [], at: Date.now() });
    save(); render();
    toast(`${o.name} registrado · ${fmt(c.kcal)} kcal`, undo);
  }

  function openDayTypePicker() {
    const iso = ui.date;
    const current = state.logs[iso] && state.logs[iso].dayType;
    const def = state.settings.weekdayMap[fromISO(iso).getDay()];
    const body = `<p class="muted small">Mudou a rotina neste dia (ex.: treinou na quarta)? Escolha o tipo de dia só para esta data.</p>
      <div class="opt-list">
        <label class="opt-card"><input type="radio" name="dt" value="" ${!current ? 'checked' : ''}><div class="grow"><strong>Padrão da ${DOW_LONG[fromISO(iso).getDay()]}</strong><span>${esc(dayType(def).name)}</span></div></label>
        ${state.dayTypes.map((d) => `<label class="opt-card"><input type="radio" name="dt" value="${d.id}" ${current === d.id ? 'checked' : ''}><div class="grow"><strong>${esc(d.name)}</strong><span>${d.training ? `Treino às ${esc(d.training)}` : 'Sem treino'} · ${mealsFor(d.id).length} refeições</span></div></label>`).join('')}
      </div>`;
    openModal({
      title: 'Tipo de dia', size: 'modal-sm', body,
      footer: '<button class="btn" data-close type="button">Cancelar</button><button class="btn btn-primary" type="button" data-m="ok">Aplicar</button>',
      onMount(root) {
        $('[data-m=ok]', root).addEventListener('click', () => {
          const v = $('input[name=dt]:checked', root).value;
          const lg = getLog(iso, true);
          if (v) lg.dayType = v; else delete lg.dayType;
          save(); closeModal(); render();
        });
      }
    });
  }

  /* ================= Tela: Plano ================= */
  function viewPlan() {
    const meta = num(state.settings.metaKcal) || 0;
    const sum = sumTargets();
    const diff = meta - sum;
    const nOpts = state.meals.reduce((a, m) => a + m.options.length, 0);

    const cards = state.meals.map((m, idx) => {
      const open = ui.open.has(m.id);
      const days = state.dayTypes.filter((d) => !m.days || m.days.includes(d.id));
      const timesTxt = days.map((d) => `${d.name.split('·').pop().trim()} ${m.times && m.times[d.id] ? m.times[d.id] : 'livre'}`).join(' · ');
      return `<article class="card pmeal ${open ? 'is-open' : ''}">
        <div class="pmeal-head">
          <button type="button" class="pmeal-toggle" data-action="toggle-meal" data-meal="${m.id}" aria-expanded="${open}">
            ${ic('right', 'chev')}
            <span class="grow"><strong>${esc(m.name)}</strong><span>${m.options.length} ${m.options.length === 1 ? 'opção' : 'opções'} · ${esc(timesTxt || 'sem dias definidos')}</span></span>
          </button>
          <span class="pmeal-kcal">${fmt(num(m.target) || 0)} kcal</span>
          <div class="pmeal-actions">
            <button class="icon-btn icon-btn-sm" type="button" data-action="meal-up" data-meal="${m.id}" aria-label="Mover para cima" ${idx === 0 ? 'disabled style="opacity:.35"' : ''}>${ic('up')}</button>
            <button class="icon-btn icon-btn-sm" type="button" data-action="meal-down" data-meal="${m.id}" aria-label="Mover para baixo" ${idx === state.meals.length - 1 ? 'disabled style="opacity:.35"' : ''}>${ic('down')}</button>
            <button class="icon-btn icon-btn-sm" type="button" data-action="edit-meal" data-meal="${m.id}" aria-label="Editar refeição">${ic('edit')}</button>
            <button class="icon-btn icon-btn-sm danger" type="button" data-action="delete-meal" data-meal="${m.id}" aria-label="Excluir refeição">${ic('trash')}</button>
          </div>
        </div>
        ${open ? `<div class="pmeal-body">
          ${m.note ? `<p class="small muted" style="padding:0 4px 4px">${esc(m.note)}</p>` : ''}
          ${m.options.map((o) => `<div class="popt">
              <div><h4>${esc(o.name)} <span class="badge">${optRange(o)}</span>${num(o.prot) != null ? `<span class="badge">${fmt(o.prot)} g prot.</span>` : ''}</h4>
                <p>${esc(itemsSummary(o.items) || 'Sem ingredientes cadastrados')}</p>${o.note ? `<p><em>${esc(o.note)}</em></p>` : ''}</div>
              <div class="popt-actions">
                <button class="icon-btn icon-btn-sm" type="button" data-action="edit-option" data-meal="${m.id}" data-opt="${o.id}" aria-label="Editar opção">${ic('edit')}</button>
                <button class="icon-btn icon-btn-sm" type="button" data-action="dup-option" data-meal="${m.id}" data-opt="${o.id}" aria-label="Duplicar opção">${ic('copy')}</button>
                <button class="icon-btn icon-btn-sm danger" type="button" data-action="delete-option" data-meal="${m.id}" data-opt="${o.id}" aria-label="Excluir opção">${ic('trash')}</button>
              </div></div>`).join('')}
          ${m.options.length ? '' : '<p class="small muted" style="padding:4px">Nenhuma opção ainda.</p>'}
          <button class="btn btn-sm add-opt" type="button" data-action="add-option" data-meal="${m.id}">${ic('plus', 'ic-sm')} Nova opção</button>
        </div>` : ''}
      </article>`;
    }).join('');

    return `
      <section class="card plan-summary">
        <div><div class="kpi-label">Meta diária</div><div class="kpi-value">${fmt(meta)} <small>kcal</small></div><div class="kpi-sub">Prot. ${fmt(state.settings.metaProt)} g</div></div>
        <div><div class="kpi-label">Soma das refeições</div><div class="kpi-value">${fmt(sum)} <small>kcal</small></div><div class="kpi-sub">${state.meals.length} refeições</div></div>
        <div><div class="kpi-label">Opções</div><div class="kpi-value">${nOpts}</div><div class="kpi-sub">para escolher</div></div>
      </section>
      ${diff !== 0 && meta ? `<div class="callout ${diff > 0 ? '' : 'callout-info'}" style="margin-top:12px">${ic(diff > 0 ? 'alert' : 'info')}
        <div>${diff > 0 ? `As metas das refeições somam <strong>${fmt(diff)} kcal a menos</strong> que a meta diária. Aumente a meta de alguma refeição ou crie um reforço (ex.: copo de leite + fruta).`
          : `As metas das refeições passam <strong>${fmt(-diff)} kcal</strong> da meta diária.`}</div></div>` : ''}

      <div class="section">
        <div class="section-head"><h2>Refeições</h2>
          <div class="row"><button class="btn btn-ghost btn-sm" type="button" data-action="export-ics">${ic('clock', 'ic-sm')} Lembretes</button><button class="btn btn-ghost btn-sm" type="button" data-action="toggle-all">${ui.open.size ? 'Recolher' : 'Expandir'} tudo</button></div>
        </div>
        <div class="stack">${cards || '<div class="empty"><strong>Seu plano está vazio</strong>Adicione a primeira refeição.</div>'}</div>
        <button class="btn btn-primary btn-block" style="margin-top:14px" type="button" data-action="add-meal">${ic('plus')} Nova refeição</button>
      </div>
      <p class="small muted" style="margin-top:22px">Guia estimado, não é prescrição individual. Ajustes de energia e nutrientes devem ser validados com nutricionista.</p>`;
  }

  function openMealEditor(mealId) {
    const existing = mealId ? mealById(mealId) : null;
    const m = existing ? clone(existing) : { id: uid(), name: '', target: '', days: state.dayTypes.map((d) => d.id), times: {}, note: '', options: [] };
    const body = `
      <label class="field"><span>Nome da refeição</span><input class="input" name="name" maxlength="60" value="${esc(m.name)}" placeholder="Ex.: Lanche pré-treino" autofocus></label>
      <label class="field"><span>Meta de calorias (kcal)</span><input class="input" name="target" inputmode="numeric" value="${esc(m.target)}" placeholder="0"></label>
      <div class="field"><span>Dias e horários</span>
        <span class="hint">Marque em quais tipos de dia a refeição aparece. Horário vazio = flexível.</span>
        <div>${state.dayTypes.map((d) => `<div class="daytime-row">
          <label class="check"><input type="checkbox" name="day" value="${d.id}" ${!m.days || m.days.includes(d.id) ? 'checked' : ''}> ${esc(d.name)}</label>
          <input class="input input-sm" type="time" name="time-${d.id}" value="${esc((m.times && m.times[d.id]) || '')}" aria-label="Horário em ${esc(d.name)}"></div>`).join('')}</div>
      </div>
      <label class="field"><span>Observação <span class="muted">· opcional</span></span><textarea class="textarea" name="note" maxlength="300" placeholder="Dicas que aparecem no dia">${esc(m.note)}</textarea></label>`;
    openModal({
      title: existing ? 'Editar refeição' : 'Nova refeição', body,
      footer: '<button class="btn" data-close type="button">Cancelar</button><button class="btn btn-primary" type="button" data-m="save">Salvar</button>',
      onMount(root) {
        $('[data-m=save]', root).addEventListener('click', () => {
          const nameEl = $('[name=name]', root);
          const name = nameEl.value.trim();
          nameEl.classList.toggle('is-invalid', !name);
          if (!name) { nameEl.focus(); return; }
          m.name = name;
          m.target = num($('[name=target]', root).value) || 0;
          m.days = $$('[name=day]:checked', root).map((c) => c.value);
          m.times = {};
          state.dayTypes.forEach((d) => { const v = $(`[name="time-${d.id}"]`, root).value; if (v) m.times[d.id] = v; });
          m.note = $('[name=note]', root).value.trim();
          if (existing) Object.assign(existing, m); else { state.meals.push(m); ui.open.add(m.id); }
          save(); closeModal(); render();
          toast(existing ? 'Refeição atualizada' : 'Refeição criada');
        });
      }
    });
  }

  function ingRow(it = {}) {
    return `<div class="ing-row">
      <input class="input input-sm" name="iname" list="ing-names" maxlength="60" placeholder="Ingrediente" value="${esc(it.name || '')}" aria-label="Ingrediente">
      <input class="input input-sm" name="iqty" inputmode="decimal" placeholder="Qtd" value="${it.qty == null ? '' : esc(String(it.qty).replace('.', ','))}" aria-label="Quantidade">
      <select class="select input-sm" name="iunit" aria-label="Unidade">${UNITS.map((u) => `<option value="${u}" ${(it.unit || '') === u ? 'selected' : ''}>${u || '—'}</option>`).join('')}</select>
      <button class="icon-btn icon-btn-sm danger" type="button" data-m="rm-ing" aria-label="Remover ingrediente">${ic('x')}</button>
      <div class="ing-extra"><label class="check"><input type="checkbox" name="iopt" ${it.optional ? 'checked' : ''}> Opcional</label>
        <input class="input input-sm" name="ikcal" inputmode="decimal" placeholder="kcal do item" value="${it.kcal == null ? '' : esc(it.kcal)}" style="${it.optional ? '' : 'display:none'}" aria-label="Calorias do item opcional"></div>
    </div>`;
  }

  function openOptionEditor(mealId, optId) {
    const meal = mealById(mealId);
    if (!meal) return;
    const existing = optId ? meal.options.find((o) => o.id === optId) : null;
    const o = existing ? clone(existing) : { id: uid(), name: '', kcalMin: '', kcalMax: '', prot: null, items: [], note: '' };
    const body = `
      <label class="field"><span>Nome da opção</span><input class="input" name="name" maxlength="60" value="${esc(o.name)}" placeholder="Ex.: Crepioca com queijo" autofocus></label>
      <div class="grid-3">
        <label class="field"><span>kcal mín.</span><input class="input" name="kmin" inputmode="numeric" value="${esc(o.kcalMin ?? '')}"></label>
        <label class="field"><span>kcal máx.</span><input class="input" name="kmax" inputmode="numeric" value="${esc(o.kcalMax ?? '')}"></label>
        <label class="field"><span>Proteína (g)</span><input class="input" name="prot" inputmode="decimal" placeholder="opcional" value="${o.prot == null ? '' : esc(o.prot)}"></label>
      </div>
      <p class="hint" style="margin-top:-8px">O app usa a média entre mín. e máx. Itens opcionais desmarcados no registro são descontados.</p>
      <div class="field"><span>Ingredientes</span>
        <div class="ing-head"><span>Nome</span><span>Qtd</span><span>Unid.</span><span></span></div>
        <div id="ing-list">${(o.items.length ? o.items : [{}]).map(ingRow).join('')}</div>
        <button class="btn btn-sm" type="button" data-m="add-ing" style="justify-self:start;margin-top:6px">${ic('plus', 'ic-sm')} Ingrediente</button>
        <datalist id="ing-names">${allIngredientNames().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      </div>
      <label class="field"><span>Modo de preparo / observação <span class="muted">· opcional</span></span><textarea class="textarea" name="note" maxlength="400">${esc(o.note || '')}</textarea></label>`;
    openModal({
      title: existing ? 'Editar opção' : `Nova opção · ${meal.name}`, size: 'modal-lg', body,
      footer: '<button class="btn" data-close type="button">Cancelar</button><button class="btn btn-primary" type="button" data-m="save">Salvar</button>',
      onMount(root) {
        const list = $('#ing-list', root);
        root.addEventListener('click', (ev) => {
          const b = ev.target.closest('[data-m]');
          if (!b) return;
          if (b.dataset.m === 'add-ing') { list.insertAdjacentHTML('beforeend', ingRow()); $('.ing-row:last-child [name=iname]', list).focus(); }
          if (b.dataset.m === 'rm-ing') b.closest('.ing-row').remove();
          if (b.dataset.m === 'save') {
            const nameEl = $('[name=name]', root);
            const name = nameEl.value.trim();
            nameEl.classList.toggle('is-invalid', !name);
            if (!name) { nameEl.focus(); return; }
            let a = num($('[name=kmin]', root).value), z = num($('[name=kmax]', root).value);
            if (a != null && z != null && a > z) [a, z] = [z, a];
            o.name = name; o.kcalMin = a; o.kcalMax = z;
            o.prot = num($('[name=prot]', root).value);
            o.note = $('[name=note]', root).value.trim();
            o.items = $$('.ing-row', list).map((r) => {
              const n = $('[name=iname]', r).value.trim();
              if (!n) return null;
              const it = { name: n, qty: num($('[name=iqty]', r).value), unit: $('[name=iunit]', r).value };
              if ($('[name=iopt]', r).checked) { it.optional = true; it.kcal = num($('[name=ikcal]', r).value) || 0; }
              return it;
            }).filter(Boolean);
            if (existing) Object.assign(existing, o); else meal.options.push(o);
            ui.open.add(meal.id);
            save(); closeModal(); render();
            toast(existing ? 'Opção atualizada' : 'Opção criada');
          }
        });
        root.addEventListener('change', (ev) => {
          if (ev.target.name === 'iopt') {
            const k = $('[name=ikcal]', ev.target.closest('.ing-row'));
            k.style.display = ev.target.checked ? '' : 'none';
            if (ev.target.checked) k.focus();
          }
        });
      }
    });
  }

  /* ================= Tela: Peso ================= */
  function weeklyAverages() {
    const map = {};
    state.weights.forEach((w) => { const k = weekStartISO(w.date); (map[k] = map[k] || []).push(w.kg); });
    return Object.keys(map).sort().map((k) => ({ week: k, avg: map[k].reduce((a, b) => a + b, 0) / map[k].length, n: map[k].length }));
  }
  /* --- Consistência: o que foi comido de fato em cada semana --- */
  function weekIntake(ws) {
    const today = todayISO();
    const metaNow = num(state.settings.metaKcal) || 0;
    const days = [];
    let logged = 0, hit = 0, kcalSum = 0, metaSum = 0, elapsed = 0;
    for (let i = 0; i < 7; i++) {
      const di = addDays(ws, i);
      const log = state.logs[di];
      const t = dayTotals(di);
      const meta = log && log.meta != null ? log.meta : metaNow;
      let status = 'none';
      if (di > today) status = 'future';
      else {
        elapsed++;
        if (t.entries > 0) {
          logged++; kcalSum += t.kcal; metaSum += meta;
          if (t.kcal >= meta * 0.95) { hit++; status = 'hit'; } else status = 'low';
        }
      }
      days.push({ date: di, status, kcal: t.kcal, meta });
    }
    return { week: ws, days, logged, hit, elapsed, avg: logged ? kcalSum / logged : null, metaAvg: logged ? metaSum / logged : metaNow };
  }
  function recentIntake(nWeeks) {
    let kcal = 0, meta = 0, logged = 0;
    for (let i = 0; i < nWeeks; i++) {
      const w = weekIntake(addDays(weekStartISO(todayISO()), -7 * i));
      if (w.logged) { kcal += w.avg * w.logged; meta += w.metaAvg * w.logged; logged += w.logged; }
    }
    return logged ? { avg: kcal / logged, meta: meta / logged, logged } : null;
  }
  function consistencyWeeks() {
    const starts = [];
    Object.keys(state.logs).forEach((d) => { if (state.logs[d].entries && state.logs[d].entries.length) starts.push(weekStartISO(d)); });
    state.weights.forEach((w) => starts.push(weekStartISO(w.date)));
    const cur = weekStartISO(todayISO());
    if (!starts.length) return [cur];
    let first = starts.sort()[0];
    if (daysBetween(first, cur) > 7 * 7) first = addDays(cur, -7 * 7);
    const out = [];
    for (let w = cur; w >= first; w = addDays(w, -7)) out.push(w);
    return out;
  }

  function weightStatus(gPerWeek) {
    const { gainMin, gainMax } = state.settings;
    if (gPerWeek < gainMin) return { cls: gPerWeek <= 0 ? 'badge-danger' : 'badge-warn', txt: gPerWeek <= 0 ? 'Sem ganho' : 'Abaixo da meta' };
    if (gPerWeek > gainMax) return { cls: 'badge-accent', txt: 'Acima da meta' };
    return { cls: 'badge-ok', txt: 'Na meta' };
  }

  function chartSVG(weeks) {
    const pts = state.weights.slice().sort((a, b) => a.date.localeCompare(b.date));
    if (pts.length < 2) return '';
    const W = 420, H = 200, L = 36, Rr = 8, T = 10, B = 26;
    const first = pts[0].date, last = pts[pts.length - 1].date;
    const span = Math.max(1, daysBetween(first, last));
    const vals = pts.map((p) => p.kg);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const padY = Math.max(0.4, (hi - lo) * 0.15); lo -= padY; hi += padY;
    const x = (iso) => L + (daysBetween(first, iso) / span) * (W - L - Rr);
    const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const v = lo + ((hi - lo) * i) / 4, yy = y(v).toFixed(1);
      grid += `<line class="grid" x1="${L}" x2="${W - Rr}" y1="${yy}" y2="${yy}"/><text class="axis" x="${L - 8}" y="${+yy + 4}" text-anchor="end">${fmt(v, 1)}</text>`;
    }
    const ticks = [first, pts[Math.floor(pts.length / 2)].date, last].filter((v, i, a) => a.indexOf(v) === i);
    ticks.forEach((t, i) => { grid += `<text class="axis" x="${x(t).toFixed(1)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}">${shortDate(t)}</text>`; });
    const avgPts = weeks.map((w) => {
      let mid = addDays(w.week, 3);
      if (mid < first) mid = first; if (mid > last) mid = last;
      return [x(mid), y(w.avg)];
    });
    const avgLine = avgPts.length > 1 ? `<polyline class="avg" points="${avgPts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}"/>` : '';
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução do peso">
      ${grid}${avgLine}
      ${avgPts.map(([a, b]) => `<circle class="avg-dot" cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4"/>`).join('')}
      ${pts.map((p) => `<circle class="dot" cx="${x(p.date).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="3.5"><title>${shortDate(p.date)}: ${fmt(p.kg, 1)} kg</title></circle>`).join('')}
    </svg>`;
  }

  function viewWeight() {
    const ws = state.weights.slice().sort((a, b) => b.date.localeCompare(a.date));
    const weeks = weeklyAverages();
    const lastW = ws[0];
    const curWeek = weeks[weeks.length - 1];
    const prevWeek = weeks[weeks.length - 2];
    let rate = null;
    if (curWeek && prevWeek) rate = ((curWeek.avg - prevWeek.avg) / Math.max(1, daysBetween(prevWeek.week, curWeek.week) / 7)) * 1000;
    const st = rate != null ? weightStatus(rate) : null;
    const { gainMin, gainMax } = state.settings;

    // Alerta: sem ganho em 2–3 semanas
    let alert = '';
    if (weeks.length >= 3) {
      const ref = weeks[weeks.length - 3];
      const gain = curWeek.avg - ref.avg;
      const bumpedRecently = state.settings.lastBump && daysBetween(state.settings.lastBump, todayISO()) < 14;
      if (gain < 0.1 && !bumpedRecently) {
        const intake = recentIntake(2);
        const next = fmt((num(state.settings.metaKcal) || 0) + 150);
        const head = `<strong>O peso não subiu nas últimas semanas.</strong><br>A média passou de ${fmt(ref.avg, 2)} kg para ${fmt(curWeek.avg, 2)} kg. `;
        if (intake && intake.logged >= 4 && intake.avg < intake.meta * 0.95) {
          alert = `<div class="callout">${ic('alert')}<div>${head}
            Mas nas últimas 2 semanas você comeu em média <strong>${fmt(intake.avg)} kcal</strong>, ${fmt(intake.meta - intake.avg)} abaixo da meta de ${fmt(intake.meta)}.
            Antes de aumentar a meta, tente bater a atual por uma ou duas semanas.
            <div><button class="btn btn-sm" type="button" data-action="apply-bump">Aumentar para ${next} kcal mesmo assim</button></div></div></div>`;
        } else {
          alert = `<div class="callout">${ic('alert')}<div>${head}
            ${intake && intake.logged >= 4 ? `Você está batendo a meta (média de ${fmt(intake.avg)} kcal nos dias registrados), então o próximo passo é` : 'O plano sugere'} acrescentar cerca de 150–200 kcal por dia (ex.: um copo de leite e uma fruta).
            <div><button class="btn btn-primary btn-sm" type="button" data-action="apply-bump">Aumentar meta para ${next} kcal</button></div></div></div>`;
        }
      }
    }

    const wAvg = {};
    weeks.forEach((w) => { wAvg[w.week] = w; });
    const cons = consistencyWeeks().map((wk) => {
      const it = weekIntake(wk);
      const wa = wAvg[wk], prevWa = wAvg[addDays(wk, -7)];
      let wTxt = '—', badge = '';
      if (wa) {
        wTxt = `${fmt(wa.avg, 2)} kg`;
        if (prevWa) {
          const g = (wa.avg - prevWa.avg) * 1000;
          wTxt += ` <span class="muted">(${g >= 0 ? '+' : '−'}${fmt(Math.abs(g))} g)</span>`;
          const s2 = weightStatus(g);
          badge = `<span class="badge ${s2.cls}">${s2.txt}</span>`;
        }
      }
      const isCur = wk === weekStartISO(todayISO());
      const diff = it.avg != null ? it.avg - it.metaAvg : null;
      const dots = it.days.map((d) => {
        const dd = fromISO(d.date);
        const tip = d.status === 'future' ? 'ainda não chegou' : d.status === 'none' ? 'sem registro' : `${fmt(d.kcal)} de ${fmt(d.meta)} kcal`;
        return `<span class="cday is-${d.status}" title="${DOW[dd.getDay()]} ${shortDate(d.date)}: ${tip}"><i></i>${DOW[dd.getDay()].charAt(0)}</span>`;
      }).join('');
      return `<div class="cweek">
        <div class="row-between"><strong>${isCur ? 'Esta semana' : `Semana de ${shortDate(wk)}`}</strong>${badge}</div>
        <div class="cdays" aria-label="Dias da semana">${dots}</div>
        <div class="cstats">
          <div><span>Média ingerida</span><b>${it.avg != null ? `${fmt(it.avg)} kcal` : '—'}</b>${diff != null ? `<em class="${diff >= -it.metaAvg * 0.05 ? 'ok' : 'low'}">${diff >= 0 ? '+' : '−'}${fmt(Math.abs(diff))} da meta</em>` : ''}</div>
          <div><span>Dias na meta</span><b>${it.hit} de ${isCur ? it.elapsed : 7}</b><em>${it.logged} ${it.logged === 1 ? 'dia registrado' : 'dias registrados'}</em></div>
          <div><span>Peso médio</span><b>${wTxt}</b></div>
        </div>
      </div>`;
    }).join('');
    const curI = weekIntake(weekStartISO(todayISO()));

    return `
      <section class="card card-pad">
        <form class="weight-form" data-form="weight">
          <label class="field"><span>Data</span><input class="input" type="date" name="date" value="${todayISO()}" max="${todayISO()}" required></label>
          <label class="field"><span>Peso (kg)</span><input class="input" name="kg" inputmode="decimal" placeholder="${lastW ? fmt(lastW.kg, 1) : '61,5'}" required></label>
          <button class="btn btn-primary" type="submit">${ic('plus')} Registrar</button>
        </form>
        <p class="hint" style="margin-top:10px">Pese-se em condições parecidas (ex.: ao acordar, após ir ao banheiro). O que importa é a média semanal.</p>
      </section>

      <div class="kpis" style="margin-top:12px">
        <div class="card"><div class="kpi-label">Último</div><div class="kpi-value">${lastW ? fmt(lastW.kg, 1) : '—'} <small>kg</small></div><div class="kpi-sub">${lastW ? shortDate(lastW.date) : 'sem registro'}</div></div>
        <div class="card"><div class="kpi-label">Média semana</div><div class="kpi-value">${curWeek ? fmt(curWeek.avg, 1) : '—'} <small>kg</small></div><div class="kpi-sub">${curWeek ? `${curWeek.n} pesagens` : '—'}</div></div>
        <div class="card"><div class="kpi-label">Ritmo</div><div class="kpi-value">${rate != null ? `${rate >= 0 ? '+' : '−'}${fmt(Math.abs(rate))}` : '—'} <small>g/sem</small></div><div class="kpi-sub">${st ? `<span class="badge ${st.cls}">${st.txt}</span>` : `meta ${gainMin}–${gainMax} g`}</div></div>
      </div>

      ${alert ? `<div style="margin-top:12px">${alert}</div>` : ''}

      ${ws.length >= 2 ? `<div class="section"><div class="section-head"><h2>Evolução</h2><span class="small muted">Meta: +${gainMin}–${gainMax} g/semana</span></div>
        <div class="card card-pad">${chartSVG(weeks)}
          <div class="legend"><span><i style="background:var(--surface);border:2px solid var(--brand-500)"></i>Pesagens</span><span><i style="background:var(--brand)"></i>Média semanal</span></div></div></div>` : ''}

      <div class="section"><div class="section-head"><h2>Consistência semanal</h2><span class="small muted">${curI.hit}/${curI.elapsed} dias na meta nesta semana</span></div>
        <div class="card">${cons}</div>
        <div class="legend"><span><i style="background:var(--brand-500)"></i>Bateu a meta</span><span><i style="background:var(--accent)"></i>Abaixo da meta</span><span><i style="background:var(--line-2)"></i>Sem registro</span></div>
        <p class="hint" style="margin-top:6px">A média considera só os dias com algum registro. Dia "na meta" = 95% ou mais da meta de calorias daquele dia.</p>
      </div>

      <div class="section"><div class="section-head"><h2>Histórico</h2></div>
        ${ws.length ? `<div class="card"><ul class="list">${ws.slice(0, 60).map((w) => `<li><span class="grow">${DOW[fromISO(w.date).getDay()]}, ${shortDate(w.date)} ${fromISO(w.date).getFullYear()}</span><b class="tnum">${fmt(w.kg, 1)} kg</b>
          <button class="icon-btn icon-btn-sm" type="button" data-action="edit-weight" data-date="${w.date}" aria-label="Editar">${ic('edit')}</button>
          <button class="icon-btn icon-btn-sm danger" type="button" data-action="delete-weight" data-date="${w.date}" aria-label="Excluir">${ic('trash')}</button></li>`).join('')}</ul></div>`
          : '<div class="empty"><strong>Nenhuma pesagem ainda</strong>Registre seu peso acima para acompanhar a média semanal.</div>'}
      </div>`;
  }

  function saveWeight(date, kg) {
    const existing = state.weights.find((w) => w.date === date);
    if (existing) existing.kg = kg; else state.weights.push({ date, kg });
    save(); render();
    toast(existing ? 'Pesagem atualizada' : 'Pesagem registrada');
  }

  /* ================= Tela: Compras ================= */
  const CATS = [
    ['Bases', ['arroz', 'feijao', 'pao', 'goma', 'tapioca', 'aveia', 'cuscuz', 'flocao', 'macarrao']],
    ['Proteínas e laticínios', ['ovo', 'frango', 'carne', 'leite', 'queijo', 'requeijao', 'proteina']],
    ['Frutas e verduras', ['banana', 'fruta', 'alface', 'tomate', 'verdura', 'legume']],
    ['Complementos', ['oleo', 'azeite', 'maionese']]
  ];
  const catOf = (name) => { const n = norm(name); const c = CATS.find(([, keys]) => keys.some((k) => n.includes(k))); return c ? c[0] : 'Outros'; };
  const daysPerWeek = (m) => state.settings.weekdayMap.filter((dt) => !m.days || m.days.includes(dt)).length;
  const shopMeals = () => state.meals.filter((m) => m.options.some((o) => (o.items || []).length));

  function fmtQty(q, unit, name) {
    if (q == null) return { main: '', sub: '' };
    if (unit === 'g' && q >= 1000) return { main: `${fmt(q / 1000, 2)} kg`, sub: '' };
    if (unit === 'ml' && q >= 1000) return { main: `${fmt(q / 1000, 2)} L`, sub: '' };
    if (unit === 'un') {
      const c = Math.ceil(q);
      const sub = norm(name).startsWith('ovo') && c >= 6 ? `≈ ${fmt(c / 12, 1)} dúzia${c / 12 >= 2 ? 's' : ''}` : '';
      return { main: `${c} un`, sub };
    }
    return { main: `${fmt(q, 1)} ${unit || ''}`.trim(), sub: '' };
  }

  function aggregate() {
    const map = new Map();
    state.meals.forEach((m) => m.options.forEach((o) => {
      const cnt = state.shopping.counts[o.id] || 0;
      if (!cnt) return;
      (o.items || []).forEach((it) => {
        if (!it.name) return;
        const key = `${norm(it.name)}|${it.unit || ''}`;
        const cur = map.get(key) || { key, name: it.name, unit: it.unit || '', qty: null };
        if (it.qty != null) cur.qty = (cur.qty || 0) + it.qty * cnt;
        map.set(key, cur);
      });
    }));
    const groups = {};
    map.forEach((v) => { const c = catOf(v.name); (groups[c] = groups[c] || []).push(v); });
    Object.values(groups).forEach((g) => g.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
    const order = CATS.map((c) => c[0]).concat('Outros');
    return order.filter((c) => groups[c]).map((c) => ({ cat: c, items: groups[c] }));
  }

  function viewShop() {
    const meals = shopMeals();
    const groups = aggregate();
    const custom = state.shopping.custom;
    const all = groups.flatMap((g) => g.items.map((i) => i.key)).concat(custom.map((c) => 'c:' + c.id));
    const checked = all.filter((k) => state.shopping.checked[k]).length;
    const planned = meals.reduce((a, m) => a + m.options.reduce((b, o) => b + (state.shopping.counts[o.id] || 0), 0), 0);

    const planHtml = meals.map((m) => {
      const n = daysPerWeek(m);
      const s = m.options.reduce((a, o) => a + (state.shopping.counts[o.id] || 0), 0);
      return `<div class="plan-meal"><h3>${esc(m.name)} <span class="${s === n ? 'ok' : ''}">${s}/${n} dias</span></h3>
        ${m.options.filter((o) => (o.items || []).length).map((o) => `<div class="plan-row"><span class="grow">${esc(o.name)}</span>
          <span class="stepper"><button type="button" data-action="cnt-dec" data-opt="${o.id}" aria-label="Menos">${ic('minus', 'ic-sm')}</button>
          <output>${state.shopping.counts[o.id] || 0}</output>
          <button type="button" data-action="cnt-inc" data-opt="${o.id}" aria-label="Mais">${ic('plus', 'ic-sm')}</button></span></div>`).join('')}
      </div>`;
    }).join('<hr style="border:0;border-top:1px solid var(--line);margin:0">');

    const listHtml = groups.map((g) => `<div class="shop-group"><h3>${esc(g.cat)}</h3>
      ${g.items.map((it) => { const q = fmtQty(it.qty, it.unit, it.name); const on = !!state.shopping.checked[it.key]; return `
        <label class="shop-item ${on ? 'is-checked' : ''}"><input type="checkbox" data-action="toggle-buy" data-key="${esc(it.key)}" ${on ? 'checked' : ''}>
          <span class="grow">${esc(it.name)}</span><span class="qty">${q.main || '<small>a gosto</small>'}${q.sub ? `<small>${q.sub}</small>` : ''}</span></label>`; }).join('')}</div>`).join('');

    const customHtml = custom.length ? `<div class="shop-group"><h3>Itens avulsos</h3>${custom.map((c) => { const on = !!state.shopping.checked['c:' + c.id]; return `
      <div class="shop-item ${on ? 'is-checked' : ''}"><input type="checkbox" data-action="toggle-buy" data-key="c:${c.id}" ${on ? 'checked' : ''} aria-label="${esc(c.name)}">
        <span class="grow">${esc(c.name)}</span><button class="icon-btn icon-btn-sm danger" type="button" data-action="delete-custom" data-id="${c.id}" aria-label="Remover">${ic('x')}</button></div>`; }).join('')}</div>` : '';

    return `
      <section class="card">
        <div class="card-pad row-between" style="padding-bottom:${ui.shopPlanOpen ? '6px' : '18px'}">
          <div><strong>Cardápio da semana</strong><div class="small muted">${planned ? `${planned} refeições planejadas` : 'Escolha quantas vezes vai fazer cada opção'}</div></div>
          <button class="btn btn-sm" type="button" data-action="toggle-shop-plan">${ui.shopPlanOpen ? 'Fechar' : 'Planejar'}</button>
        </div>
        ${ui.shopPlanOpen ? `<div class="card-pad plan-grid" style="padding-top:8px">
          <div class="row wrap"><button class="btn btn-sm btn-primary" type="button" data-action="auto-plan">${ic('refresh', 'ic-sm')} Distribuir automaticamente</button>
          <button class="btn btn-sm" type="button" data-action="clear-plan">Zerar</button></div>
          ${planHtml || '<p class="muted small">Nenhuma opção com ingredientes no plano.</p>'}</div>` : ''}
      </section>

      <div class="section">
        <div class="section-head"><h2>Lista</h2><span class="progress-txt">${checked}/${all.length} no carrinho</span></div>
        <div class="card">
          ${listHtml || customHtml ? listHtml + customHtml : `<div class="card-pad"><div class="empty" style="border:0;padding:20px 8px"><strong>Lista vazia</strong>Planeje o cardápio da semana para gerar a lista automaticamente.<br>
            <button class="btn btn-primary" type="button" data-action="auto-plan">Gerar com distribuição automática</button></div></div>`}
          <form class="inline-form" data-form="custom-item"><input class="input input-sm" name="item" maxlength="60" placeholder="Adicionar item avulso (ex.: sabão, café)" aria-label="Item avulso"><button class="btn btn-sm" type="submit">${ic('plus', 'ic-sm')}</button></form>
        </div>
        ${all.length ? `<div class="row wrap" style="margin-top:12px">
          <button class="btn btn-sm" type="button" data-action="share-list">${ic(navigator.share ? 'share' : 'copy', 'ic-sm')} ${navigator.share ? 'Compartilhar' : 'Copiar'} lista</button>
          <button class="btn btn-sm" type="button" data-action="uncheck-all">Desmarcar tudo</button></div>` : ''}
      </div>`;
  }

  function autoPlan() {
    const counts = {};
    shopMeals().forEach((m) => {
      const opts = m.options.filter((o) => (o.items || []).length);
      const n = daysPerWeek(m);
      opts.forEach((o, i) => { counts[o.id] = Math.floor(n / opts.length) + (i < n % opts.length ? 1 : 0); });
    });
    state.shopping.counts = counts;
    state.shopping.checked = {};
    ui.shopPlanOpen = true;
    save(); render();
    toast('Cardápio distribuído na semana');
  }

  function listText() {
    const lines = ['🛒 Lista de compras — Minha Dieta', ''];
    aggregate().forEach((g) => {
      lines.push(`*${g.cat}*`);
      g.items.forEach((it) => { const q = fmtQty(it.qty, it.unit, it.name); lines.push(`${state.shopping.checked[it.key] ? '✔' : '•'} ${it.name}${q.main ? ` — ${q.main}` : ''}`); });
      lines.push('');
    });
    if (state.shopping.custom.length) {
      lines.push('*Itens avulsos*');
      state.shopping.custom.forEach((c) => lines.push(`${state.shopping.checked['c:' + c.id] ? '✔' : '•'} ${c.name}`));
    }
    return lines.join('\n').trim();
  }

  /* ================= Calendário (.ics) ================= */
  const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const icsEsc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const icsFold = (line) => {
    const out = [];
    let cur = '';
    for (const ch of line) {
      if (new TextEncoder().encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
      cur += ch;
    }
    out.push(cur);
    return out.join('\r\n ');
  };
  const icsStamp = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;

  // Agrupa (refeição, horário) → dias da semana, para gerar um evento recorrente por combinação.
  function calendarSlots(includeTraining) {
    const map = state.settings.weekdayMap;
    const slots = [];
    const add = (key, title, time, wd, desc) => {
      let sl = slots.find((x) => x.key === key && x.time === time);
      if (!sl) { sl = { key, title, time, days: [], desc }; slots.push(sl); }
      if (!sl.days.includes(wd)) sl.days.push(wd);
    };
    state.meals.forEach((m) => {
      const opts = m.options.map((o) => `• ${o.name} (${optRange(o)})`).join('\n');
      const desc = `${m.target ? `Meta: ${fmt(m.target)} kcal\n` : ''}${opts}${m.note ? `\n\n${m.note}` : ''}`;
      map.forEach((dt, wd) => {
        if (m.days && !m.days.includes(dt)) return;
        const t = m.times && m.times[dt];
        if (t) add(m.id, m.name, t, wd, desc);
      });
    });
    if (includeTraining) map.forEach((dt, wd) => { const d = dayType(dt); if (d && d.training) add('treino', 'Treino', d.training, wd, ''); });
    return slots.sort((a, b) => a.time.localeCompare(b.time));
  }

  function buildICS({ includeTraining, alarm, duration }) {
    const now = new Date();
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Minha Dieta//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Minha Dieta'];
    const slots = calendarSlots(includeTraining);
    slots.forEach((sl) => {
      // Primeira ocorrência: o próximo dia (a partir de hoje) que esteja na lista.
      let first = todayISO();
      for (let i = 0; i < 7; i++) { const di = addDays(todayISO(), i); if (sl.days.includes(fromISO(di).getDay())) { first = di; break; } }
      const [hh, mm] = sl.time.split(':').map(Number);
      const start = fromISO(first); start.setHours(hh, mm, 0, 0);
      const end = new Date(start.getTime() + duration * 60000);
      const local = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
      const byday = sl.days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => ICS_DAYS[d]).join(',');
      lines.push('BEGIN:VEVENT',
        `UID:${sl.key}-${sl.time.replace(':', '')}-${byday.replace(/,/g, '')}@minha-dieta`,
        `DTSTAMP:${icsStamp(now)}`,
        `DTSTART:${local(start)}`,
        `DTEND:${local(end)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byday}`,
        `SUMMARY:${icsEsc((sl.key === 'treino' ? '🏋️ ' : '🍽️ ') + sl.title)}`);
      if (sl.desc) lines.push(`DESCRIPTION:${icsEsc(sl.desc)}`);
      if (alarm != null) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(sl.title)}`, `TRIGGER:-PT${alarm}M`, 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return { text: lines.map(icsFold).join('\r\n') + '\r\n', count: slots.length, slots };
  }

  function openCalendarExport() {
    const byDays = (days) => days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DOW[d].toLowerCase()).join(', ');
    const preview = (inc) => {
      const sl = calendarSlots(inc);
      return sl.length ? `<ul class="list">${sl.map((x) => `<li><b class="tnum" style="width:46px">${esc(x.time)}</b><span class="grow">${esc(x.title)}</span><span class="small muted">${esc(byDays(x.days))}</span></li>`).join('')}</ul>`
        : '<p class="muted small" style="padding:14px">Nenhuma refeição com horário definido.</p>';
    };
    const body = `
      <p class="muted small">Gera um arquivo de calendário com as refeições se repetindo toda semana, cada uma nos dias e horários do seu plano. Refeições com horário livre (como nos dias de descanso) não entram.</p>
      <div class="grid-2">
        <label class="field"><span>Avisar</span><select class="select" name="alarm">
          <option value="0">Na hora</option><option value="5">5 min antes</option><option value="10" selected>10 min antes</option><option value="15">15 min antes</option><option value="30">30 min antes</option><option value="">Sem aviso</option></select></label>
        <label class="field"><span>Duração do evento</span><select class="select" name="duration">
          <option value="15" selected>15 min</option><option value="30">30 min</option><option value="45">45 min</option></select></label>
      </div>
      <label class="check"><input type="checkbox" name="training" checked> Incluir horários de treino</label>
      <div class="field"><span>Eventos que serão criados</span><div class="card" id="ics-preview">${preview(true)}</div></div>
      <div class="callout callout-info">${ic('info')}<div><strong>Como usar:</strong> no iPhone, abra o arquivo e toque em "Adicionar tudo". No Google Agenda, use Configurações › Importar e exportar (pelo computador). O Google pode ignorar o aviso do arquivo e usar a notificação padrão da agenda.</div></div>`;
    openModal({
      title: 'Exportar para o calendário', body,
      footer: '<button class="btn" type="button" data-close>Cancelar</button><button class="btn btn-primary" type="button" data-m="go">' + ic('download', 'ic-sm') + ' Baixar arquivo .ics</button>',
      onMount(root) {
        $('[name=training]', root).addEventListener('change', (ev) => { $('#ics-preview', root).innerHTML = preview(ev.target.checked); });
        $('[data-m=go]', root).addEventListener('click', async () => {
          const a = $('[name=alarm]', root).value;
          const res = buildICS({ includeTraining: $('[name=training]', root).checked, alarm: a === '' ? null : Number(a), duration: Number($('[name=duration]', root).value) });
          if (!res.count) { toast('Nenhum horário para exportar'); return; }
          const file = new File([res.text], 'minha-dieta-horarios.ics', { type: 'text/calendar' });
          const touch = window.matchMedia('(pointer: coarse)').matches;
          if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file], title: 'Horários da dieta' }); closeModal(); return; } catch (e) { if (e.name === 'AbortError') return; }
          }
          downloadBlob(file, file.name);
          closeModal();
          toast(`${res.count} eventos exportados`);
        });
      }
    });
  }

  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ================= Ajustes ================= */
  function openSettings() {
    const s = state.settings;
    const body = `
      <div class="form-section"><h3>Metas</h3>
        <div class="grid-2">
          <label class="field"><span>Calorias por dia (kcal)</span><input class="input" name="metaKcal" inputmode="numeric" value="${esc(s.metaKcal)}"></label>
          <label class="field"><span>Proteína por dia (g)</span><input class="input" name="metaProt" inputmode="numeric" value="${esc(s.metaProt ?? '')}"></label>
          <label class="field"><span>Ganho semanal mín. (g)</span><input class="input" name="gainMin" inputmode="numeric" value="${esc(s.gainMin)}"></label>
          <label class="field"><span>Ganho semanal máx. (g)</span><input class="input" name="gainMax" inputmode="numeric" value="${esc(s.gainMax)}"></label>
        </div>
        <label class="field" style="margin-top:12px"><span>Perfil</span><input class="input" name="profile" maxlength="120" value="${esc(s.profile || '')}"></label>
      </div>
      <div class="form-section"><h3>Tipos de dia</h3>
        <p class="hint" style="margin-bottom:8px">Nome e horário do treino (vazio = sem treino).</p>
        ${state.dayTypes.map((d) => `<div class="daytime-row"><input class="input input-sm" name="dtname-${d.id}" maxlength="40" value="${esc(d.name)}" aria-label="Nome do tipo de dia">
          <input class="input input-sm" type="time" name="dttrain-${d.id}" value="${esc(d.training || '')}" aria-label="Horário do treino"></div>`).join('')}
      </div>
      <div class="form-section"><h3>Semana padrão</h3>
        <div class="grid-2">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<label class="field"><span>${DOW_LONG[i]}</span>
          <select class="select input-sm" name="wd-${i}">${state.dayTypes.map((d) => `<option value="${d.id}" ${s.weekdayMap[i] === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>`).join('')}</div>
      </div>
      <div class="form-section"><h3>Lembretes</h3>
        <p class="hint" style="margin-bottom:10px">Exporte os horários das refeições para o calendário do celular e receba avisos.</p>
        <button class="btn btn-sm" type="button" data-m="ics">${ic('clock', 'ic-sm')} Exportar para o calendário</button>
      </div>
      <div class="form-section"><h3>Backup e dados</h3>
        <p class="hint" style="margin-bottom:10px">Os dados ficam só neste aparelho. Exporte um backup de vez em quando.</p>
        <div class="row wrap">
          <button class="btn btn-sm" type="button" data-m="export">${ic('download', 'ic-sm')} Exportar backup</button>
          <label class="btn btn-sm">${ic('upload', 'ic-sm')} Importar backup<input type="file" accept="application/json,.json" data-m="import" hidden></label>
        </div>
        <div class="row wrap" style="margin-top:10px">
          <button class="btn btn-sm btn-danger" type="button" data-m="reset-plan">${ic('refresh', 'ic-sm')} Restaurar plano original</button>
          <button class="btn btn-sm btn-danger" type="button" data-m="wipe">${ic('trash', 'ic-sm')} Apagar tudo</button>
        </div>
      </div>`;
    openModal({
      title: 'Ajustes', size: 'modal-lg', body,
      footer: '<button class="btn" data-close type="button">Cancelar</button><button class="btn btn-primary" type="button" data-m="save">Salvar ajustes</button>',
      onMount(root) {
        root.addEventListener('click', async (ev) => {
          const b = ev.target.closest('[data-m]');
          if (!b) return;
          const m = b.dataset.m;
          if (m === 'save') {
            s.metaKcal = num($('[name=metaKcal]', root).value) || s.metaKcal;
            s.metaProt = num($('[name=metaProt]', root).value);
            s.gainMin = num($('[name=gainMin]', root).value) ?? s.gainMin;
            s.gainMax = num($('[name=gainMax]', root).value) ?? s.gainMax;
            if (s.gainMin > s.gainMax) [s.gainMin, s.gainMax] = [s.gainMax, s.gainMin];
            s.profile = $('[name=profile]', root).value.trim();
            state.dayTypes.forEach((d) => {
              d.name = $(`[name="dtname-${d.id}"]`, root).value.trim() || d.name;
              d.training = $(`[name="dttrain-${d.id}"]`, root).value;
            });
            for (let i = 0; i < 7; i++) s.weekdayMap[i] = $(`[name="wd-${i}"]`, root).value;
            save(); closeModal(); render(); toast('Ajustes salvos');
          }
          if (m === 'ics') { closeModal(); openCalendarExport(); return; }
          if (m === 'export') {
            downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), `minha-dieta-backup-${todayISO()}.json`);
            toast('Backup exportado');
          }
          if (m === 'reset-plan') {
            if (!(await confirmDialog({ title: 'Restaurar plano original?', text: 'Refeições, opções, metas e tipos de dia voltam ao PDF original. Seus registros e pesagens são mantidos.', ok: 'Restaurar', danger: true }))) return;
            const undo = snapshot();
            const f = freshState();
            state.meals = f.meals; state.dayTypes = f.dayTypes; state.settings = f.settings;
            save(); closeModal(); render(); toast('Plano original restaurado', undo);
          }
          if (m === 'wipe') {
            if (!(await confirmDialog({ title: 'Apagar todos os dados?', text: 'Remove plano, registros, pesagens e lista de compras deste aparelho. Exporte um backup antes se quiser guardar.', ok: 'Apagar tudo', danger: true }))) return;
            const undo = snapshot();
            state = freshState();
            save(); closeModal(); render(); toast('Dados apagados', undo);
          }
        });
        $('[data-m=import]', root).addEventListener('change', async (ev) => {
          const file = ev.target.files[0];
          if (!file) return;
          try {
            const data = JSON.parse(await file.text());
            if (!data || !Array.isArray(data.meals) || !data.settings || !Array.isArray(data.dayTypes)) throw new Error('formato');
            if (!(await confirmDialog({ title: 'Importar backup?', text: 'Os dados atuais deste aparelho serão substituídos pelos do arquivo.', ok: 'Importar' }))) return;
            const undo = snapshot();
            state = migrate(data);
            save(); closeModal(); render(); toast('Backup importado', undo);
          } catch (e) {
            toast('Arquivo inválido: não é um backup do Minha Dieta.');
          }
          ev.target.value = '';
        });
      }
    });
  }

  /* ================= Modal, confirmação e toast ================= */
  let lastFocus = null;
  function openModal({ title, body, footer = '', size = '', onMount }) {
    const root = $('#modal-root');
    lastFocus = document.activeElement;
    root.innerHTML = `<div class="modal-backdrop" data-close></div>
      <div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header class="modal-head"><h2 id="modal-title">${esc(title)}</h2><button class="icon-btn" type="button" data-close aria-label="Fechar">${ic('x')}</button></header>
        <div class="modal-body">${body}</div>
        ${footer ? `<footer class="modal-foot">${footer}</footer>` : ''}
      </div>`;
    root.classList.add('open');
    document.body.classList.add('no-scroll');
    $$('[data-close]', root).forEach((b) => b.addEventListener('click', closeModal));
    const m = $('.modal', root);
    if (onMount) onMount(m);
    setTimeout(() => { const f = $('[autofocus]', m) || $('.modal-head .icon-btn', m); if (f && window.matchMedia('(min-width: 640px)').matches) f.focus(); }, 60);
  }
  function closeModal() {
    const root = $('#modal-root');
    if (root._onClose) { const fn = root._onClose; root._onClose = null; fn(); }
    root.classList.remove('open');
    root.innerHTML = '';
    document.body.classList.remove('no-scroll');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  function confirmDialog({ title, text, ok = 'Confirmar', danger = false }) {
    return new Promise((resolve) => {
      let answered = false;
      openModal({
        title, size: 'modal-sm', body: `<p class="muted">${esc(text)}</p>`,
        footer: `<button class="btn" type="button" data-close>Cancelar</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-m="ok">${esc(ok)}</button>`,
        onMount(root) {
          $('#modal-root')._onClose = () => { if (!answered) resolve(false); };
          $('[data-m=ok]', root).addEventListener('click', () => { answered = true; closeModal(); resolve(true); });
        }
      });
    });
  }
  let toastTimer;
  function toast(msg, undo) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Desfazer</button>' : ''}`;
    if (undo) t.querySelector('button').addEventListener('click', () => { undo(); t.classList.remove('show'); toast('Desfeito'); });
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 6000 : 2600);
  }

  /* ================= Ações ================= */
  const actions = {
    'open-settings': () => openSettings(),
    'export-ics': () => openCalendarExport(),
    'date-prev': () => { ui.date = addDays(ui.date, -1); render(); },
    'date-next': () => { ui.date = addDays(ui.date, 1); render(); },
    'date-today': () => { ui.date = todayISO(); render(); },
    'date-set': (el) => { ui.date = el.dataset.date; render(); },
    'change-daytype': () => openDayTypePicker(),
    'quick-log': (el) => quickLog(el.dataset.meal, el.dataset.opt),
    'log-meal': (el) => openLogSheet(el.dataset.meal),
    'edit-entry': (el) => openLogSheet(null, el.dataset.id),

    'toggle-meal': (el) => { const id = el.dataset.meal; ui.open.has(id) ? ui.open.delete(id) : ui.open.add(id); render(); },
    'toggle-all': () => { if (ui.open.size) ui.open.clear(); else state.meals.forEach((m) => ui.open.add(m.id)); render(); },
    'meal-up': (el) => moveMeal(el.dataset.meal, -1),
    'meal-down': (el) => moveMeal(el.dataset.meal, 1),
    'add-meal': () => openMealEditor(null),
    'edit-meal': (el) => openMealEditor(el.dataset.meal),
    'delete-meal': async (el) => {
      const m = mealById(el.dataset.meal);
      if (!m) return;
      if (!(await confirmDialog({ title: `Excluir "${m.name}"?`, text: `A refeição e suas ${m.options.length} opções saem do plano. Registros antigos continuam no histórico.`, ok: 'Excluir', danger: true }))) return;
      const undo = snapshot();
      state.meals = state.meals.filter((x) => x.id !== m.id);
      save(); render(); toast('Refeição excluída', undo);
    },
    'add-option': (el) => openOptionEditor(el.dataset.meal, null),
    'edit-option': (el) => openOptionEditor(el.dataset.meal, el.dataset.opt),
    'dup-option': (el) => {
      const m = mealById(el.dataset.meal);
      const i = m.options.findIndex((o) => o.id === el.dataset.opt);
      if (i < 0) return;
      const copy = clone(m.options[i]); copy.id = uid(); copy.name += ' (cópia)';
      m.options.splice(i + 1, 0, copy);
      save(); render(); toast('Opção duplicada');
    },
    'delete-option': (el) => {
      const m = mealById(el.dataset.meal);
      const o = m && m.options.find((x) => x.id === el.dataset.opt);
      if (!o) return;
      const undo = snapshot();
      m.options = m.options.filter((x) => x.id !== o.id);
      save(); render(); toast(`"${o.name}" excluída`, undo);
    },

    'apply-bump': () => {
      const undo = snapshot();
      state.settings.metaKcal = (num(state.settings.metaKcal) || 0) + 150;
      state.settings.lastBump = todayISO();
      save(); render(); toast(`Meta ajustada para ${fmt(state.settings.metaKcal)} kcal`, undo);
    },
    'edit-weight': (el) => {
      const w = state.weights.find((x) => x.date === el.dataset.date);
      if (!w) return;
      openModal({
        title: `Pesagem de ${shortDate(w.date)}`, size: 'modal-sm',
        body: `<label class="field"><span>Peso (kg)</span><input class="input" name="kg" inputmode="decimal" value="${fmt(w.kg, 2)}" autofocus></label>`,
        footer: '<button class="btn" type="button" data-close>Cancelar</button><button class="btn btn-primary" type="button" data-m="ok">Salvar</button>',
        onMount(root) {
          $('[data-m=ok]', root).addEventListener('click', () => {
            const inp = $('[name=kg]', root), kg = num(inp.value);
            if (!kg || kg < 20 || kg > 400) { inp.classList.add('is-invalid'); return; }
            closeModal(); saveWeight(w.date, kg);
          });
        }
      });
    },
    'delete-weight': (el) => {
      const undo = snapshot();
      state.weights = state.weights.filter((w) => w.date !== el.dataset.date);
      save(); render(); toast('Pesagem excluída', undo);
    },

    'toggle-shop-plan': () => { ui.shopPlanOpen = !ui.shopPlanOpen; render(); },
    'cnt-inc': (el) => { const c = state.shopping.counts; c[el.dataset.opt] = Math.min(21, (c[el.dataset.opt] || 0) + 1); save(); render(); },
    'cnt-dec': (el) => { const c = state.shopping.counts; c[el.dataset.opt] = Math.max(0, (c[el.dataset.opt] || 0) - 1); save(); render(); },
    'auto-plan': () => autoPlan(),
    'clear-plan': () => { const undo = snapshot(); state.shopping.counts = {}; state.shopping.checked = {}; save(); render(); toast('Cardápio zerado', undo); },
    'uncheck-all': () => { state.shopping.checked = {}; save(); render(); },
    'delete-custom': (el) => { state.shopping.custom = state.shopping.custom.filter((c) => c.id !== el.dataset.id); save(); render(); },
    'share-list': async () => {
      const text = listText();
      if (navigator.share) { try { await navigator.share({ title: 'Lista de compras', text }); } catch (e) { /* cancelado */ } return; }
      try { await navigator.clipboard.writeText(text); toast('Lista copiada'); }
      catch (e) { toast('Não foi possível copiar'); }
    }
  };

  function moveMeal(id, dir) {
    const i = state.meals.findIndex((m) => m.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= state.meals.length) return;
    [state.meals[i], state.meals[j]] = [state.meals[j], state.meals[i]];
    save(); render();
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-action]');
    if (!el || el.closest('#modal-root') || el.tagName === 'INPUT') return;
    const fn = actions[el.dataset.action];
    if (fn) { ev.preventDefault(); fn(el, ev); }
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.dataset.action === 'toggle-buy') {
      state.shopping.checked[el.dataset.key] = el.checked;
      if (!el.checked) delete state.shopping.checked[el.dataset.key];
      save(); render();
    }
  });
  document.addEventListener('submit', (ev) => {
    const f = ev.target;
    if (f.dataset.form === 'weight') {
      ev.preventDefault();
      const kgEl = f.elements.kg, kg = num(kgEl.value), date = f.elements.date.value;
      const ok = kg && kg >= 20 && kg <= 400 && date;
      kgEl.classList.toggle('is-invalid', !ok);
      if (!ok) { kgEl.focus(); return; }
      saveWeight(date, Math.round(kg * 100) / 100);
    }
    if (f.dataset.form === 'custom-item') {
      ev.preventDefault();
      const v = f.elements.item.value.trim();
      if (!v) return;
      state.shopping.custom.push({ id: uid(), name: v });
      save(); render();
      const inp = $('[data-form=custom-item] [name=item]'); if (inp) inp.focus();
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && $('#modal-root').classList.contains('open')) closeModal();
  });

  // Ao voltar para o app num novo dia, a tela "Hoje" acompanha a data.
  let lastSeenToday = todayISO();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const t = todayISO();
    if (t !== lastSeenToday) { if (ui.date === lastSeenToday) ui.date = t; lastSeenToday = t; render(); }
  });

  /* ================= Início ================= */
  readHash();
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();

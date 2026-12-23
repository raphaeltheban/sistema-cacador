// Aba Treinos: meus treinos, planos prontos, biblioteca e montador.
import * as core from './core.js';
import { PLANS } from './plans.js';
import { records } from './stats.js';
import { $, dayPicker, daysText, esc, icon, lineChart, num, options, plural, shortDay } from './ui.js';

const PAGE = 30;
const MUSCLES = ['Peito', 'Costas (dorsais)', 'Costas (meio)', 'Lombar', 'Trapézio', 'Ombros', 'Bíceps', 'Tríceps',
  'Antebraços', 'Abdômen', 'Quadríceps', 'Posterior de coxa', 'Glúteos', 'Adutores', 'Abdutores', 'Panturrilhas', 'Pescoço'];
const SECTIONS = { meus: 'Meus treinos', planos: 'Planos', exercicios: 'Exercícios' };
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const same = (list) => Object.fromEntries(list.map((x) => [x, x]));
const defaultReps = (x) => (x.type === 'alongamento' ? '30 s' : x.type === 'cardio' ? '5 min' : '10');

export function createGym(ctx) {
  let library = null;
  let loading = false;
  let failed = false;
  let section = 'meus';
  let open = null; // id do treino aberto
  let draft = null; // treino em montagem
  let picking = false;
  let limit = PAGE;
  const filter = { q: '', equip: '', muscle: '', type: '' };
  const clearFilter = () => Object.assign(filter, { q: '', equip: '', muscle: '', type: '' });

  async function load() {
    if (library || loading) return;
    loading = true;
    failed = false;
    try {
      const res = await fetch('data/exercises.json');
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      for (const x of data) x.search = plain(`${x.name} ${x.en}`);
      library = data;
    } catch { failed = true; }
    loading = false;
    ctx.render();
  }

  const all = () => [...ctx.state.customs, ...(library ?? [])];
  const find = (id) => all().find((x) => x.id === id)
    ?? { id, name: 'Exercício', equip: 'outros', type: 'forca', muscles: [], also: [], steps: [], media: false };
  const media = (x) => `media/${encodeURIComponent(x.id)}.webp`;
  const thumb = (x) => (x.media ? `<img class="thumb" src="${media(x)}" alt="" loading="lazy" width="72" height="54">` : `<span class="thumb">${icon('FOR')}</span>`);
  const isPicked = (id) => draft.items.some((i) => i.ex === id);
  // Guarda as animações do treino para usar sem internet.
  const keepOffline = (ids) => ids.map(find).filter((x) => x.media).forEach((x) => fetch(media(x)).catch(() => {}));

  // ---- Biblioteca ----
  function resultsHtml() {
    const words = plain(filter.q).split(/\s+/).filter(Boolean);
    const list = all().filter((x) => {
      const hay = x.search ?? plain(x.name);
      return words.every((w) => hay.includes(w)) && (!filter.equip || x.equip === filter.equip)
        && (!filter.muscle || x.muscles.includes(filter.muscle)) && (!filter.type || x.type === filter.type);
    });
    return `<p class="dim" role="status">${plural(list.length, 'exercício', 'exercícios')}</p>
      ${list.slice(0, limit).map((x) => `<div class="exrow"><button class="exinfo" data-act="detail" data-id="${esc(x.id)}">${thumb(x)}
          <span><b>${esc(x.name)}</b><small>${esc(x.muscles.join(', '))} · ${core.EQUIPS[x.equip]}</small></span></button>
        ${picking ? `<button class="iconbtn pick" data-act="pick" data-id="${esc(x.id)}" aria-pressed="${isPicked(x.id)}"
          aria-label="${isPicked(x.id) ? 'Remover' : 'Adicionar'} ${esc(x.name)}">${icon(isPicked(x.id) ? 'check' : 'plus')}</button>` : ''}</div>`).join('')}
      ${list.length > limit ? '<button class="btn wide" data-act="more">Mostrar mais</button>' : ''}
      ${list.length ? '' : '<p class="empty">Nada com esses filtros. Mude a busca ou crie o exercício.</p>'}`;
  }

  const libraryHtml = () => `<div class="stack filters">
      <input type="search" data-filter="q" placeholder="Buscar exercício" aria-label="Buscar exercício" value="${esc(filter.q)}">
      <select data-filter="equip" aria-label="Equipamento">${options({ '': 'Todos os equipamentos', ...core.EQUIPS }, filter.equip)}</select>
      <div class="pair"><select data-filter="muscle" aria-label="Músculo">${options({ '': 'Músculos', ...same(MUSCLES) }, filter.muscle)}</select>
      <select data-filter="type" aria-label="Tipo">${options({ '': 'Tipos', ...core.TYPES }, filter.type)}</select></div></div>
    <div id="results">${resultsHtml()}</div>
    <button class="btn wide" data-act="custom">${icon('plus')}Criar exercício</button>`;

  // ---- Treinos e planos ----
  function mineHtml() {
    const { state, today } = ctx;
    const running = state.active && `<button class="callout" data-act="session-open">${icon('play')}<span><b>${esc(state.active.title)}</b><small>Em andamento. Toque para continuar.</small></span>${icon('next')}</button>`;
    const list = state.workouts.map((w) => {
      const { cleared } = core.workoutView(state, w, today);
      const isToday = w.days.includes(core.weekday(today));
      return `<button class="line-row" data-act="workout-open" data-id="${esc(w.id)}"><span><b>${esc(w.title)}</b>
        <small>${plural(w.items.length, 'exercício', 'exercícios')}${w.days.length ? ` · ${daysText(w.days)}` : ''}</small></span>
        ${cleared ? '<span class="tag ok">Feito hoje</span>' : isToday ? '<span class="tag">Hoje</span>' : icon('next')}</button>`;
    }).join('');
    return `${running || ''}${list ? `<div class="group">${list}</div>` : '<div class="blank"><h2>Monte seu primeiro treino</h2><p class="dim">Comece por um plano pronto e ajuste depois, ou escolha seus exercícios.</p></div>'}
      <button class="btn ${list ? 'main' : ''} wide" data-act="workout-new">${icon('plus')}Montar treino</button>
      ${list ? '' : '<button class="btn main wide" data-act="gym-section" data-id="planos">Ver planos prontos</button>'}`;
  }

  const plansHtml = () => `<p class="note">Comece com cargas leves e pare se sentir dor. Tudo pode ser alterado depois.</p>
    ${PLANS.map((p) => `<section class="plan"><h2>${p.title}</h2><p class="dim">${p.where} · ${p.level} · ${p.days} dias por semana</p><p>${p.about}</p>
      ${p.workouts.map((w) => `<details><summary><span>${w.title}</span><small>${daysText(w.days)}</small></summary><ul class="plain">${w.items.map(([ex, sets, reps]) =>
      `<li class="row"><span>${esc(find(ex).name)}</span><span class="dim num">${sets} × ${reps}</span></li>`).join('')}</ul></details>`).join('')}
      ${core.hasPlan(ctx.state, p) ? `<p class="ok">${icon('check')}Já está nos seus treinos</p>` : `<button class="btn wide" data-act="plan" data-id="${p.id}">Usar este plano</button>`}</section>`).join('')}`;

  function workoutHtml(w) {
    const v = core.workoutView(ctx.state, w, ctx.today);
    const again = ctx.state.sessions.some((s) => s.workout === w.id && s.on === ctx.today);
    return `<header class="session"><button class="iconbtn" data-act="workout-back" aria-label="Voltar">${icon('back')}</button>
        <div><h1>${esc(w.title)}</h1><p class="dim">${plural(w.items.length, 'exercício', 'exercícios')}${w.days.length ? ` · ${daysText(w.days)}` : ''}</p></div>
        <button class="btn small" data-act="workout-edit" data-id="${esc(w.id)}">Editar</button></header>
      ${v.cleared ? `<p class="ok">${icon('check')}Concluído hoje</p>` : ''}
      ${w.items.length ? '' : '<p class="empty">Este treino está vazio. Toque em Editar para adicionar exercícios.</p>'}
      ${w.items.map((i) => {
        const x = find(i.ex);
        return `<div class="exrow"><button class="exinfo" data-act="detail" data-id="${esc(x.id)}">${thumb(x)}<span><b>${esc(x.name)}</b><small class="num">${i.sets} × ${esc(i.reps)}</small></span>${icon('next')}</button></div>`;
      }).join('')}
      <div class="sticky">${ctx.state.active ? '<button class="btn main wide" data-act="session-open">Continuar treino em andamento</button>'
      : `<button class="btn main wide" data-act="workout-start" data-id="${esc(w.id)}" ${w.items.length ? '' : 'disabled'}>${icon('play')}${again ? 'Reabrir treino de hoje' : 'Começar treino'}</button>`}</div>`;
  }

  const draftHtml = () => `<header class="page"><h1>${draft.isNew ? 'Montar treino' : 'Editar treino'}</h1></header>
    <div class="stack"><label class="field">Nome do treino<input data-draft="title" maxlength="60" autocomplete="off" placeholder="Ex.: Peito e tríceps" value="${esc(draft.title)}"></label>
    <div class="field">Dias da semana (opcional)<div data-draftdays>${dayPicker(draft.days)}</div></div></div>
    ${draft.items.map((i, n) => {
      const x = find(i.ex);
      return `<section class="exercise"><div class="exinfo">${thumb(x)}<span><b>${esc(x.name)}</b></span>
          <button class="iconbtn" data-act="item-drop" data-id="${n}" aria-label="Remover ${esc(x.name)}">${icon('close')}</button></div>
        <div class="controls"><label>Séries<input data-draft="sets" data-n="${n}" inputmode="numeric" maxlength="2" value="${i.sets || ''}"></label>
          <label>Repetições ou tempo<input data-draft="reps" data-n="${n}" maxlength="20" autocomplete="off" value="${esc(i.reps)}"></label>
          <button class="iconbtn" data-act="item-up" data-id="${n}" aria-label="Subir" ${n ? '' : 'disabled'}>${icon('up')}</button>
          <button class="iconbtn" data-act="item-down" data-id="${n}" aria-label="Descer" ${n < draft.items.length - 1 ? '' : 'disabled'}>${icon('down')}</button></div></section>`;
    }).join('')}
    <div class="stack"><button class="btn" data-act="picker">${icon('plus')}Adicionar exercícios</button>
    <p id="drafterror" class="error" role="alert" hidden></p>
    <button class="btn main" data-act="draft-save">Salvar treino</button>
    <div class="pair">${draft.isNew ? '' : '<button class="btn danger" data-act="workout-delete">Excluir</button>'}
    <button class="btn ghost ${draft.isNew ? 'wide2' : ''}" data-act="draft-cancel">Cancelar</button></div></div>`;

  function html() {
    if (api.session.open) return api.session.html();
    if (failed && !library) return '<header class="page"><h1>Treinos</h1></header><p class="empty">Não consegui carregar os exercícios. Verifique a internet.</p><button class="btn main wide" data-act="gym-retry">Tentar de novo</button>';
    if (!library) return '<header class="page"><h1>Treinos</h1></header><p class="dim">Carregando exercícios…</p>';
    if (draft && picking) {
      return `<div class="pickbar"><b class="num">${plural(draft.items.length, 'escolhido', 'escolhidos')}</b><button class="btn main small" data-act="picked">Pronto</button></div>${libraryHtml()}`;
    }
    if (draft) return draftHtml();
    const w = ctx.state.workouts.find((x) => x.id === open);
    if (w) return workoutHtml(w);
    return `<div class="seg">${Object.entries(SECTIONS).map(([k, v]) => `<button data-act="gym-section" data-id="${k}" aria-pressed="${k === section}">${v}</button>`).join('')}</div>
      ${{ meus: mineHtml, planos: plansHtml, exercicios: libraryHtml }[section]()}`;
  }

  // ---- Janelas ----
  function detail(id) {
    const x = find(id);
    const own = ctx.state.customs.some((c) => c.id === id);
    const rec = records(ctx.state).find((r) => r.ex === id);
    const targets = ctx.state.workouts.filter((w) => !w.items.some((i) => i.ex === id));
    const d = $('#form');
    d.innerHTML = `<div class="window stack"><h2>${esc(x.name)}</h2>
      ${x.media ? `<div class="anim" role="img" aria-label="Animação: início e fim do movimento"><div style="background-image:url(${media(x)})"></div><div style="background-image:url(${media(x)})"></div></div>` : '<p class="dim">Sem animação para este exercício.</p>'}
      <p><b>${esc(x.muscles.join(', '))}</b>${x.also.length ? `<span class="dim"> · também ${esc(x.also.join(', ').toLowerCase())}</span>` : ''}<br>
      <span class="dim">${core.EQUIPS[x.equip]} · ${core.TYPES[x.type]}</span></p>
      ${rec ? `<div><p class="gold">${icon('trophy')}Recorde: ${num(rec.kg)} kg${rec.reps ? ` × ${rec.reps}` : ''}, em ${shortDay(rec.on)}</p>${rec.history.length > 1 ? lineChart(rec.history.slice(-12)) : ''}</div>` : ''}
      ${x.steps.length ? `<ol>${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      ${!draft && !ctx.state.active && targets.length ? `<label>Adicionar a um treino<select id="addto"><option value="">Escolher treino</option>${targets.map((w) => `<option value="${esc(w.id)}">${esc(w.title)}</option>`).join('')}</select></label>` : ''}
      <div class="pair">${own ? '<button class="btn danger" data-act="custom-delete">Excluir</button>' : ''}<button class="btn main ${own ? '' : 'wide2'}" data-act="close">Fechar</button></div></div>`;
    d.dataset.ex = id;
    const add = $('#addto', d);
    if (add) {
      add.onchange = () => {
        const w = ctx.state.workouts.find((t) => t.id === add.value);
        if (!w) return;
        d.close();
        ctx.commit(core.saveWorkout(ctx.state, { ...w, items: [...w.items, { ex: id, sets: 3, reps: defaultReps(x) }] }), { undo: `Adicionado a ${w.title}` });
      };
    }
    if (!d.open) d.showModal();
    d.scrollTop = 0;
  }

  const customForm = () => ctx.openForm('Criar exercício', `
    <label>Nome<input name="name" required maxlength="80" autocomplete="off" value="${esc(filter.q)}"></label>
    <label>Equipamento<select name="equip">${options(core.EQUIPS, filter.equip || 'corpo')}</select></label>
    <div class="pair"><label>Músculo<select name="muscle">${options(same(MUSCLES), filter.muscle)}</select></label>
    <label>Tipo<select name="type">${options(core.TYPES, filter.type || 'forca')}</select></label></div>
    <label>Como se faz (opcional)<input name="how" maxlength="300" autocomplete="off"></label>`, (data, form) => {
    const name = ctx.field(form, 'name');
    if (!name) return null;
    const how = data.get('how').trim();
    const x = { id: core.newId(), name, equip: data.get('equip'), type: data.get('type'), muscles: [data.get('muscle')], also: [], steps: how ? [how] : [], media: false };
    if (picking) draft.items.push({ ex: x.id, sets: 3, reps: defaultReps(x) });
    clearFilter();
    filter.q = name;
    return core.saveCustom(ctx.state, x);
  });

  function saveDraft() {
    const error = !draft.title.trim() ? 'Dê um nome ao treino.'
      : !draft.items.length ? 'Adicione pelo menos um exercício.'
      : draft.items.some((i) => !Number.isInteger(i.sets) || i.sets < 1 || i.sets > 20) ? 'As séries vão de 1 a 20.'
      : draft.items.some((i) => !i.reps.trim()) ? 'Preencha as repetições ou o tempo de cada exercício.' : '';
    if (error) {
      const p = $('#drafterror');
      p.textContent = error;
      p.hidden = false;
      return;
    }
    const w = { id: draft.id, title: draft.title.trim(), days: draft.days, items: draft.items.map((i) => ({ ...i, reps: i.reps.trim() })) };
    draft = null;
    open = w.id;
    keepOffline(w.items.map((i) => i.ex));
    ctx.commit(core.saveWorkout(ctx.state, w));
    ctx.render({ enter: true });
  }

  const show = (change) => { change(); ctx.render({ enter: true }); };
  const swap = (a, b) => { [draft.items[a], draft.items[b]] = [draft.items[b], draft.items[a]]; ctx.render(); };

  const api = {
    session: null,
    html, find, thumb,
    enter: load,
    close: () => { open = null; },
    onInput({ target }) {
      const { filter: f, draft: key, n } = target.dataset;
      if (f) {
        filter[f] = target.value;
        limit = PAGE;
        $('#results').innerHTML = resultsHtml();
      } else if (key === 'title') draft.title = target.value;
      else if (key === 'sets') draft.items[n].sets = Number(target.value);
      else if (key === 'reps') draft.items[n].reps = target.value;
      else if (target.name === 'day' && draft) draft.days = [...target.closest('.days').querySelectorAll(':checked')].map((c) => Number(c.value));
    },
    actions: {
      'gym-retry': load,
      'gym-section': (b) => show(() => { section = b.dataset.id; limit = PAGE; }),
      'workout-open': (b) => { open = b.dataset.id; draft = null; picking = false; ctx.go('treinos'); },
      'workout-back': () => show(() => { open = null; }),
      'workout-start': (b) => api.session.start(b.dataset.id),
      'workout-new': () => show(() => { draft = { id: core.newId(), title: '', days: [], items: [], isNew: true }; }),
      'workout-edit': (b) => show(() => {
        const w = ctx.state.workouts.find((x) => x.id === b.dataset.id);
        draft = { id: w.id, title: w.title, days: [...w.days], items: w.items.map((i) => ({ ...i })), isNew: false };
      }),
      'workout-delete': () => {
        const { id } = draft;
        draft = null;
        open = null;
        ctx.commit(core.removeWorkout(ctx.state, id), { undo: 'Treino excluído' });
        window.scrollTo(0, 0);
      },
      'draft-cancel': () => show(() => { draft = null; }),
      'draft-save': saveDraft,
      picker: () => show(() => { picking = true; limit = PAGE; clearFilter(); }),
      picked: () => show(() => { picking = false; }),
      pick: ({ dataset: { id } }) => {
        if (isPicked(id)) draft.items = draft.items.filter((i) => i.ex !== id);
        else draft.items.push({ ex: id, sets: 3, reps: defaultReps(find(id)) });
        ctx.render();
      },
      'item-up': ({ dataset: { id } }) => swap(+id, id - 1),
      'item-down': ({ dataset: { id } }) => swap(+id, +id + 1),
      'item-drop': ({ dataset: { id } }) => { draft.items.splice(+id, 1); ctx.render(); },
      more: () => { limit += PAGE; $('#results').innerHTML = resultsHtml(); },
      detail: (b) => detail(b.dataset.id),
      custom: customForm,
      'custom-delete': () => {
        const id = $('#form').dataset.ex;
        $('#form').close();
        if (draft) draft.items = draft.items.filter((i) => i.ex !== id);
        ctx.commit(core.removeCustom(ctx.state, id), { undo: 'Exercício excluído' });
      },
      plan: (b) => {
        const p = PLANS.find((x) => x.id === b.dataset.id);
        keepOffline(p.workouts.flatMap((w) => w.items.map((i) => i[0])));
        section = 'meus';
        ctx.commit(core.addPlan(ctx.state, p));
        ctx.render({ enter: true });
        ctx.toast('Plano adicionado, com os dias da semana já sugeridos.');
      },
    },
  };
  return api;
}

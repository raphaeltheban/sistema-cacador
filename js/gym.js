// Aba Treinos: meus treinos, planos prontos, biblioteca e montador.
import * as core from './core.js';
import { PLANS } from './plans.js';

const PAGE = 30;
const MUSCLES = ['Peito', 'Costas (dorsais)', 'Costas (meio)', 'Lombar', 'Trapézio', 'Ombros', 'Bíceps', 'Tríceps',
  'Antebraços', 'Abdômen', 'Quadríceps', 'Posterior de coxa', 'Glúteos', 'Adutores', 'Abdutores', 'Panturrilhas', 'Pescoço'];
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function createGym({ getState, getToday, commit, render, openForm, text, options, esc, $ }) {
  let library = null;
  let failed = false;
  let section = 'meus'; // meus | planos | exercicios
  let open = null; // id do treino aberto
  let draft = null; // treino em montagem
  let picking = false;
  let limit = PAGE;
  const filter = { q: '', equip: '', muscle: '', type: '' };

  async function load() {
    failed = false;
    try {
      const res = await fetch('data/exercises.json');
      if (!res.ok) throw new Error(res.status);
      library = await res.json();
      for (const x of library) x.search = plain(`${x.name} ${x.en}`);
    } catch { failed = true; }
    render();
  }

  const all = () => [...getState().customs, ...library];
  const find = (id) => all().find((x) => x.id === id)
    ?? { id, name: 'Exercício não encontrado', equip: 'outros', type: 'forca', muscles: [], also: [], steps: [], media: false };
  const media = (x) => `media/${encodeURIComponent(x.id)}.webp`;
  const thumb = (x) => (x.media
    ? `<img class="thumb" src="${media(x)}" alt="" loading="lazy" width="66" height="44">`
    : '<span class="thumb"></span>');
  const dose = (i) => `${i.sets} × ${esc(i.reps)}`;
  const isPicked = (id) => draft.items.some((i) => i.ex === id);

  // ---- Listas ----
  function results() {
    const words = plain(filter.q).split(/\s+/).filter(Boolean);
    return all().filter((x) => {
      const hay = x.search ?? plain(x.name);
      return words.every((w) => hay.includes(w)) && (!filter.equip || x.equip === filter.equip)
        && (!filter.muscle || x.muscles.includes(filter.muscle)) && (!filter.type || x.type === filter.type);
    });
  }

  function resultsHtml() {
    const list = results();
    return `<p class="dim" role="status">${list.length === 1 ? '1 exercício' : `${list.length} exercícios`}</p>
      ${list.slice(0, limit).map((x) => `<div class="exrow">
        <button class="exinfo" data-gym="detail" data-id="${esc(x.id)}">${thumb(x)}
          <span><b>${esc(x.name)}</b><small class="dim">${esc(x.muscles.join(', '))} · ${core.EQUIPS[x.equip]}</small></span></button>
        ${picking ? `<button class="btn small pick" data-gym="pick" data-id="${esc(x.id)}" aria-pressed="${isPicked(x.id)}"
          aria-label="${isPicked(x.id) ? 'Remover' : 'Adicionar'} ${esc(x.name)}">${isPicked(x.id) ? '✓' : '+'}</button>` : ''}</div>`).join('')}
      ${list.length > limit ? '<button class="btn wide" data-gym="more">Mostrar mais</button>' : ''}
      ${list.length ? '' : '<p class="dim">Nada com esses filtros. Mude a busca ou crie o exercício.</p>'}`;
  }

  const same = (list) => Object.fromEntries(list.map((x) => [x, x]));
  const libraryHtml = () => `<div class="stack filters">
      <input type="search" data-filter="q" placeholder="Buscar exercício" aria-label="Buscar exercício" value="${esc(filter.q)}">
      <select data-filter="equip" aria-label="Equipamento">${options({ '': 'Todos os equipamentos', ...core.EQUIPS }, filter.equip)}</select>
      <div class="pair"><select data-filter="muscle" aria-label="Músculo">${options({ '': 'Músculos', ...same(MUSCLES) }, filter.muscle)}</select>
      <select data-filter="type" aria-label="Tipo">${options({ '': 'Tipos', ...core.TYPES }, filter.type)}</select></div></div>
    <div id="results">${resultsHtml()}</div>
    <button class="btn wide" data-gym="custom">Criar exercício</button>`;

  const mineHtml = () => {
    const { workouts } = getState();
    return `${workouts.map((w) => {
      const v = core.workoutView(getState(), w, getToday());
      const status = v.cleared ? 'Concluído hoje' : v.doneCount ? `${v.doneCount} de ${w.items.length} feitos hoje`
        : w.items.length === 1 ? '1 exercício' : `${w.items.length} exercícios`;
      return `<button class="panel card" data-gym="open" data-id="${esc(w.id)}"><h2>${esc(w.title)}</h2>
        <span class="${v.cleared ? 'ok' : 'dim'}">${status}</span></button>`;
    }).join('') || '<p class="dim" style="margin-bottom:12px">Você ainda não tem treinos. Escolha um plano pronto ou monte o seu.</p>'}
    <div class="stack"><button class="btn main" data-gym="new">Montar treino</button>
    ${workouts.length ? '' : '<button class="btn" data-gym="section" data-id="planos">Ver planos prontos</button>'}</div>`;
  };

  const plansHtml = () => `<p class="dim" style="margin-bottom:12px">Comece com cargas leves e pare se sentir dor. Depois de adicionar, você pode mudar tudo.</p>
    ${PLANS.map((p) => `<section class="panel"><h2>${p.title}</h2>
      <p class="dim">${p.where} · ${p.level} · ${p.days} dias por semana</p><p style="margin:8px 0">${p.about}</p>
      ${p.workouts.map((w) => `<details><summary>${w.title}</summary><ul>${w.items.map(([ex, sets, reps]) =>
      `<li>${esc(find(ex).name)} <span class="dim num">${sets} × ${reps}</span></li>`).join('')}</ul></details>`).join('')}
      ${core.hasPlan(getState(), p) ? '<p class="ok" style="margin-top:12px">Já está nos seus treinos</p>'
      : `<button class="btn main wide" style="margin-top:12px" data-gym="plan" data-id="${p.id}">Usar este plano</button>`}</section>`).join('')}`;

  // ---- Treino aberto e montador ----
  function workoutHtml(w) {
    const v = core.workoutView(getState(), w, getToday());
    return `<button class="btn small" data-gym="back">Voltar</button>
      <section class="panel dungeon" style="margin-top:12px"><header><div class="row"><h1>${esc(w.title)}</h1>
        <button class="btn small" data-gym="edit" data-id="${esc(w.id)}">Editar</button></div>
        <p class="${v.cleared ? 'ok' : 'dim'}">${v.cleared ? `Concluído hoje: +${core.WORKOUT_XP} XP de bônus` : `${v.doneCount} de ${v.items.length} exercícios`}</p>
        <div class="bar"><i style="width:${v.items.length ? (100 * v.doneCount) / v.items.length : 0}%"></i></div></header>
        ${v.items.map((i) => {
          const x = find(i.ex);
          return `<div class="exdo"><button class="exinfo" data-gym="detail" data-id="${esc(x.id)}">${thumb(x)}
            <span><b>${esc(x.name)}</b><small class="num dose">${dose(i)}</small></span></button>
            <button class="check mark" data-gym="done" data-id="${esc(i.ex)}" aria-pressed="${i.done}" aria-label="Concluir ${esc(x.name)}"><span class="box"></span></button></div>`;
        }).join('') || '<p class="dim">Este treino está vazio. Toque em Editar para adicionar exercícios.</p>'}</section>
      <p class="dim">Toque na foto para ver como se faz. Cada exercício vale +${core.EXERCISE_XP} XP.</p>`;
  }

  const draftHtml = () => `<h1>${draft.isNew ? 'Montar treino' : 'Editar treino'}</h1>
    <label class="field">Nome do treino<input data-draft="title" maxlength="60" autocomplete="off" placeholder="Ex.: Peito e tríceps" value="${esc(draft.title)}"></label>
    ${draft.items.map((i, n) => {
      const x = find(i.ex);
      return `<section class="panel item"><div class="exinfo">${thumb(x)}<b>${esc(x.name)}</b></div>
        <div class="controls"><label>Séries<input data-draft="sets" data-n="${n}" type="number" inputmode="numeric" min="1" max="20" value="${i.sets}"></label>
        <label>Repetições ou tempo<input data-draft="reps" data-n="${n}" maxlength="20" autocomplete="off" value="${esc(i.reps)}"></label></div>
        <div class="controls"><button class="btn small" data-gym="up" data-id="${n}" ${n ? '' : 'disabled'}>Subir</button>
        <button class="btn small" data-gym="down" data-id="${n}" ${n < draft.items.length - 1 ? '' : 'disabled'}>Descer</button>
        <button class="btn small danger" data-gym="drop" data-id="${n}">Remover</button></div></section>`;
    }).join('')}
    <div class="stack"><button class="btn" data-gym="picker">Adicionar exercícios</button>
    <p id="drafterror" role="alert" style="color:var(--danger)" hidden></p>
    <button class="btn main" data-gym="save">Salvar treino</button><button class="btn" data-gym="cancel">Cancelar</button>
    ${draft.isNew ? '' : '<button class="btn danger" data-gym="delete">Excluir treino</button>'}</div>`;

  function html() {
    if (failed) return '<h1>Treinos</h1><p style="margin:12px 0">Não consegui carregar os exercícios. Verifique a internet.</p><button class="btn main" data-gym="retry">Tentar de novo</button>';
    if (!library) return '<h1>Treinos</h1><p class="dim">Carregando exercícios…</p>';
    if (draft && picking) {
      const n = draft.items.length;
      return `<div class="pickbar"><span class="num">${n === 1 ? '1 escolhido' : `${n} escolhidos`}</span>
        <button class="btn main small" data-gym="picked">Pronto</button></div>${libraryHtml()}`;
    }
    if (draft) return draftHtml();
    const w = getState().workouts.find((x) => x.id === open);
    if (w) return workoutHtml(w);
    const tabs = { meus: 'Meus treinos', planos: 'Planos', exercicios: 'Exercícios' };
    return `<div class="seg">${Object.entries(tabs).map(([k, v]) =>
      `<button data-gym="section" data-id="${k}" aria-pressed="${k === section}">${v}</button>`).join('')}</div>
      ${{ meus: mineHtml, planos: plansHtml, exercicios: libraryHtml }[section]()}`;
  }

  // ---- Janelas ----
  function detail(id) {
    const x = find(id);
    const own = getState().customs.some((c) => c.id === id);
    const d = $('#form');
    d.innerHTML = `<div class="window stack"><h2>${esc(x.name)}</h2>
      ${x.media ? `<div class="anim" role="img" aria-label="Animação: início e fim do movimento">
        <div style="background-image:url(${media(x)})"></div><div style="background-image:url(${media(x)})"></div></div>`
      : '<p class="dim">Sem animação para este exercício.</p>'}
      <p><b>${esc(x.muscles.join(', '))}</b>${x.also.length ? `<span class="dim"> · também ${esc(x.also.join(', ').toLowerCase())}</span>` : ''}<br>
      <span class="dim">${core.EQUIPS[x.equip]} · ${core.TYPES[x.type]}</span></p>
      <ol>${x.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      ${own ? '<button class="btn danger" data-gym="delete-custom">Excluir exercício</button>' : ''}
      <button class="btn main" data-act="close">Fechar</button></div>`;
    d.dataset.ex = id;
    d.showModal();
    d.scrollTop = 0;
  }

  const customForm = () => openForm('Criar exercício', `
    <label>Nome<input name="name" required maxlength="80" autocomplete="off" value="${esc(filter.q)}"></label>
    <label>Equipamento<select name="equip">${options(core.EQUIPS, filter.equip || 'corpo')}</select></label>
    <label>Músculo<select name="muscle">${options(same(MUSCLES), filter.muscle)}</select></label>
    <label>Tipo<select name="type">${options(core.TYPES, filter.type || 'forca')}</select></label>
    <label>Como se faz (opcional)<input name="how" maxlength="300" autocomplete="off"></label>`, (data, form) => {
    const name = text(form, 'name');
    if (!name) return null;
    const how = data.get('how').trim();
    const id = core.newId();
    if (picking) draft.items.push({ ex: id, sets: 3, reps: '10' });
    Object.assign(filter, { q: name, equip: '', muscle: '', type: '' });
    return core.saveCustom(getState(), { id, name, equip: data.get('equip'), type: data.get('type'),
      muscles: [data.get('muscle')], also: [], steps: how ? [how] : [], media: false });
  });

  // Guarda as animações do treino para usar sem internet.
  const keepOffline = (exIds) => exIds.map(find).filter((x) => x.media).forEach((x) => fetch(media(x)).catch(() => {}));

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
    const w = { id: draft.id, title: draft.title.trim(), items: draft.items.map((i) => ({ ...i, reps: i.reps.trim() })) };
    draft = null;
    open = w.id;
    keepOffline(w.items.map((i) => i.ex));
    show(() => commit(core.saveWorkout(getState(), w, getToday())));
  }

  const show = (change) => { change?.(); render(); window.scrollTo(0, 0); };
  const swap = (a, b) => { [draft.items[a], draft.items[b]] = [draft.items[b], draft.items[a]]; render(); };
  // Exige um segundo toque para excluir.
  const sure = (b, message) => {
    if (b.dataset.sure) return true;
    b.dataset.sure = '1';
    b.textContent = message;
    return false;
  };

  const actions = {
    retry: load,
    section: (id) => show(() => { section = id; limit = PAGE; }),
    open: (id) => show(() => { open = id; }),
    back: () => show(() => { open = null; }),
    new: () => show(() => { draft = { id: core.newId(), title: '', items: [], isNew: true }; }),
    edit: (id) => show(() => {
      const w = getState().workouts.find((x) => x.id === id);
      draft = { id, title: w.title, items: w.items.map((i) => ({ ...i })), isNew: false };
    }),
    cancel: () => show(() => { draft = null; }),
    save: saveDraft,
    delete: (_, b) => {
      if (!sure(b, 'Toque de novo para excluir. O XP ganho fica.')) return;
      const { id } = draft;
      draft = null;
      open = null;
      show(() => commit(core.removeWorkout(getState(), id)));
    },
    picker: () => show(() => { picking = true; limit = PAGE; Object.assign(filter, { q: '', equip: '', muscle: '', type: '' }); }),
    picked: () => show(() => { picking = false; }),
    pick: (id) => {
      if (isPicked(id)) draft.items = draft.items.filter((i) => i.ex !== id);
      else draft.items.push({ ex: id, sets: 3, reps: find(id).type === 'alongamento' ? '30 s' : find(id).type === 'cardio' ? '5 min' : '10' });
      render();
    },
    up: (n) => swap(+n, +n - 1),
    down: (n) => swap(+n, +n + 1),
    drop: (n) => { draft.items.splice(+n, 1); render(); },
    more: () => { limit += PAGE; $('#results').innerHTML = resultsHtml(); },
    detail,
    custom: customForm,
    'delete-custom': (_, b) => {
      if (!sure(b, 'Toque de novo. Ele também sai dos treinos.')) return;
      const id = $('#form').dataset.ex;
      $('#form').close();
      if (draft) draft.items = draft.items.filter((i) => i.ex !== id);
      commit(core.removeCustom(getState(), id, getToday()));
    },
    done: (id) => commit(core.toggleExercise(getState(), open, id, find(id).type, getToday())),
    plan: (id) => {
      const p = PLANS.find((x) => x.id === id);
      keepOffline(p.workouts.flatMap((w) => w.items.map((i) => i[0])));
      section = 'meus';
      show(() => commit(core.addPlan(getState(), p, getToday())));
    },
  };

  function onInput({ target }) {
    const { filter: f, draft: field, n } = target.dataset;
    if (f) {
      filter[f] = target.value;
      limit = PAGE;
      $('#results').innerHTML = resultsHtml();
    } else if (field === 'title') draft.title = target.value;
    else if (field === 'sets') draft.items[n].sets = Number(target.value);
    else if (field === 'reps') draft.items[n].reps = target.value;
  }

  return {
    html,
    start: () => { if (!library) load(); },
    act: (b) => actions[b.dataset.gym](b.dataset.id, b),
    onInput,
  };
}

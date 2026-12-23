import * as core from './core.js';
import { createGym } from './gym.js';
import { createStore, exportText, parseBackup } from './store.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const store = createStore(storage);
const NOT_SAVED = 'Não consegui gravar neste navegador. Exporte um backup antes de fechar.';

let { state, notice } = store.load();
let today = core.dayKey(new Date());
let tab = 'missoes';

function commit(next) {
  const before = core.summary(state, today);
  state = next;
  if (!store.save(state)) notice = NOT_SAVED;
  render();
  const after = core.summary(state, today);
  if (after.rank !== before.rank && after.level > before.level) {
    say('RANK ELEVADO', `Você agora é um caçador de rank ${after.rank}.`);
  } else if (after.level > before.level) {
    say('NÍVEL ELEVADO', `Você alcançou o nível ${after.level}.`);
  }
}

function say(title, text) {
  const d = $('#system');
  d.innerHTML = `<div class="window stack"><h2>${esc(title)}</h2><p>${esc(text)}</p>
    <button class="btn main" data-act="close">Continuar</button></div>`;
  if (!d.open) d.showModal();
}

// ---- Telas ----
const checkRow = ({ act, id, extra = '', done, title, attr, xp, cls = '' }) => `
  <button class="check ${cls}" data-act="${act}" data-id="${esc(id)}" ${extra} aria-pressed="${done}">
    <span class="box"></span><span class="title">${esc(title)}</span>
    <span class="gain num">+${xp} XP<small>${core.ATTRS[attr]}</small></span></button>`;

function hero() {
  const s = core.summary(state, today);
  return `<section class="panel hero">
    <div><h1>${esc(state.name)}</h1><p>Nível ${s.level}</p>
      <p class="streak">${s.streak === 1 ? '1 dia seguido' : `${s.streak} dias seguidos`}</p></div>
    <div class="rank"><small>RANK</small>${s.rank}</div>
    <div class="xp"><div class="row num"><span class="dim">XP</span><span>${s.into} / ${s.need}</span></div>
      <div class="bar"><i style="width:${(100 * s.into) / s.need}%"></i></div></div></section>`;
}

function questList(freq, empty) {
  const list = state.quests.filter((q) => q.freq === freq);
  if (!list.length) return `<p class="dim">${empty}</p>`;
  return list.map((q) => `<div class="quest">${checkRow({
    act: 'quest', id: q.id, done: core.isDone(state, q, today), title: q.title, attr: q.attr, xp: core.DIFFS[q.diff] })}
    <button class="edit" data-act="edit-quest" data-id="${esc(q.id)}" aria-label="Editar ${esc(q.title)}">⋯</button></div>`).join('');
}

function recoveryCard() {
  const r = core.recovery(state, today);
  if (!r) return '';
  const why = r.saves
    ? `Ontem ficou em branco. Conclua esta missão para manter sua sequência de ${r.saves} ${r.saves === 1 ? 'dia' : 'dias'}.`
    : 'Você ficou uns dias fora. Recomece leve.';
  return `<div class="section"><h2>Recuperação</h2></div><p class="dim" style="margin-bottom:10px">${why}</p>
    <div class="quest recovery">${checkRow({ act: 'recovery', id: 'r', done: r.done,
    title: 'Beber um copo de água e arrumar um cantinho por 5 minutos', attr: 'DIS', xp: core.RECOVERY_XP })}</div>`;
}

const views = {
  missoes: () => `${hero()}${recoveryCard()}
    <div class="section"><h2>Missões de hoje</h2><span class="dim num">Reinicia em <span id="clock"></span></span></div>
    ${questList('diaria', 'Nenhuma missão diária. Crie a primeira.')}
    <div class="section"><h2>Missões da semana</h2><span class="dim">Até domingo</span></div>
    ${questList('semanal', 'Nenhuma missão semanal.')}
    <button class="btn main wide" data-act="edit-quest">Nova missão</button>`,

  treinos: () => gym.html(),

  masmorras: () => `<h1>Masmorras</h1><p class="dim" style="margin:4px 0 16px">Desafios maiores. Conclua todas as etapas para ganhar +${core.CLEAR_XP} XP de bônus.</p>
    ${state.dungeons.map((d) => {
      const v = core.dungeonView(state, d, today);
      const again = v.canReopen
        ? `<button class="btn wide" data-act="reopen" data-id="${esc(d.id)}">Abrir de novo</button>`
        : '<p class="dim">Pode ser aberta de novo amanhã.</p>';
      return `<section class="panel dungeon"><header><div class="row"><h2>${esc(d.title)}</h2>
        <button class="btn small" data-act="edit-dungeon" data-id="${esc(d.id)}">Editar</button></div>
        <p class="dim">${v.cleared ? 'Concluída' : `${v.doneCount} de ${v.steps.length} etapas`}</p>
        <div class="bar"><i style="width:${(100 * v.doneCount) / v.steps.length}%"></i></div></header>
        ${v.steps.map((s) => checkRow({ act: 'step', id: s.id, extra: `data-dungeon="${esc(d.id)}"`,
        done: s.done, title: s.title, attr: s.attr, xp: core.STEP_XP, cls: 'step' })).join('')}
        ${v.cleared ? again : ''}</section>`;
    }).join('') || '<p class="dim">Nenhuma masmorra. Crie a primeira.</p>'}
    <button class="btn main wide" data-act="edit-dungeon">Nova masmorra</button>`,

  status: () => {
    const s = core.summary(state, today);
    const last = state.lastBackup
      ? `Último backup: ${state.lastBackup.split('-').reverse().join('/')}.` : 'Você ainda não fez backup.';
    return `${hero()}<div class="section"><h2>Atributos</h2><span class="dim num">${s.xp} XP no total</span></div>
      <section class="panel attrs">${Object.entries(core.ATTRS).map(([k, name]) =>
      `<div class="row"><span>${name}</span><b class="num">${s.attrs[k]}</b></div>`).join('')}</section>
      <p class="dim">Treino sobe Força e Agilidade. Casa sobe Disciplina e Vitalidade.</p>
      <div class="section"><h2>Backup</h2></div>
      <p class="dim" style="margin-bottom:12px">Seu progresso fica só neste aparelho. ${last}</p>
      <div class="stack"><button class="btn main" data-act="export">Exportar backup</button>
      <button class="btn" data-act="import">Importar backup</button>
      <button class="btn" data-act="rename">Mudar nome do caçador</button></div>`;
  },
};

function render() {
  const focus = document.activeElement?.dataset ?? {};
  $('#view').innerHTML = (notice ? `<p class="notice" role="alert">${esc(notice)}</p>` : '') + views[tab]();
  document.querySelectorAll('nav button').forEach((b) =>
    (b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  const kind = focus.act ? 'act' : 'gym';
  if (focus[kind] && focus.id) {
    [...$('#view').querySelectorAll(`[data-${kind}="${focus[kind]}"]`)]
      .find((b) => b.dataset.id === focus.id && b.dataset.dungeon === focus.dungeon)?.focus({ preventScroll: true });
  }
  tick();
}

function tick() {
  const now = new Date();
  if (core.dayKey(now) !== today) {
    today = core.dayKey(now);
    render();
    return;
  }
  const clock = $('#clock');
  if (!clock) return;
  const left = Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
  clock.textContent = [left / 3600, (left / 60) % 60, left % 60]
    .map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
}

// ---- Formulários ----
const options = (map, sel) => Object.entries(map)
  .map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
const attrOptions = (sel) => ['treino', 'casa'].map((kind) =>
  `<optgroup label="${kind === 'treino' ? 'Treino' : 'Casa'}">${options(Object.fromEntries(
    Object.entries(core.ATTRS).filter(([k]) => core.KIND[k] === kind)), sel)}</optgroup>`).join('');

function openForm(heading, body, onSave, onDelete) {
  const d = $('#form');
  d.innerHTML = `<form class="window stack"><h2>${heading}</h2>${body}
    <button class="btn main">Salvar</button>
    <button type="button" class="btn" data-act="close">Cancelar</button>
    ${onDelete ? '<button type="button" class="btn danger" data-delete>Excluir</button>' : ''}</form>`;
  $('form', d).onsubmit = (e) => {
    e.preventDefault();
    const next = onSave(new FormData(e.target), e.target);
    if (!next) return;
    d.close();
    commit(next);
  };
  const del = $('[data-delete]', d);
  if (del) {
    del.onclick = () => {
      if (!del.dataset.sure) {
        del.dataset.sure = '1';
        del.textContent = 'Toque de novo para excluir. O XP ganho fica.';
        return;
      }
      d.close();
      commit(onDelete());
    };
  }
  d.showModal();
}

// Só espaços não valem como nome.
function text(form, field) {
  const input = form.elements[field];
  const value = input.value.trim();
  input.setCustomValidity(value ? '' : 'Escreva um nome.');
  input.oninput = () => input.setCustomValidity('');
  if (!value) input.reportValidity();
  return value;
}

function questForm(id) {
  const q = state.quests.find((x) => x.id === id);
  const v = q ?? { title: '', attr: 'FOR', diff: 'media', freq: 'diaria' };
  const diffs = Object.fromEntries(Object.entries(core.DIFFS).map(([k, xp]) => [k, `${core.DIFF_NAMES[k]} (+${xp} XP)`]));
  openForm(q ? 'Editar missão' : 'Nova missão', `
    <label>Missão<input name="title" required maxlength="80" autocomplete="off" value="${esc(v.title)}"></label>
    <label>Sobe qual atributo<select name="attr">${attrOptions(v.attr)}</select></label>
    <label>Dificuldade<select name="diff">${options(diffs, v.diff)}</select></label>
    <label>Repete<select name="freq">${options({ diaria: 'Todo dia', semanal: 'Uma vez por semana' }, v.freq)}</select></label>`,
  (data, form) => {
    const title = text(form, 'title');
    return title && core.saveQuest(state, {
      id: q?.id ?? core.newId(), title, attr: data.get('attr'), diff: data.get('diff'), freq: data.get('freq') });
  }, q && (() => core.removeQuest(state, q.id)));
}

const stepRow = (s = { id: '', title: '', attr: 'FOR' }) => `<div class="steprow" data-step="${esc(s.id)}">
  <input aria-label="Etapa" maxlength="80" autocomplete="off" value="${esc(s.title)}">
  <select aria-label="Atributo">${attrOptions(s.attr)}</select>
  <button type="button" data-act="drop-step" aria-label="Remover etapa">×</button></div>`;

function dungeonForm(id) {
  const d = state.dungeons.find((x) => x.id === id);
  openForm(d ? 'Editar masmorra' : 'Nova masmorra', `
    <label>Masmorra<input name="title" required maxlength="80" autocomplete="off" value="${esc(d?.title ?? '')}"></label>
    <p class="dim">Etapas</p><div class="stack" id="steps">${(d?.steps ?? [undefined, undefined]).map((s) => stepRow(s)).join('')}</div>
    <p id="steperror" role="alert" style="color:var(--danger)" hidden>Escreva pelo menos uma etapa.</p>
    <button type="button" class="btn small" data-act="add-step">Adicionar etapa</button>`,
  (data, form) => {
    const title = text(form, 'title');
    const steps = [...form.querySelectorAll('.steprow')].map((r) => ({
      id: r.dataset.step || core.newId(), title: $('input', r).value.trim(), attr: $('select', r).value,
    })).filter((s) => s.title);
    $('#steperror').hidden = steps.length > 0;
    return title && steps.length
      && core.saveDungeon(state, { id: d?.id ?? core.newId(), title, run: d?.run ?? 1, steps }, today);
  }, d && (() => core.removeDungeon(state, d.id)));
}

const gym = createGym({ getState: () => state, getToday: () => today, commit, render, openForm, text, options, esc, $ });

// ---- Backup ----
async function exportBackup() {
  const next = { ...state, lastBackup: today };
  const name = `cacador-${today}.json`;
  const file = new File([exportText(next)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      commit({ ...state, lastBackup: today });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  commit({ ...state, lastBackup: today });
}

$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let next;
  try {
    next = parseBackup(await file.text());
  } catch (err) {
    say('BACKUP RECUSADO', err.message);
    return;
  }
  const s = core.summary(next, today);
  openForm('Importar backup', `<p>Este backup é de ${esc(next.name)}, nível ${s.level}, com ${s.xp} XP.
    Ao salvar, ele substitui o progresso atual deste aparelho.</p>`, () => { notice = null; return next; });
};

// ---- Eventos ----
const actions = {
  quest: (b) => commit(core.toggleQuest(state, b.dataset.id, today)),
  step: (b) => commit(core.toggleStep(state, b.dataset.dungeon, b.dataset.id, today)),
  reopen: (b) => commit(core.reopenDungeon(state, b.dataset.id, today)),
  recovery: () => commit(core.toggleRecovery(state, today)),
  'edit-quest': (b) => questForm(b.dataset.id),
  'edit-dungeon': (b) => dungeonForm(b.dataset.id),
  'add-step': () => { $('#steps').insertAdjacentHTML('beforeend', stepRow()); $('#steps').lastElementChild.firstElementChild.focus(); },
  'drop-step': (b) => b.parentElement.remove(),
  close: (b) => b.closest('dialog').close(),
  export: exportBackup,
  import: () => $('#file').click(),
  rename: () => openForm('Nome do caçador',
    `<label>Nome<input name="name" required maxlength="24" autocomplete="off" value="${esc(state.name)}"></label>`,
    (data, form) => { const name = text(form, 'name'); return name && { ...state, name }; }),
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  tick(); // garante o dia certo antes de registrar qualquer coisa
  if (b.dataset.tab) {
    tab = b.dataset.tab;
    if (tab === 'treinos') gym.start();
    render();
    window.scrollTo(0, 0);
  } else if (b.dataset.gym) gym.act(b);
  else if (b.dataset.act) actions[b.dataset.act](b);
});
$('#view').addEventListener('input', gym.onInput);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
window.addEventListener('storage', () => { ({ state, notice } = store.load()); render(); });

setInterval(tick, 1000);
render();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

import * as core from './core.js';
import { achievements } from './stats.js';
import { createStore, parseBackup } from './store.js';
import * as fx from './fx.js';
import { $, emblem, esc, icon, plural } from './ui.js';
import { createHome } from './home.js';
import { createGym } from './gym.js';
import { createSession } from './session.js';
import { createDungeons } from './dungeons.js';
import { createStatus } from './status.js';

const TABS = { missoes: 'Missões', treinos: 'Treinos', masmorras: 'Masmorras', status: 'Status' };
const NOT_SAVED = 'Não consegui gravar neste navegador. Exporte um backup antes de fechar.';
const store = createStore((() => { try { return window.localStorage; } catch { return null; } })());

let { state, notice, fresh } = store.load();
let today = core.dayKey(new Date());
let tab = 'missoes';
let toastTimer = 0;
let previewTimer = 0;
let waving = false;

// ---- Estado ----
function quiet(next) {
  state = next;
  if (!store.save(state)) notice = NOT_SAVED;
}

function commit(next, { undo } = {}) {
  if (next === state) return;
  const before = state;
  const was = core.summary(before, today);
  const had = new Set(achievements(before, today).filter((a) => a.done).map((a) => a.id));
  const width = $('.xpbar i')?.style.width;
  quiet(next);
  render();
  const now = core.summary(state, today);
  $('.xpbar i')?.animate([{ width: now.level > was.level ? '0%' : width }, { width: $('.xpbar i').style.width }],
    { duration: calm() ? 0 : 500, easing: 'ease-out' });
  const won = achievements(state, today).filter((a) => a.done && !had.has(a.id));
  if (now.level > was.level) {
    fx.play('level');
    if (now.rank !== was.rank) rankUp(was.rank, now.rank);
    else say('Nível elevado', `Você alcançou o nível ${now.level}.`);
  }
  if (undo) toast(undo, 'Desfazer', () => { quiet(before); render(); });
  else hideToast();
  if (won.length) {
    const cheer = () => toast(`Conquista: ${won.map((a) => a.title).join(', ')}`);
    // Outra janela pode abrir em seguida; o aviso espera todas fecharem.
    setTimeout(() => { if ($('#system').open || waving) cheers.push(cheer); else if (!undo) cheer(); });
  }
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Tema do rank ----
function paint(rank) {
  document.documentElement.dataset.rank = rank;
  $('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor;
}

function rankUp(from, to) {
  say('Rank elevado', `<div class="rankup">${emblem(to)}<p>Você agora é um caçador de rank ${to}. O Sistema assumiu a sua nova cor.</p></div>`, true, !calm());
  if (calm()) return;
  paint(from);
  const wave = document.createElement('div');
  wave.id = 'wave';
  wave.dataset.rank = to;
  document.body.append(wave);
  setTimeout(() => paint(core.summary(state, today).rank), 550);
  setTimeout(() => { wave.remove(); waving = false; say(...waiting.shift()); }, 1100);
}

function previewRank(rank) {
  const { rank: mine } = core.summary(state, today);
  paint(rank);
  clearTimeout(previewTimer);
  if (rank === mine) {
    hideToast();
    return;
  }
  toast(`Prévia do rank ${rank}`);
  previewTimer = setTimeout(() => paint(core.summary(state, today).rank), 3500);
}

// ---- Avisos ----
function toast(text, label, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>${label ? `<button>${label}</button>` : ''}`;
  if (label) $('button', t).onclick = () => { hideToast(); action(); };
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, label ? 7000 : 3500);
}
const hideToast = () => $('#toast').classList.remove('on');

const waiting = [];
const cheers = [];
function say(title, html, safe = false, wave = false) {
  waving ||= wave;
  const d = $('#system');
  if (d.open || waving) {
    waiting.push([title, html, safe]);
    return;
  }
  d.innerHTML = `<div class="window stack"><h2>${esc(title)}</h2>${safe ? html : `<p>${esc(html)}</p>`}
    <button class="btn main" data-act="close">Continuar</button></div>`;
  d.showModal();
}
$('#system').addEventListener('close', () => {
  if (waiting.length) say(...waiting.shift());
  else cheers.splice(0).forEach((cheer) => cheer());
});

// ---- Formulários ----
function openForm(heading, body, onSave, { onDelete, save = 'Salvar', cancel = 'Cancelar' } = {}) {
  const d = $('#form');
  d.innerHTML = `<form class="window stack"><h2>${esc(heading)}</h2>${body}
    <button class="btn main">${save}</button>
    <div class="pair">${onDelete ? '<button type="button" class="btn danger" data-delete>Excluir</button>' : ''}
    <button type="button" class="btn ghost ${onDelete ? '' : 'wide2'}" data-act="close">${cancel}</button></div></form>`;
  $('form', d).onsubmit = (e) => {
    e.preventDefault();
    const next = onSave(new FormData(e.target), e.target);
    if (!next) return;
    d.close();
    if (typeof next === 'object') commit(next);
  };
  const del = $('[data-delete]', d);
  if (del) del.onclick = () => { d.close(); onDelete(); };
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

// Só espaços não valem como nome.
function field(form, name) {
  const input = form.elements[name];
  const value = input.value.trim();
  input.setCustomValidity(value ? '' : 'Escreva um nome.');
  input.oninput = () => input.setCustomValidity('');
  if (!value) input.reportValidity();
  return value;
}

// ---- Telas ----
const ctx = {
  get state() { return state; }, get today() { return today; },
  commit, quiet, render, toast, say, openForm, field, previewRank, play: fx.play,
  setNotice: (n) => { notice = n; },
  go(next) { tab = next; views[tab].enter?.(); render({ enter: true }); },
};
const gym = createGym(ctx);
const session = createSession(ctx, gym);
gym.session = session;
const views = { missoes: createHome(ctx, session), treinos: gym, masmorras: createDungeons(ctx), status: createStatus(ctx, gym) };
const actions = Object.assign({ close: (b) => b.closest('dialog').close(), tab: (b) => ctx.go(b.dataset.id) },
  session.actions, ...Object.values(views).map((v) => v.actions));

function render({ enter } = {}) {
  const mark = document.activeElement?.closest?.('#view') ? JSON.stringify(document.activeElement.dataset) : null;
  const view = $('#view');
  clearTimeout(previewTimer);
  if (!waving) paint(core.summary(state, today).rank);
  view.innerHTML = (notice ? `<p class="notice" role="alert">${esc(notice)}</p>` : '') + views[tab].html();
  if (enter) {
    window.scrollTo(0, 0);
    if (!calm()) view.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' });
  }
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) =>
    `<button data-act="tab" data-id="${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(k)}<span>${v}</span></button>`).join('');
  if (mark && mark !== '{}') {
    [...view.querySelectorAll('button, input, select')].find((b) => JSON.stringify(b.dataset) === mark)?.focus({ preventScroll: true });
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
  const left = $('#reset');
  if (left) {
    const min = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000);
    left.textContent = min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min` : `${min} min`;
  }
  session.tick(now.getTime());
}

// ---- Eventos ----
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b?.dataset.act) return;
  fx.unlock();
  tick(); // garante o dia certo antes de registrar qualquer coisa
  actions[b.dataset.act](b);
});
$('#view').addEventListener('input', (e) => { session.onInput(e); gym.onInput(e); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  tick();
  session.awake();
  navigator.serviceWorker?.getRegistration?.().then((r) => r?.update()).catch(() => {});
});
window.addEventListener('storage', () => { ({ state, notice } = store.load()); render(); });

$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let next;
  try {
    next = parseBackup(await file.text());
  } catch (err) {
    say('Backup recusado', err.message);
    return;
  }
  const s = core.summary(next, today);
  openForm('Importar backup', `<p>Este backup é de ${esc(next.name)}, nível ${s.level}, com ${plural(s.xp, 'XP', 'XP')}.
    Ele substitui o progresso atual deste aparelho.</p>`, () => { quiet(next); notice = null; applyPrefs(); render(); return true; }, { save: 'Importar' });
};

const applyPrefs = () => fx.setSound(state.prefs.sound);
history.scrollRestoration = 'manual';
applyPrefs();
if (state.active) tab = 'treinos';
views[tab].enter?.();
render();
setInterval(tick, 1000);

if (fresh) {
  openForm('Você foi escolhido', `<p>O Sistema reconheceu seu potencial. A partir de agora, cada treino e cada tarefa de casa deixam você mais forte.</p>
    <label>Como quer ser chamado?<input name="name" maxlength="24" autocomplete="off" placeholder="Caçador"></label>`,
  (data) => ({ ...state, name: data.get('name').trim() || 'Caçador' }), { save: 'Aceitar', cancel: 'Agora não' });
}

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const updating = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) toast('Nova versão pronta', 'Atualizar', () => location.reload());
  });
}

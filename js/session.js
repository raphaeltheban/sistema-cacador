// Treino guiado: séries, cargas e cronômetro. Tudo fica gravado a cada toque.
import * as core from './core.js';
import { isRecord, sessionStats } from './stats.js';
import { $, clock, esc, icon, num, plural } from './ui.js';

const seconds = (target) => {
  const m = target.match(/^(\d+)\s*(s|seg|min)\b/i);
  return m ? Number(m[1]) * (/^min/i.test(m[2]) ? 60 : 1) : 0;
};
const readNumber = (text, max) => {
  const n = Number(text.trim().replace(',', '.'));
  return text.trim() && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};

export function createSession(ctx, gym) {
  let lock = null;
  let visible = true;

  const active = () => ctx.state.active;
  const setTimer = (state, timer) => (state.active ? { ...state, active: { ...state.active, timer } } : state);
  const rest = (state) => (state.prefs.rest
    ? setTimer(state, { until: Date.now() + state.prefs.rest * 1000, total: state.prefs.rest }) : setTimer(state, null));

  async function awake() {
    if (!active() || lock || document.hidden) return;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch { /* o aparelho decide quando apagar a tela */ }
  }
  const sleep = () => { lock?.release().catch(() => {}); lock = null; };

  const lastText = (ex) => {
    const last = core.lastSets(ctx.state, ex);
    return last.length ? last.map((x) => (x.kg ? `${num(x.kg)} kg${x.reps ? ` × ${x.reps}` : ''}` : x.reps ? `${x.reps}` : 'feito')).join(' · ') : '';
  };

  function setRow(item, i, x, n) {
    const timed = seconds(item.target);
    const at = `data-i="${i}" data-n="${n}"`;
    const middle = timed
      ? `<button class="btn small time" data-act="set-time" ${at} ${x.done ? 'disabled' : ''}>${icon('play')}${esc(item.target)}</button>`
      : `<label><input data-set="kg" ${at} inputmode="decimal" maxlength="6" autocomplete="off" aria-label="Carga da série ${n + 1} em quilos" placeholder="–" value="${x.kg === null ? '' : num(x.kg).replace(/\./g, '')}"><span>kg</span></label>
        <label><input data-set="reps" ${at} inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Repetições da série ${n + 1}" placeholder="${esc(item.target.match(/^[\d-]+/)?.[0] ?? '')}" value="${x.reps ?? ''}"><span>reps</span></label>`;
    return `<div class="set ${x.done ? 'done' : ''} ${timed ? 'timed' : ''}"><span class="num n">${n + 1}</span>${middle}
      <button class="tick" data-act="set-done" ${at} aria-pressed="${x.done}" aria-label="Série ${n + 1} concluída"><span class="box">${icon('check')}</span></button></div>`;
  }

  function html() {
    const a = active();
    const total = a.items.reduce((t, i) => t + i.sets.length, 0);
    const done = a.items.reduce((t, i) => t + i.sets.filter((x) => x.done).length, 0);
    return `<header class="session"><button class="iconbtn" data-act="session-hide" aria-label="Voltar, mantendo o treino aberto">${icon('back')}</button>
        <div><h1>${esc(a.title)}</h1><p class="dim num">${done} de ${plural(total, 'série', 'séries')} · <span id="elapsed"></span></p></div></header>
      <div class="bar"><i style="width:${(100 * done) / total}%"></i></div>
      ${a.items.map((item, i) => {
        const x = gym.find(item.ex);
        const last = lastText(item.ex);
        return `<section class="exercise ${item.sets.every((s) => s.done) ? 'cleared' : ''}">
          <button class="exinfo" data-act="detail" data-id="${esc(item.ex)}">${gym.thumb(x)}<span><b>${esc(item.name)}</b>
            <small>Meta: ${item.sets.length} × ${esc(item.target)}</small>${last ? `<small>Última vez: ${last}</small>` : ''}</span></button>
          ${item.sets.map((s, n) => setRow(item, i, s, n)).join('')}
          <div class="row"><button class="link" data-act="set-drop" data-i="${i}" ${item.sets.length > 1 ? '' : 'disabled'}>Tirar série</button>
            <button class="link" data-act="set-add" data-i="${i}">Mais uma série</button></div></section>`;
      }).join('')}
      <button class="btn main wide" data-act="session-finish">Finalizar treino</button>
      <button class="btn ghost wide" data-act="session-discard">Descartar treino</button>`;
  }

  function complete(i, n) {
    const before = ctx.state;
    const item = before.active.items[i];
    const { kg, done } = item.sets[n];
    let next = core.toggleSet(before, i, n);
    const more = next.active.items.some((x) => x.sets.some((s) => !s.done));
    next = done ? next : more ? rest(next) : setTimer(next, null);
    if (!done) ctx.play('set');
    ctx.commit(next);
    const best = Math.max(0, ...item.sets.filter((s, k) => k !== n && s.done).map((s) => s.kg ?? 0));
    if (!done && kg > best && isRecord(before, item.ex, kg)) ctx.toast(`Novo recorde em ${item.name}: ${num(kg)} kg`);
  }

  function finish() {
    const before = ctx.state;
    const a = before.active;
    const beaten = a.items.filter((i) => isRecord(before, i.ex, Math.max(0, ...i.sets.filter((s) => s.done).map((s) => s.kg ?? 0))));
    const next = core.finishSession(setTimer(before, null), Date.now());
    sleep();
    gym.close();
    ctx.commit(next);
    if (next.sessions.length === before.sessions.length) {
      ctx.toast('Treino encerrado sem séries feitas.');
      return;
    }
    const s = sessionStats(next.sessions.at(-1));
    const xp = Object.entries(next.log).filter(([k]) => k.startsWith(`t:${a.on}:${a.workout}|`) || k === `t:${a.on}:${a.workout}#bonus`).reduce((t, [, e]) => t + e.xp, 0);
    ctx.say('Treino concluído', `<p>${esc(a.title)}</p><dl class="stats"><div><dt>Duração</dt><dd>${s.minutes} min</dd></div>
      <div><dt>Séries</dt><dd>${s.sets}</dd></div><div><dt>Volume</dt><dd>${num(s.volume)} kg</dd></div><div><dt>Ganho</dt><dd>+${xp} XP</dd></div></dl>
      ${beaten.length ? `<p class="gold">${icon('trophy')} ${beaten.length === 1 ? 'Recorde' : 'Recordes'}: ${esc(beaten.map((i) => i.name).join(', '))}</p>` : ''}`, true);
  }

  // Mostra o cronômetro e age quando ele chega ao fim.
  function tick(now) {
    const a = active();
    const bar = $('#timer');
    const elapsed = $('#elapsed');
    if (a && elapsed) elapsed.textContent = clock(Math.max(0, (now - a.start) / 1000));
    const t = a?.timer;
    if (!t) {
      bar.hidden = true;
      return;
    }
    const left = Math.ceil((t.until - now) / 1000);
    if (left > 0) {
      if (bar.hidden || bar.dataset.until !== String(t.until)) {
        bar.dataset.until = t.until;
        bar.innerHTML = `<div class="bar"><i></i></div><div class="row"><span>${t.n === undefined ? 'Descanso' : esc(a.items[t.i].name)}</span><b class="num"></b>
          <span>${t.n === undefined ? '<button class="btn small" data-act="timer-more">+15 s</button>' : ''}<button class="btn small" data-act="timer-stop">${t.n === undefined ? 'Pular' : 'Parar'}</button></span></div>`;
        bar.hidden = false;
      }
      $('b', bar).textContent = clock(left);
      $('i', bar).style.width = `${Math.min(100, (100 * left) / t.total)}%`;
      return;
    }
    bar.hidden = true;
    if (left > -5) ctx.play('rest');
    ctx.quiet(setTimer(ctx.state, null));
    if (t.n !== undefined && a.items[t.i]?.sets[t.n]?.done === false) complete(t.i, t.n);
  }

  const show = () => { visible = true; ctx.go('treinos'); awake(); };
  return {
    html, tick, awake, show,
    get open() { return Boolean(active()) && visible; },
    start(id) {
      ctx.commit(core.startSession(ctx.state, id, gym.find, ctx.today, Date.now()));
      show();
    },
    onInput({ target }) {
      const { set, i, n } = target.dataset;
      if (set) ctx.quiet(core.patchSet(ctx.state, Number(i), Number(n), { [set]: readNumber(target.value, set === 'kg' ? 999 : 999) }));
    },
    actions: {
      'session-hide': () => { visible = false; gym.close(); ctx.go('treinos'); },
      'session-finish': () => {
        const left = active().items.reduce((t, i) => t + i.sets.filter((s) => !s.done).length, 0);
        if (!left) finish();
        else ctx.openForm('Finalizar treino?', `<p>Ainda ${left === 1 ? 'falta 1 série' : `faltam ${left} séries`}. Só exercícios completos rendem XP. Você pode reabrir este treino até o fim do dia.</p>`,
          () => { finish(); return true; }, { save: 'Finalizar', cancel: 'Continuar treinando' });
      },
      'session-discard': () => {
        sleep();
        gym.close();
        ctx.commit(core.discardSession(ctx.state), { undo: 'Treino descartado' });
      },
      'set-done': (b) => complete(Number(b.dataset.i), Number(b.dataset.n)),
      'set-add': (b) => ctx.commit(core.addSet(ctx.state, Number(b.dataset.i))),
      'set-drop': (b) => ctx.commit(setTimer(core.dropSet(ctx.state, Number(b.dataset.i)), null)),
      'set-time': (b) => {
        const i = Number(b.dataset.i);
        const total = seconds(active().items[i].target);
        ctx.commit(setTimer(ctx.state, { until: Date.now() + total * 1000, total, i, n: Number(b.dataset.n) }));
      },
      'timer-more': () => {
        const t = active().timer;
        ctx.commit(setTimer(ctx.state, { ...t, until: t.until + 15000, total: t.total + 15 }));
      },
      'timer-stop': () => ctx.commit(setTimer(ctx.state, null)),
    },
  };
}

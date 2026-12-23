// Aba Missões: o dia do caçador.
import * as core from './core.js';
import { xpByDay } from './stats.js';
import { $, attrTag, dayPicker, daysText, emblem, esc, icon, options, plural } from './ui.js';

export function hero(state, today, extra = '') {
  const s = core.summary(state, today);
  return `<section class="hero window">${emblem(s.rank)}<div class="who"><h1>${esc(state.name)}</h1>
      ${state.title ? `<p class="titled">${esc(state.title)}</p>` : ''}
      <p><b>Nível ${s.level}</b></p>
      <p class="streak">${icon('flame')}${s.streak ? plural(s.streak, 'dia seguido', 'dias seguidos') : 'Comece sua sequência hoje'}</p></div>
    <div class="xpbar"><div class="bar"><i style="width:${(100 * s.into) / s.need}%"></i></div>
      <p class="row num"><span>${s.into} / ${s.need} XP</span><span class="dim">Nível ${s.level + 1}</span></p></div>${extra}</section>`;
}

export const checkRow = ({ act, id, data = '', done, title, sub, xp }) => `
  <button class="check" data-act="${act}" data-id="${esc(id)}" ${data} aria-pressed="${done}">
    <span class="box">${icon('check')}</span><span class="what"><b>${esc(title)}</b><small>${sub}</small></span>
    <span class="gain num">+${xp}<small>XP</small></span></button>`;

export const attrGroups = (sel) => ['treino', 'casa'].map((kind) =>
  `<optgroup label="${kind === 'treino' ? 'Treino' : 'Casa'}">${options(Object.fromEntries(
    Object.entries(core.ATTRS).filter(([k]) => core.KIND[k] === kind)), sel)}</optgroup>`).join('');

export function createHome(ctx, session) {
  const scheduled = () => ctx.state.workouts.filter((w) => w.items.length && w.days.includes(core.weekday(ctx.today)));

  function progress() {
    const { state, today } = ctx;
    const due = state.quests.filter((q) => q.freq !== 'semanal' && core.isDue(q, today));
    const plan = scheduled();
    return { total: due.length + plan.length,
      done: due.filter((q) => core.isDone(state, q, today)).length + plan.filter((w) => core.workoutView(state, w, today).cleared).length };
  }

  const list = (quests, empty) => (quests.length ? `<div class="group">${quests.map((q) => `<div class="quest">${checkRow({
    act: 'quest', id: q.id, done: core.isDone(ctx.state, q, ctx.today), title: q.title,
    sub: attrTag(q.attr) + (q.freq === 'dias' ? ` · ${daysText(q.days)}` : ''), xp: core.DIFFS[q.diff] })}
    <button class="iconbtn" data-act="quest-edit" data-id="${esc(q.id)}" aria-label="Editar ${esc(q.title)}">${icon('more')}</button></div>`).join('')}</div>`
    : `<p class="empty">${empty}</p>`);

  function trainingHtml() {
    const { state, today } = ctx;
    if (state.active) {
      return `<button class="callout" data-act="session-open">${icon('play')}<span><b>${esc(state.active.title)}</b><small>Treino em andamento. Toque para continuar.</small></span>${icon('next')}</button>`;
    }
    return scheduled().map((w) => {
      const v = core.workoutView(state, w, today);
      return `<button class="callout ${v.cleared ? 'cleared' : ''}" data-act="workout-open" data-id="${esc(w.id)}">${icon(v.cleared ? 'check' : 'treinos')}
        <span><b>${esc(w.title)}</b><small>${v.cleared ? 'Treino de hoje concluído' : `Treino de hoje · ${plural(w.items.length, 'exercício', 'exercícios')}`}</small></span>${icon('next')}</button>`;
    }).join('');
  }

  function recoveryHtml() {
    const r = core.recovery(ctx.state, ctx.today);
    if (!r) return '';
    return `<div class="section"><h2>Recuperação</h2></div><p class="note">${r.saves
      ? `Ontem ficou em branco. Conclua esta missão para manter sua sequência de ${plural(r.saves, 'dia', 'dias')}.`
      : 'Você ficou uns dias fora. Recomece leve.'}</p>
      <div class="group warm"><div class="quest">${checkRow({ act: 'recovery', id: 'r', done: r.done,
      title: 'Beber um copo de água e arrumar um cantinho por 5 minutos', sub: attrTag('DIS'), xp: core.RECOVERY_XP })}</div></div>`;
  }

  function tips() {
    const { state, today } = ctx;
    // No iPhone, o Safari e o app instalado guardam dados separados.
    if (navigator.standalone === false && !state.prefs.hideInstall) {
      return `<div class="notice"><p>Para não perder o progresso, use o app pela tela inicial: no Safari, toque em Compartilhar e em Adicionar à Tela de Início. O que você marcar aqui não passa para o app instalado.</p>
        <button class="btn small" data-act="hide-install">Entendi</button></div>`;
    }
    const last = state.lastBackup;
    if (xpByDay(state).size >= 7 && (!last || last < core.shiftDay(today, -14))) {
      return `<div class="notice"><p>${last ? 'Faz mais de duas semanas do seu último backup.' : 'Você já tem uma semana de progresso e nenhum backup.'}</p>
        <button class="btn small" data-act="export">Fazer backup</button></div>`;
    }
    return '';
  }

  function questForm(id) {
    const q = ctx.state.quests.find((x) => x.id === id);
    const v = { title: '', attr: 'DIS', diff: 'media', freq: 'diaria', days: [], ...q };
    const diffs = Object.fromEntries(Object.entries(core.DIFFS).map(([k, xp]) => [k, `${core.DIFF_NAMES[k]} +${xp} XP`]));
    ctx.openForm(q ? 'Editar missão' : 'Nova missão', `
      <label>Missão<input name="title" required maxlength="80" autocomplete="off" placeholder="Ex.: Tirar o lixo" value="${esc(v.title)}"></label>
      <div class="pair"><label>Sobe<select name="attr">${attrGroups(v.attr)}</select></label>
      <label>Dificuldade<select name="diff">${options(diffs, v.diff)}</select></label></div>
      <label>Repete<select name="freq">${options({ diaria: 'Todo dia', dias: 'Em dias da semana', semanal: 'Uma vez por semana' }, v.freq)}</select></label>
      <div id="daybox" ${v.freq === 'dias' ? '' : 'hidden'}>${dayPicker(v.days)}<p class="error" role="alert" hidden>Escolha pelo menos um dia.</p></div>
      ${q ? `<div class="pair"><button type="button" class="btn small" data-act="quest-move" data-id="${esc(id)}" data-step="-1">${icon('up')}Subir</button>
        <button type="button" class="btn small" data-act="quest-move" data-id="${esc(id)}" data-step="1">${icon('down')}Descer</button></div>` : ''}`,
    (data, form) => {
      const title = ctx.field(form, 'title');
      const freq = data.get('freq');
      const days = data.getAll('day').map(Number);
      const missing = freq === 'dias' && !days.length;
      $('#daybox .error').hidden = !missing;
      if (!title || missing) return null;
      return core.saveQuest(ctx.state, { id: q?.id ?? core.newId(), title, attr: data.get('attr'), diff: data.get('diff'), freq,
        ...(freq === 'dias' && { days }) });
    }, { onDelete: q && (() => ctx.commit(core.removeQuest(ctx.state, id), { undo: 'Missão excluída' })) });
    $('#daybox .days').onchange = () => { $('#daybox .error').hidden = true; };
    $('#form [name=freq]').onchange = (e) => { $('#daybox').hidden = e.target.value !== 'dias'; };
  }

  // Marca algo e avisa quando o dia fica completo.
  function track(next) {
    const before = progress();
    const added = Object.keys(next.log).length > Object.keys(ctx.state.log).length;
    if (added) ctx.play('done');
    ctx.commit(next);
    const now = progress();
    if (now.total > 1 && now.done === now.total && before.done < before.total) ctx.toast('Dia completo. Todas as missões de hoje foram concluídas.');
  }

  return {
    html() {
      const { state, today } = ctx;
      const p = progress();
      const weekly = state.quests.filter((q) => q.freq === 'semanal');
      const daily = state.quests.filter((q) => q.freq !== 'semanal' && core.isDue(q, today));
      return `${tips()}${hero(state, today)}${trainingHtml()}${recoveryHtml()}
        <div class="section"><div><h2>Missões de hoje</h2><p class="dim">Reiniciam em <span id="reset" class="num"></span></p></div>
          <span class="tally num" aria-label="${p.done} de ${p.total} concluídas">${p.done}<small>/${p.total}</small></span></div>
        ${list(daily, 'Nenhuma missão para hoje.')}
        ${weekly.length ? `<div class="section"><div><h2>Missões da semana</h2><p class="dim">Valem até domingo</p></div></div>${list(weekly)}` : ''}
        <button class="btn main wide" data-act="quest-edit">${icon('plus')}Nova missão</button>`;
    },
    actions: {
      quest: (b) => track(core.toggleQuest(ctx.state, b.dataset.id, ctx.today)),
      recovery: () => track(core.toggleRecovery(ctx.state, ctx.today)),
      'quest-edit': (b) => questForm(b.dataset.id),
      'quest-move': (b) => ctx.commit(core.moveQuest(ctx.state, b.dataset.id, Number(b.dataset.step))),
      'hide-install': () => ctx.commit({ ...ctx.state, prefs: { ...ctx.state.prefs, hideInstall: true } }),
      'session-open': () => session.show(),
    },
  };
}

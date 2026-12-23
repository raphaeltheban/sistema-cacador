// Aba Masmorras: desafios em etapas.
import * as core from './core.js';
import { $, attrTag, esc, icon } from './ui.js';
import { attrGroups, checkRow } from './home.js';

export function createDungeons(ctx) {
  function card(d) {
    const v = core.dungeonView(ctx.state, d, ctx.today);
    return `<section class="dungeon ${v.cleared ? 'cleared' : ''}"><header><div class="row"><h2>${esc(d.title)}</h2>
        <button class="iconbtn" data-act="dungeon-edit" data-id="${esc(d.id)}" aria-label="Editar ${esc(d.title)}">${icon('more')}</button></div>
        <div class="row"><span class="dim">${v.cleared ? 'Concluída' : `${v.doneCount} de ${v.steps.length} etapas`}</span><span class="num">Bônus +${core.CLEAR_XP} XP</span></div>
        <div class="bar"><i style="width:${(100 * v.doneCount) / v.steps.length}%"></i></div></header>
      <div class="group">${v.steps.map((s) => `<div class="quest">${checkRow({ act: 'step', id: s.id, data: `data-dungeon="${esc(d.id)}"`,
      done: s.done, title: s.title, sub: attrTag(s.attr), xp: core.STEP_XP })}</div>`).join('')}</div>
      ${v.canReopen ? `<button class="btn wide" data-act="dungeon-reopen" data-id="${esc(d.id)}">Abrir de novo</button>`
      : v.cleared ? '<p class="note">Pode ser aberta de novo amanhã.</p>' : ''}</section>`;
  }

  const stepRow = (s = { id: '', title: '', attr: 'DIS' }) => `<div class="steprow" data-step="${esc(s.id)}">
    <input aria-label="Etapa" maxlength="80" autocomplete="off" placeholder="Etapa" value="${esc(s.title)}">
    <select aria-label="Atributo">${attrGroups(s.attr)}</select>
    <button type="button" class="iconbtn" data-act="step-drop" aria-label="Remover etapa">${icon('close')}</button></div>`;

  function form(id) {
    const d = ctx.state.dungeons.find((x) => x.id === id);
    ctx.openForm(d ? 'Editar masmorra' : 'Nova masmorra', `
      <label>Nome<input name="title" required maxlength="80" autocomplete="off" placeholder="Ex.: Limpeza da garagem" value="${esc(d?.title ?? '')}"></label>
      <div class="stack" id="steps">${(d?.steps ?? [undefined, undefined, undefined]).map((s) => stepRow(s)).join('')}</div>
      <p class="error" role="alert" id="steperror" hidden>Escreva pelo menos uma etapa.</p>
      <button type="button" class="btn small" data-act="step-add">${icon('plus')}Etapa</button>`,
    (data, f) => {
      const title = ctx.field(f, 'title');
      const steps = [...f.querySelectorAll('.steprow')].map((r) => ({
        id: r.dataset.step || core.newId(), title: $('input', r).value.trim(), attr: $('select', r).value })).filter((s) => s.title);
      $('#steperror').hidden = steps.length > 0;
      return title && steps.length && core.saveDungeon(ctx.state, { id: d?.id ?? core.newId(), title, run: d?.run ?? 1, steps }, ctx.today);
    }, { onDelete: d && (() => ctx.commit(core.removeDungeon(ctx.state, id), { undo: 'Masmorra excluída' })) });
  }

  return {
    html: () => `<header class="page"><h1>Masmorras</h1><p class="dim">Desafios em etapas, com bônus para quem vai até o fim.</p></header>
      ${ctx.state.dungeons.map(card).join('') || '<p class="empty">Nenhuma masmorra aberta.</p>'}
      <button class="btn main wide" data-act="dungeon-edit">${icon('plus')}Nova masmorra</button>`,
    actions: {
      step: (b) => {
        const next = core.toggleStep(ctx.state, b.dataset.dungeon, b.dataset.id, ctx.today);
        if (Object.keys(next.log).length > Object.keys(ctx.state.log).length) ctx.play('done');
        ctx.commit(next);
      },
      'dungeon-edit': (b) => form(b.dataset.id),
      'dungeon-reopen': (b) => ctx.commit(core.reopenDungeon(ctx.state, b.dataset.id, ctx.today)),
      'step-add': () => { $('#steps').insertAdjacentHTML('beforeend', stepRow()); $('#steps').lastElementChild.firstElementChild.focus(); },
      'step-drop': (b) => b.parentElement.remove(),
    },
  };
}

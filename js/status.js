// Aba Status: atributos, histórico, conquistas e ajustes.
import * as core from './core.js';
import * as stats from './stats.js';
import { exportText } from './store.js';
import { setSound } from './fx.js';
import { $, ATTR_ORDER, emblem, esc, icon, longDay, num, options, plural, radar, shortDay } from './ui.js';
import { hero } from './home.js';

const VERSION = '2.1';
const SECTIONS = { perfil: 'Perfil', historico: 'Histórico', conquistas: 'Conquistas' };
const HOW = { FOR: 'Treinos de força', AGI: 'Cardio, saltos e alongamento', DIS: 'Rotina da casa', VIT: 'Cuidado com o espaço' };

export function createStatus(ctx, gym) {
  let section = 'perfil';
  let week = null;

  function profile() {
    const s = core.summary(ctx.state, ctx.today);
    return `${hero(ctx.state, ctx.today)}
      <div class="section"><div><h2>Atributos</h2><p class="dim">Sobem 1 ponto a cada 100 XP</p></div><span class="num dim">${num(s.xp)} XP</span></div>
      <div class="attrs">${radar(s.attrs)}<ul>${ATTR_ORDER.map((k) => `<li>${icon(k)}<span>${core.ATTRS[k]}<small>${HOW[k]}</small></span><b class="num">${s.attrs[k]}</b></li>`).join('')}</ul></div>
      <div class="section"><div><h2>Ranks</h2><p class="dim">Cada rank muda a cor do Sistema. Toque para ver.</p></div></div>
      <div class="ranks">${[...core.RANKS].reverse().map(([rank, level]) => `<button data-act="rank" data-id="${rank}" data-rank="${rank}" class="${rank === s.rank ? 'now' : ''}">
        ${emblem(rank)}<b>Nível ${level}</b><small>${rank === s.rank ? 'Seu rank' : s.level >= level ? 'Conquistado' : `Faltam ${level - s.level}`}</small></button>`).join('')}</div>
      <button class="btn wide" data-act="settings">${icon('sliders')}Ajustes e backup</button>`;
  }

  function history() {
    const { state, today } = ctx;
    const cells = stats.calendar(state, today, 5);
    const level = (xp) => (xp === 0 ? 0 : xp < 60 ? 1 : xp < 150 ? 2 : xp < 300 ? 3 : 4);
    const bars = stats.weeks(state, today, 8);
    const top = Math.max(...bars.map((w) => w.xp), 1);
    const pick = bars[week ?? bars.length - 1];
    const recs = stats.records(state);
    const active = cells.filter((c) => c.xp > 0).length;
    return `<div class="section first"><div><h2>Constância</h2><p class="dim">${plural(active, 'dia ativo', 'dias ativos')} nas últimas 5 semanas · melhor sequência: ${plural(stats.bestStreak(state), 'dia', 'dias')}</p></div></div>
      <div class="cal">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => `<span class="dim">${d}</span>`).join('')}
        ${cells.map((c) => `<button data-act="day" data-id="${c.day}" class="l${level(c.xp)} ${c.day === today ? 'now' : ''}" ${c.future ? 'disabled' : ''}
          aria-label="${longDay(c.day)}: ${c.xp} XP">${Number(c.day.slice(8))}</button>`).join('')}</div>
      <div class="section"><div><h2>XP por semana</h2><p class="dim num">Semana de ${shortDay(pick.start)}: ${num(pick.xp)} XP</p></div></div>
      <div class="weeks">${bars.map((w, i) => `<button data-act="week" data-id="${i}" aria-pressed="${w === pick}" aria-label="Semana de ${shortDay(w.start)}: ${w.xp} XP">
        <i style="height:${(100 * w.xp) / top}%"></i></button>`).join('')}</div>
      <div class="row dim num"><span>${shortDay(bars[0].start)}</span><span>${shortDay(bars.at(-1).start)}</span></div>
      <div class="section"><h2>Recordes de carga</h2></div>
      ${recs.length ? `<div class="group">${recs.slice(0, 12).map((r) => `<button class="line-row" data-act="detail" data-id="${esc(r.ex)}"><span><b>${esc(r.name)}</b><small>${shortDay(r.on)}</small></span>
        <b class="num">${num(r.kg)} kg${r.reps ? ` × ${r.reps}` : ''}</b></button>`).join('')}</div>` : '<p class="empty">Registre a carga das séries em um treino para ver seus recordes.</p>'}
      <div class="section"><h2>Treinos feitos</h2></div>
      ${state.sessions.length ? `<div class="group">${state.sessions.slice(-10).reverse().map((s) => {
        const t = stats.sessionStats(s);
        return `<button class="line-row" data-act="past" data-id="${esc(s.id)}"><span><b>${esc(s.title)}</b><small>${shortDay(s.on)} · ${t.minutes} min · ${plural(t.sets, 'série', 'séries')}</small></span>
          ${t.volume ? `<b class="num">${num(t.volume)} kg</b>` : ''}</button>`;
      }).join('')}</div>` : '<p class="empty">Seus treinos finalizados aparecem aqui.</p>'}`;
  }

  function badges() {
    const list = stats.achievements(ctx.state, ctx.today);
    return `<div class="section first"><div><h2>${list.filter((a) => a.done).length} de ${list.length} conquistas</h2><p class="dim">Toque em uma liberada para usá-la como título.</p></div></div>
      <div class="badges">${list.map((a) => `<button data-act="title" data-id="${a.id}" class="${a.done ? 'won' : ''}" ${a.done ? `aria-pressed="${ctx.state.title === a.title}"` : 'disabled'}>
        ${icon(a.done ? 'trophy' : 'lock')}<b>${a.title}</b><small>${a.how}</small>
        ${a.done ? `<small class="state">${ctx.state.title === a.title ? 'Título em uso' : 'Liberada'}</small>` : `<div class="bar"><i style="width:${(100 * a.have) / a.goal}%"></i></div><small class="num">${a.have} / ${a.goal}</small>`}</button>`).join('')}</div>`;
  }

  function settings() {
    const { state } = ctx;
    const last = state.lastBackup ? `Último backup: ${state.lastBackup.split('-').reverse().join('/')}.` : 'Você ainda não fez backup.';
    ctx.openForm('Ajustes', `
      <label>Nome do caçador<input name="name" required maxlength="24" autocomplete="off" value="${esc(state.name)}"></label>
      <label>Descanso entre séries<select name="rest">${options({ 0: 'Sem cronômetro', 30: '30 segundos', 45: '45 segundos', 60: '1 minuto', 90: '1 min 30 s', 120: '2 minutos', 180: '3 minutos' }, state.prefs.rest)}</select></label>
      <label class="switch"><input type="checkbox" name="sound" ${state.prefs.sound ? 'checked' : ''}><span>Sons</span></label>
      <div><b>Backup</b><p class="dim">Seu progresso fica só neste aparelho. ${last}</p></div>
      <div class="pair"><button type="button" class="btn small" data-act="export">Exportar</button>
      <button type="button" class="btn small" data-act="import">Importar</button></div>
      <p class="dim">Versão ${VERSION}</p>`,
    (data, form) => {
      const name = ctx.field(form, 'name');
      if (!name) return null;
      const sound = data.has('sound');
      setSound(sound);
      return { ...ctx.state, name, prefs: { ...ctx.state.prefs, sound, rest: Number(data.get('rest')) } };
    });
  }

  async function exportBackup() {
    const next = { ...ctx.state, lastBackup: ctx.today };
    const done = () => { $('#form').close(); ctx.commit({ ...ctx.state, lastBackup: ctx.today }); ctx.toast('Backup exportado.'); };
    const name = `cacador-${ctx.today}.json`;
    const file = new File([exportText(next)], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        done();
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
    done();
  }

  return {
    enter: () => gym.enter(),
    html: () => `<div class="seg">${Object.entries(SECTIONS).map(([k, v]) => `<button data-act="status-section" data-id="${k}" aria-pressed="${k === section}">${v}</button>`).join('')}</div>
      ${{ perfil: profile, historico: history, conquistas: badges }[section]()}`,
    actions: {
      'status-section': (b) => { section = b.dataset.id; ctx.render({ enter: true }); },
      rank: (b) => ctx.previewRank(b.dataset.id),
      settings, export: exportBackup,
      import: () => { $('#form').close(); $('#file').click(); },
      week: (b) => { week = Number(b.dataset.id); ctx.render(); },
      title: (b) => {
        const a = stats.achievements(ctx.state, ctx.today).find((x) => x.id === b.dataset.id);
        ctx.commit({ ...ctx.state, title: ctx.state.title === a.title ? null : a.title });
      },
      day: (b) => {
        const list = stats.dayEntries(ctx.state, b.dataset.id);
        const text = longDay(b.dataset.id);
        ctx.say(text[0].toUpperCase() + text.slice(1), list.length ? `<ul class="plain">${list.map((e) => `<li class="row"><span>${esc(e.title)}</span><span class="num">+${e.xp} XP</span></li>`).join('')}</ul>`
          : '<p class="dim">Nenhum registro neste dia.</p>', true);
      },
      past: (b) => {
        const s = ctx.state.sessions.find((x) => x.id === b.dataset.id);
        ctx.say(s.title, `<p class="dim">${longDay(s.on)}</p><ul class="plain">${s.items.map((i) => {
          const sets = i.sets.filter((x) => x.done);
          return `<li><b>${esc(i.name)}</b><small class="num">${sets.length ? sets.map((x) => (x.kg ? `${num(x.kg)} kg${x.reps ? ` × ${x.reps}` : ''}` : x.reps ?? esc(i.target))).join(' · ') : 'Não feito'}</small></li>`;
        }).join('')}</ul>`, true);
      },
    },
  };
}

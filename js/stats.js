// Leituras do progresso: histórico, recordes e conquistas. Nada aqui altera o estado.
import { shiftDay, weekKey, levelInfo, summary } from './core.js';

const entries = (state) => Object.entries(state.log);

export function xpByDay(state) {
  const map = new Map();
  for (const [, e] of entries(state)) map.set(e.on, (map.get(e.on) ?? 0) + e.xp);
  return map;
}

export function weeks(state, today, n) {
  const byDay = xpByDay(state);
  return Array.from({ length: n }, (_, i) => {
    const start = shiftDay(weekKey(today), -7 * (n - 1 - i));
    let xp = 0;
    for (let d = 0; d < 7; d++) xp += byDay.get(shiftDay(start, d)) ?? 0;
    return { start, xp };
  });
}

// `n` semanas de segunda a domingo, terminando na atual.
export function calendar(state, today, n) {
  const byDay = xpByDay(state);
  const start = shiftDay(weekKey(today), -7 * (n - 1));
  return Array.from({ length: 7 * n }, (_, i) => {
    const day = shiftDay(start, i);
    return { day, xp: byDay.get(day) ?? 0, future: day > today };
  });
}

export function bestStreak(state) {
  const days = [...xpByDay(state).keys()].sort();
  const known = new Set(days);
  let best = 0;
  let run = 0;
  for (const d of days) {
    const before = shiftDay(d, -1);
    const linked = known.has(before) || (state.log[`r:${before}`] && known.has(shiftDay(before, -1)));
    run = linked ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

export function dayEntries(state, day) {
  const unknown = { d: 'Missão excluída', w: 'Missão excluída', m: 'Etapa de masmorra', t: 'Exercício de treino', r: 'Recuperação' };
  return entries(state).filter(([, e]) => e.on === day).map(([key, e]) => ({
    title: e.title ?? state.quests.find((q) => key.endsWith(`|${q.id}`))?.title ?? unknown[key[0]] ?? 'Registro',
    xp: e.xp, attr: e.attr }));
}

const heaviest = (sets) => sets.filter((x) => x.done && x.kg > 0)
  .reduce((best, x) => (!best || x.kg > best.kg ? x : best), null);

export function records(state) {
  const map = new Map();
  for (const s of [...state.sessions].sort((a, b) => a.start - b.start)) {
    for (const i of s.items) {
      const top = heaviest(i.sets);
      if (!top) continue;
      const r = map.get(i.ex) ?? { ex: i.ex, name: i.name, kg: 0, reps: null, on: s.on, history: [] };
      r.history.push({ on: s.on, kg: top.kg });
      if (top.kg > r.kg) Object.assign(r, { kg: top.kg, reps: top.reps, on: s.on });
      map.set(i.ex, r);
    }
  }
  return [...map.values()].sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : 0));
}

// Supera a melhor marca de treinos já encerrados? A primeira vez não conta como recorde.
export function isRecord(state, ex, kg) {
  const before = records(state).find((r) => r.ex === ex);
  return Boolean(before) && kg > before.kg;
}

export function sessionStats(s) {
  const done = s.items.flatMap((i) => i.sets.filter((x) => x.done));
  return { sets: done.length, volume: done.reduce((t, x) => t + (x.kg ?? 0) * (x.reps ?? 0), 0),
    minutes: Math.max(1, Math.round(((s.end ?? s.start) - s.start) / 60000)) };
}

export function achievements(state, today) {
  const log = entries(state);
  const count = (fn) => log.filter(fn).length;
  const quests = count(([k]) => /^[dw]:/.test(k));
  const home = count(([k, e]) => /^[dwm]:/.test(k) && !k.endsWith('#bonus') && (e.attr === 'DIS' || e.attr === 'VIT'));
  const workouts = count(([k]) => k.startsWith('t:') && k.endsWith('#bonus'));
  const dungeons = count(([k]) => k.startsWith('m:') && k.endsWith('#bonus'));
  const back = count(([k]) => k.startsWith('r:'));
  const streak = bestStreak(state);
  const { xp, attrs } = summary(state, today);
  const { level } = levelInfo(xp);
  const tons = state.sessions.reduce((t, s) => t + sessionStats(s).volume, 0) / 1000;
  const list = [
    ['inicio', 'Desperto', 'Conclua a primeira missão', quests, 1],
    ['m50', 'Cumpridor', 'Conclua 50 missões', quests, 50],
    ['m300', 'Implacável', 'Conclua 300 missões', quests, 300],
    ['s3', 'Em ritmo', 'Mantenha 3 dias seguidos', streak, 3],
    ['s7', 'Semana de aço', 'Mantenha 7 dias seguidos', streak, 7],
    ['s30', 'Inquebrável', 'Mantenha 30 dias seguidos', streak, 30],
    ['s100', 'Lenda viva', 'Mantenha 100 dias seguidos', streak, 100],
    ['t1', 'Primeiro ferro', 'Complete um treino', workouts, 1],
    ['t25', 'Forjado', 'Complete 25 treinos', workouts, 25],
    ['t100', 'Corpo de aço', 'Complete 100 treinos', workouts, 100],
    ['ton', 'Move montanhas', 'Levante 10 toneladas somadas', Math.floor(tons), 10],
    ['c25', 'Guardião do lar', 'Conclua 25 tarefas de casa', home, 25],
    ['c150', 'Senhor do castelo', 'Conclua 150 tarefas de casa', home, 150],
    ['d1', 'Explorador', 'Conclua uma masmorra', dungeons, 1],
    ['d15', 'Conquistador', 'Conclua 15 masmorras', dungeons, 15],
    ['volta', 'Nunca desiste', 'Conclua uma recuperação', back, 1],
    ['eq', 'Equilíbrio', 'Leve os quatro atributos a 20', Math.min(...Object.values(attrs)), 20],
    ['n10', 'Rank D', 'Alcance o nível 10', level, 10],
    ['n35', 'Rank B', 'Alcance o nível 35', level, 35],
    ['n70', 'Rank S', 'Alcance o nível 70', level, 70],
  ];
  return list.map(([id, title, how, value, goal]) => ({ id, title, how, goal, have: Math.min(value, goal), done: value >= goal }));
}

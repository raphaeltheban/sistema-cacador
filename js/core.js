// Regras do jogo. Tudo é calculado a partir de `log`: cada conclusão tem uma
// chave única por período, então marcar duas vezes nunca duplica XP.

export const ATTRS = { FOR: 'Força', AGI: 'Agilidade', DIS: 'Disciplina', VIT: 'Vitalidade' };
export const KIND = { FOR: 'treino', AGI: 'treino', DIS: 'casa', VIT: 'casa' };
export const DIFFS = { facil: 30, media: 50, dificil: 80, epica: 120 };
export const DIFF_NAMES = { facil: 'Fácil', media: 'Média', dificil: 'Difícil', epica: 'Épica' };
export const RANKS = [['S', 70], ['A', 50], ['B', 35], ['C', 20], ['D', 10], ['E', 1]];
export const STEP_XP = 30;
export const CLEAR_XP = 100;
export const RECOVERY_XP = 30;
export const EXERCISE_XP = 15;
export const WORKOUT_XP = 50;
export const EQUIPS = { corpo: 'Sem equipamento', halteres: 'Halteres', barra: 'Barra', barraw: 'Barra W',
  polia: 'Polia (cabo)', maquina: 'Máquina', smith: 'Smith', fixa: 'Barra fixa e paralelas', kettlebell: 'Kettlebell',
  elastico: 'Elástico', cardio: 'Esteira, bicicleta e outros de cardio', corda: 'Corda', bola: 'Bola de exercício',
  medicinal: 'Bola medicinal', rolo: 'Rolo de liberação', outros: 'Outros' };
export const TYPES = { forca: 'Força', cardio: 'Cardio', alongamento: 'Alongamento', saltos: 'Saltos', olimpico: 'Levantamento olímpico' };
export const attrFor = (type) => (['cardio', 'alongamento', 'saltos'].includes(type) ? 'AGI' : 'FOR');

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // meio-dia evita saltos de horário de verão
};
export function shiftDay(key, n) {
  const d = parse(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export const weekday = (key) => parse(key).getDay();
export const weekKey = (key) => shiftDay(key, -((parse(key).getDay() + 6) % 7));

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function newState() {
  const q = (id, title, attr, diff, freq = 'diaria') => ({ id, title, attr, diff, freq });
  const steps = (attr, ...titles) => titles.map((title, i) => ({ id: `e${i}`, title, attr }));
  return {
    v: 1,
    name: 'Caçador',
    quests: [
      q('q1', '30 flexões', 'FOR', 'media'),
      q('q2', 'Caminhar 20 minutos', 'AGI', 'media'),
      q('q3', 'Lavar a louça', 'DIS', 'facil'),
      q('q4', 'Arrumar a cama', 'DIS', 'facil'),
      q('q5', 'Treino de pernas', 'FOR', 'epica', 'semanal'),
      q('q6', 'Limpar o banheiro', 'VIT', 'dificil', 'semanal'),
    ],
    dungeons: [
      { id: 'd1', title: 'Faxina geral', run: 1,
        steps: steps('VIT', 'Cozinha', 'Banheiro', 'Quarto', 'Sala', 'Tirar o lixo') },
      { id: 'd2', title: 'Treino completo', run: 1,
        steps: steps('FOR', 'Aquecimento', 'Peito e braços', 'Costas', 'Pernas', 'Alongamento') },
    ],
    workouts: [],
    customs: [],
    sessions: [],
    active: null,
    title: null,
    prefs: { sound: true, rest: 90 },
    log: {},
    lastBackup: null,
  };
}

function toggleEntry(state, key, entry) {
  const log = { ...state.log };
  if (log[key]) delete log[key];
  else log[key] = entry;
  return { ...state, log };
}

const questKey = (q, today) =>
  q.freq === 'semanal' ? `w:${weekKey(today)}|${q.id}` : `d:${today}|${q.id}`;

export const isDue = (q, today) => q.freq !== 'dias' || q.days.includes(weekday(today));
export const isDone = (state, quest, today) => Boolean(state.log[questKey(quest, today)]);

export function toggleQuest(state, id, today) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return state;
  return toggleEntry(state, questKey(q, today), { xp: DIFFS[q.diff], attr: q.attr, on: today, title: q.title });
}

const upsert = (list, item) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
const without = (list, id) => list.filter((x) => x.id !== id);

export const saveQuest = (state, quest) => ({ ...state, quests: upsert(state.quests, quest) });
export const removeQuest = (state, id) => ({ ...state, quests: without(state.quests, id) });

const group = (q) => (q.freq === 'semanal' ? 'semana' : 'dia');
export function moveQuest(state, id, step) {
  const from = state.quests.findIndex((q) => q.id === id);
  let to = from + step;
  while (state.quests[to] && group(state.quests[to]) !== group(state.quests[from])) to += step;
  if (from < 0 || !state.quests[to]) return state;
  const quests = [...state.quests];
  [quests[from], quests[to]] = [quests[to], quests[from]];
  return { ...state, quests };
}

// ---- Masmorras ----
const stepKey = (d, stepId) => `m:${d.id}:${d.run}|${stepId}`;
const bonusKey = (d) => `m:${d.id}:${d.run}#bonus`;

// O bônus existe se, e só se, todas as chaves estão concluídas.
function syncBonus(state, keys, key, entry) {
  const all = keys.length > 0 && keys.every((k) => state.log[k]);
  return all === Boolean(state.log[key]) ? state : toggleEntry(state, key, entry);
}
const syncDungeon = (state, d, today) => syncBonus(state, d.steps.map((s) => stepKey(d, s.id)), bonusKey(d),
  { xp: CLEAR_XP, attr: d.steps[0]?.attr ?? 'DIS', on: today, title: `${d.title} concluída` });

export function toggleStep(state, dungeonId, stepId, today) {
  const d = state.dungeons.find((x) => x.id === dungeonId);
  const s = d?.steps.find((x) => x.id === stepId);
  if (!s) return state;
  const next = toggleEntry(state, stepKey(d, stepId), { xp: STEP_XP, attr: s.attr, on: today, title: s.title });
  return syncDungeon(next, d, today);
}

export function dungeonView(state, d, today) {
  const steps = d.steps.map((s) => ({ ...s, done: Boolean(state.log[stepKey(d, s.id)]) }));
  const bonus = state.log[bonusKey(d)];
  return {
    steps,
    doneCount: steps.filter((s) => s.done).length,
    cleared: Boolean(bonus),
    canReopen: Boolean(bonus) && bonus.on < today,
  };
}

export function reopenDungeon(state, id, today) {
  const d = state.dungeons.find((x) => x.id === id);
  if (!d || !dungeonView(state, d, today).canReopen) return state;
  return { ...state, dungeons: upsert(state.dungeons, { ...d, run: d.run + 1 }) };
}

export const saveDungeon = (state, dungeon, today = dayKey(new Date())) =>
  syncDungeon({ ...state, dungeons: upsert(state.dungeons, dungeon) }, dungeon, today);
export const removeDungeon = (state, id) => ({ ...state, dungeons: without(state.dungeons, id) });

// ---- Academia ----
const exKey = (workoutId, ex, on) => `t:${on}:${workoutId}|${ex}`;
const workoutBonusKey = (workoutId, on) => `t:${on}:${workoutId}#bonus`;

export function workoutView(state, w, today) {
  const doneCount = w.items.filter((i) => state.log[exKey(w.id, i.ex, today)]).length;
  return { doneCount, cleared: Boolean(state.log[workoutBonusKey(w.id, today)]) };
}

export const saveWorkout = (state, w) => ({ ...state, workouts: upsert(state.workouts, w) });
export const removeWorkout = (state, id) => ({ ...state, workouts: without(state.workouts, id) });

// Séries da última vez em que o exercício foi feito.
export function lastSets(state, ex) {
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const sets = state.sessions[i].items.find((x) => x.ex === ex)?.sets.filter((x) => x.done);
    if (sets?.length) return sets;
  }
  return [];
}

// Um treino por dia: começar de novo reabre o que já foi feito hoje.
export function startSession(state, workoutId, lookup, today, now) {
  const w = state.workouts.find((x) => x.id === workoutId);
  if (!w?.items.length || state.active) return state;
  const done = state.sessions.find((x) => x.workout === workoutId && x.on === today);
  if (done) {
    return { ...state, sessions: state.sessions.filter((x) => x !== done), active: { ...done, end: null } };
  }
  const items = w.items.map((i) => {
    const { name, type } = lookup(i.ex);
    const last = lastSets(state, i.ex);
    const only = /^\d+$/.test(i.reps) ? Number(i.reps) : null;
    const already = Boolean(state.log[exKey(w.id, i.ex, today)]);
    return { ex: i.ex, name, type, target: i.reps, sets: Array.from({ length: i.sets }, (_, n) => {
      const before = last[n] ?? last.at(-1);
      return { kg: before?.kg ?? null, reps: before?.reps ?? only, done: already };
    }) };
  });
  return { ...state, active: { id: newId(), workout: w.id, title: w.title, on: today, start: now, end: null, items } };
}

function syncSession(state) {
  const a = state.active;
  const log = { ...state.log };
  let complete = true;
  for (const i of a.items) {
    const key = exKey(a.workout, i.ex, a.on);
    if (!i.sets.every((x) => x.done)) {
      complete = false;
      delete log[key];
    } else log[key] ??= { xp: EXERCISE_XP, attr: attrFor(i.type), on: a.on, title: i.name };
  }
  const bonus = workoutBonusKey(a.workout, a.on);
  if (!complete) delete log[bonus];
  else log[bonus] ??= { xp: WORKOUT_XP, attr: attrFor(a.items[0].type), on: a.on, title: `${a.title} concluído` };
  return { ...state, log };
}

const editSets = (state, i, fn) => ({ ...state, active: { ...state.active,
  items: state.active.items.map((x, n) => (n === i ? { ...x, sets: fn(x.sets) } : x)) } });

export const patchSet = (state, i, n, patch) =>
  editSets(state, i, (sets) => sets.map((x, k) => (k === n ? { ...x, ...patch } : x)));

export function toggleSet(state, i, n) {
  return syncSession(editSets(state, i, (sets) => {
    const { kg, reps, done } = sets[n];
    return sets.map((x, k) => {
      if (k === n) return { ...x, done: !done };
      if (k === n + 1 && !done && !x.done && x.kg === null) return { ...x, kg, reps: kg === null ? x.reps : reps };
      return x;
    });
  }));
}
export const addSet = (state, i) =>
  syncSession(editSets(state, i, (sets) => (sets.length < 20 ? [...sets, { ...sets.at(-1), done: false }] : sets)));
export const dropSet = (state, i) =>
  syncSession(editSets(state, i, (sets) => (sets.length > 1 ? sets.slice(0, -1) : sets)));

export function finishSession(state, now) {
  const a = state.active;
  if (!a) return state;
  const any = a.items.some((i) => i.sets.some((x) => x.done));
  return { ...state, active: null, sessions: any ? [...state.sessions, { ...a, end: now }] : state.sessions };
}

export function discardSession(state) {
  const a = state.active;
  if (!a) return state;
  const log = { ...state.log };
  for (const i of a.items) delete log[exKey(a.workout, i.ex, a.on)];
  delete log[workoutBonusKey(a.workout, a.on)];
  return { ...state, active: null, log };
}

const planWorkoutId = (plan, i) => `${plan.id}-${i}`;
export const hasPlan = (state, plan) =>
  plan.workouts.every((_, i) => state.workouts.some((w) => w.id === planWorkoutId(plan, i)));
export function addPlan(state, plan) {
  return plan.workouts.reduce((st, w, i) => {
    const id = planWorkoutId(plan, i);
    if (st.workouts.some((x) => x.id === id)) return st;
    return saveWorkout(st, { id, title: w.title, days: w.days ?? [],
      items: w.items.map(([ex, sets, reps]) => ({ ex, sets, reps })) });
  }, state);
}

export const saveCustom = (state, ex) => ({ ...state, customs: upsert(state.customs, ex) });
export function removeCustom(state, id) {
  const next = { ...state, customs: without(state.customs, id) };
  return next.workouts.filter((w) => w.items.some((i) => i.ex === id))
    .reduce((st, w) => saveWorkout(st, { ...w, items: w.items.filter((i) => i.ex !== id) }), next);
}

// ---- Sequência e recuperação ----
const recoveryKey = (missed) => `r:${missed}`;
const activeDays = (state) => new Set(Object.values(state.log).map((e) => e.on));

// Dias mantidos seguidos até `end`. Um dia recuperado une os vizinhos sem somar.
function runEndingAt(state, days, end) {
  let n = 0;
  for (let d = end; ; d = shiftDay(d, -1)) {
    if (days.has(d)) n += 1;
    else if (!state.log[recoveryKey(d)]) return n;
  }
}

export function recovery(state, today) {
  const days = activeDays(state);
  const missed = shiftDay(today, -1);
  if (days.has(missed) || ![...days].some((d) => d < missed)) return null;
  return {
    done: Boolean(state.log[recoveryKey(missed)]),
    saves: runEndingAt(state, days, shiftDay(missed, -1)),
  };
}

export function toggleRecovery(state, today) {
  if (!recovery(state, today)) return state;
  return toggleEntry(state, recoveryKey(shiftDay(today, -1)), { xp: RECOVERY_XP, attr: 'DIS', on: today, title: 'Recuperação' });
}

// ---- Resumo ----
export const rankFor = (level) => RANKS.find(([, min]) => level >= min)[0];

export function levelInfo(xp) {
  let level = 1;
  let into = xp;
  let need = 100;
  while (into >= need) {
    into -= need;
    level += 1;
    need += 25;
  }
  return { level, into, need, rank: rankFor(level) };
}

export function summary(state, today) {
  const byAttr = { FOR: 0, AGI: 0, DIS: 0, VIT: 0 };
  let xp = 0;
  for (const e of Object.values(state.log)) {
    xp += e.xp;
    byAttr[e.attr] += e.xp;
  }
  const attrs = Object.fromEntries(
    Object.entries(byAttr).map(([k, v]) => [k, 10 + Math.floor(v / 100)]));
  const days = activeDays(state);
  const end = days.has(today) ? today : shiftDay(today, -1);
  return { xp, ...levelInfo(xp), attrs, streak: runEndingAt(state, days, end) };
}

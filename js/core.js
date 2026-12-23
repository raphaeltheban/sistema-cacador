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

export const isDone = (state, quest, today) => Boolean(state.log[questKey(quest, today)]);

export function toggleQuest(state, id, today) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return state;
  return toggleEntry(state, questKey(q, today), { xp: DIFFS[q.diff], attr: q.attr, on: today });
}

const upsert = (list, item) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
const without = (list, id) => list.filter((x) => x.id !== id);

export const saveQuest = (state, quest) => ({ ...state, quests: upsert(state.quests, quest) });
export const removeQuest = (state, id) => ({ ...state, quests: without(state.quests, id) });

// ---- Masmorras ----
const stepKey = (d, stepId) => `m:${d.id}:${d.run}|${stepId}`;
const bonusKey = (d) => `m:${d.id}:${d.run}#bonus`;

// O bônus existe se, e só se, todas as chaves estão concluídas.
function syncBonus(state, keys, key, entry) {
  const all = keys.length > 0 && keys.every((k) => state.log[k]);
  return all === Boolean(state.log[key]) ? state : toggleEntry(state, key, entry);
}
const syncDungeon = (state, d, today) => syncBonus(state, d.steps.map((s) => stepKey(d, s.id)), bonusKey(d),
  { xp: CLEAR_XP, attr: d.steps[0]?.attr ?? 'DIS', on: today });

export function toggleStep(state, dungeonId, stepId, today) {
  const d = state.dungeons.find((x) => x.id === dungeonId);
  const s = d?.steps.find((x) => x.id === stepId);
  if (!s) return state;
  const next = toggleEntry(state, stepKey(d, stepId), { xp: STEP_XP, attr: s.attr, on: today });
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
const exKey = (w, ex, today) => `t:${today}:${w.id}|${ex}`;
const workoutBonusKey = (w, today) => `t:${today}:${w.id}#bonus`;
const syncWorkout = (state, w, today) => syncBonus(state, w.items.map((i) => exKey(w, i.ex, today)),
  workoutBonusKey(w, today), { xp: WORKOUT_XP, attr: 'FOR', on: today });

export function toggleExercise(state, workoutId, ex, type, today) {
  const w = state.workouts.find((x) => x.id === workoutId);
  if (!w?.items.some((i) => i.ex === ex)) return state;
  return syncWorkout(toggleEntry(state, exKey(w, ex, today), { xp: EXERCISE_XP, attr: attrFor(type), on: today }), w, today);
}

export function workoutView(state, w, today) {
  const items = w.items.map((i) => ({ ...i, done: Boolean(state.log[exKey(w, i.ex, today)]) }));
  return { items, doneCount: items.filter((i) => i.done).length, cleared: Boolean(state.log[workoutBonusKey(w, today)]) };
}

export const saveWorkout = (state, w, today) =>
  syncWorkout({ ...state, workouts: upsert(state.workouts, w) }, w, today);
export const removeWorkout = (state, id) => ({ ...state, workouts: without(state.workouts, id) });

const planWorkoutId = (plan, i) => `${plan.id}-${i}`;
export const hasPlan = (state, plan) =>
  plan.workouts.every((_, i) => state.workouts.some((w) => w.id === planWorkoutId(plan, i)));
export function addPlan(state, plan, today) {
  return plan.workouts.reduce((st, w, i) => {
    const id = planWorkoutId(plan, i);
    if (st.workouts.some((x) => x.id === id)) return st;
    return saveWorkout(st, { id, title: w.title, items: w.items.map(([ex, sets, reps]) => ({ ex, sets, reps })) }, today);
  }, state);
}

export const saveCustom = (state, ex) => ({ ...state, customs: upsert(state.customs, ex) });
export function removeCustom(state, id, today) {
  const next = { ...state, customs: without(state.customs, id) };
  return next.workouts.filter((w) => w.items.some((i) => i.ex === id))
    .reduce((st, w) => saveWorkout(st, { ...w, items: w.items.filter((i) => i.ex !== id) }, today), next);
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
  return toggleEntry(state, recoveryKey(shiftDay(today, -1)), { xp: RECOVERY_XP, attr: 'DIS', on: today });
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

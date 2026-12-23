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

function syncBonus(state, d, today) {
  const all = d.steps.length > 0 && d.steps.every((s) => state.log[stepKey(d, s.id)]);
  const key = bonusKey(d);
  if (all === Boolean(state.log[key])) return state;
  return toggleEntry(state, key, { xp: CLEAR_XP, attr: d.steps[0]?.attr ?? 'DIS', on: today });
}

export function toggleStep(state, dungeonId, stepId, today) {
  const d = state.dungeons.find((x) => x.id === dungeonId);
  const s = d?.steps.find((x) => x.id === stepId);
  if (!s) return state;
  const next = toggleEntry(state, stepKey(d, stepId), { xp: STEP_XP, attr: s.attr, on: today });
  return syncBonus(next, d, today);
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
  syncBonus({ ...state, dungeons: upsert(state.dungeons, dungeon) }, dungeon, today);
export const removeDungeon = (state, id) => ({ ...state, dungeons: without(state.dungeons, id) });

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

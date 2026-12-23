import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/core.js';
import * as st from '../js/stats.js';
import { createStore, parseBackup, KEY } from '../js/store.js';

const HOJE = '2026-12-23'; // quarta
const NOW = 1_800_000_000_000;
const lookup = (id) => ({ id, name: id, type: id === 'corda' ? 'cardio' : 'forca' });
const treino = { id: 't1', title: 'Peito', days: [3], items: [{ ex: 'supino', sets: 2, reps: '10' }, { ex: 'corda', sets: 1, reps: '30 s' }] };
const start = (s = c.saveWorkout(c.newState(), treino), day = HOJE) => c.startSession(s, 't1', lookup, day, NOW);
const all = (s, kg) => {
  for (const [i, item] of s.active.items.entries()) for (const n of item.sets.keys()) {
    if (kg && i === 0) s = c.patchSet(s, i, n, { kg, reps: 10 });
    s = c.toggleSet(s, i, n);
  }
  return s;
};

// Exatamente o formato gravado pela versão 1 no celular do usuário.
const V1 = { v: 1, name: 'Raph', quests: [{ id: 'q1', title: '30 flexões', attr: 'FOR', diff: 'media', freq: 'diaria' }],
  dungeons: [{ id: 'd1', title: 'Faxina', run: 2, steps: [{ id: 'e0', title: 'Cozinha', attr: 'VIT' }] }],
  workouts: [{ id: 'abc-0', title: 'A', items: [{ ex: 'supino', sets: 3, reps: '10' }, { ex: 'corda', sets: 1, reps: '5 min' }] }],
  customs: [], lastBackup: null,
  log: { [`d:${HOJE}|q1`]: { xp: 50, attr: 'FOR', on: HOJE }, [`t:${HOJE}:abc-0|supino`]: { xp: 15, attr: 'FOR', on: HOJE } } };

test('progresso da versão 1 abre sem perda, direto e por backup', () => {
  const m = new Map([[KEY, JSON.stringify(V1)]]);
  const { state, notice, fresh } = createStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }).load();
  for (const s of [state, parseBackup(JSON.stringify(V1))]) {
    assert.equal(s.name, 'Raph');
    assert.deepEqual(s.log, V1.log);
    assert.deepEqual(s.quests, V1.quests);
    assert.deepEqual(s.dungeons, V1.dungeons);
    assert.deepEqual(s.workouts[0].items, V1.workouts[0].items);
    assert.deepEqual([s.sessions, s.active, s.workouts[0].days], [[], null, []]);
    assert.equal(c.summary(s, HOJE).xp, 65);
  }
  assert.equal(notice, null);
  assert.equal(fresh, false);
});

test('exercício já marcado na versão 1 hoje continua feito ao iniciar o treino', () => {
  const s = c.startSession(parseBackup(JSON.stringify(V1)), 'abc-0', lookup, HOJE, NOW);
  assert.deepEqual(s.active.items[0].sets.map((x) => x.done), [true, true, true]);
  const s2 = c.toggleSet(s, 1, 0);
  assert.equal(c.summary(s2, HOJE).xp, 65 + 15 + 50);
});

test('treino: exercício rende ao fechar as séries e o bônus ao fechar tudo', () => {
  let s = start();
  s = c.toggleSet(s, 0, 0);
  assert.equal(c.summary(s, HOJE).xp, 0);
  s = c.toggleSet(s, 0, 1);
  assert.equal(c.summary(s, HOJE).xp, 15);
  s = c.toggleSet(s, 1, 0);
  assert.equal(c.summary(s, HOJE).xp, 80);
  assert.equal(c.toggleSet(s, 1, 0).active.items[1].sets[0].done, false);
  assert.equal(c.summary(c.toggleSet(s, 1, 0), HOJE).xp, 15);
});

test('concluir uma série leva a carga para a próxima vazia', () => {
  let s = c.patchSet(start(), 0, 0, { kg: 40, reps: 9 });
  s = c.toggleSet(s, 0, 0);
  assert.deepEqual(s.active.items[0].sets[1], { kg: 40, reps: 9, done: false });
});

test('finalizar guarda o histórico; refazer no mesmo dia reabre sem XP em dobro', () => {
  let s = c.finishSession(all(start(), 40), NOW + 60000);
  assert.equal(s.active, null);
  assert.equal(s.sessions.length, 1);
  assert.equal(c.summary(s, HOJE).xp, 80);
  s = start(s);
  assert.equal(s.sessions.length, 0);
  assert.equal(s.active.items[0].sets[0].kg, 40);
  s = c.finishSession(s, NOW + 90000);
  assert.equal(c.summary(s, HOJE).xp, 80);
});

test('finalizar sem nenhuma série não cria histórico; descartar devolve o XP', () => {
  assert.deepEqual(c.finishSession(start(), NOW).sessions, []);
  const s = c.discardSession(all(start(), 40));
  assert.equal(s.active, null);
  assert.equal(c.summary(s, HOJE).xp, 0);
});

test('treino que passa da meia-noite conta no dia em que começou', () => {
  const s = c.finishSession(all(start()), NOW);
  assert.ok(Object.values(s.log).every((e) => e.on === HOJE));
});

test('próximo treino sugere as cargas da última vez', () => {
  const s = start(c.finishSession(all(start(), 42.5), NOW), '2026-12-30');
  assert.deepEqual(s.active.items[0].sets[0], { kg: 42.5, reps: 10, done: false });
});

test('acrescentar e tirar séries respeita o mínimo de uma', () => {
  let s = c.addSet(start(), 0);
  assert.equal(s.active.items[0].sets.length, 3);
  for (let i = 0; i < 5; i++) s = c.dropSet(s, 0);
  assert.equal(s.active.items[0].sets.length, 1);
});

test('missão em dias escolhidos aparece só neles', () => {
  const q = { id: 'x', title: 'Lixo', attr: 'DIS', diff: 'facil', freq: 'dias', days: [1, 3] };
  assert.equal(c.isDue(q, HOJE), true);
  assert.equal(c.isDue(q, '2026-12-24'), false);
  assert.equal(c.isDue({ ...q, freq: 'diaria' }, '2026-12-24'), true);
  const s = c.toggleQuest(c.saveQuest(c.newState(), q), 'x', HOJE);
  assert.equal(c.isDone(s, q, HOJE), true);
});

test('mover missão troca só com a vizinha do mesmo grupo', () => {
  const ids = (s) => s.quests.map((q) => q.id);
  const s = c.newState();
  assert.deepEqual(ids(c.moveQuest(s, 'q2', -1)).slice(0, 2), ['q2', 'q1']);
  assert.deepEqual(ids(c.moveQuest(s, 'q1', -1)), ids(s));
  assert.deepEqual(ids(c.moveQuest(s, 'q6', -1)).slice(4), ['q6', 'q5']);
});

test('planos trazem a agenda da semana', () => {
  const s = c.addPlan(c.newState(), { id: 'p', workouts: [{ title: 'A', days: [1, 5], items: [['supino', 3, '10']] }] });
  assert.deepEqual(s.workouts[0].days, [1, 5]);
});

test('recordes: maior carga por exercício e evolução por dia', () => {
  let s = c.finishSession(all(start(), 40), NOW);
  s = c.finishSession(all(start(s, '2026-12-30'), 45), NOW);
  const [r] = st.records(s);
  assert.deepEqual([r.ex, r.kg, r.reps, r.on], ['supino', 45, 10, '2026-12-30']);
  assert.deepEqual(r.history, [{ on: HOJE, kg: 40 }, { on: '2026-12-30', kg: 45 }]);
});

test('recorde só conta ao superar uma marca anterior', () => {
  const first = start();
  assert.equal(st.isRecord(first, 'supino', 40), false);
  const again = start(c.finishSession(all(first, 40), NOW), '2026-12-30');
  assert.equal(st.isRecord(again, 'supino', 40), false);
  assert.equal(st.isRecord(again, 'supino', 42), true);
});

test('histórico: XP por semana, calendário e melhor sequência', () => {
  let s = c.newState();
  for (const d of ['2026-12-14', '2026-12-15', '2026-12-16', HOJE]) s = c.toggleQuest(s, 'q1', d);
  assert.deepEqual(st.weeks(s, HOJE, 3).map((w) => w.xp), [0, 150, 50]);
  const heat = st.calendar(s, HOJE, 2);
  assert.equal(heat.length, 14);
  assert.deepEqual([heat[0].day, heat[0].xp, heat[13].future], ['2026-12-14', 50, true]);
  assert.equal(st.bestStreak(s), 3);
});

test('detalhe do dia traz nomes, mesmo de missão excluída', () => {
  let s = c.toggleQuest(c.newState(), 'q1', HOJE);
  s = c.removeQuest(s, 'q1');
  assert.deepEqual(st.dayEntries(s, HOJE), [{ title: '30 flexões', xp: 50, attr: 'FOR' }]);
  assert.equal(st.dayEntries(parseBackup(JSON.stringify({ ...V1, quests: [] })), HOJE)[0].title, 'Missão excluída');
});

test('conquistas: progresso limitado à meta e ids únicos', () => {
  const s = c.toggleQuest(c.newState(), 'q1', HOJE);
  const list = st.achievements(s, HOJE);
  assert.equal(new Set(list.map((a) => a.id)).size, list.length);
  assert.ok(list.find((a) => a.id === 'inicio').done);
  assert.ok(list.every((a) => a.have <= a.goal && a.done === (a.have === a.goal)));
  assert.equal(st.achievements(c.newState(), HOJE).some((a) => a.done), false);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as c from '../js/core.js';
import { PLANS } from '../js/plans.js';
import { exportText, parseBackup } from '../js/store.js';

const HOJE = '2026-12-23';
const lib = JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url)));
const ids = new Set(lib.map((x) => x.id));
const treino = { id: 't1', title: 'Peito', items: [
  { ex: 'Pushups', sets: 3, reps: '10' }, { ex: 'Rope_Jumping', sets: 1, reps: '5 min' }] };
const start = () => c.saveWorkout(c.newState(), treino, HOJE);

test('biblioteca: ids únicos, passos, equipamento conhecido e animação no disco', () => {
  assert.equal(lib.length, 880);
  assert.equal(ids.size, lib.length);
  for (const x of lib) {
    assert.ok(x.name && x.steps.length && x.muscles.length, x.id);
    assert.ok(c.EQUIPS[x.equip] && c.TYPES[x.type], x.id);
    if (x.media) assert.ok(existsSync(new URL(`../media/${x.id}.webp`, import.meta.url)), x.id);
  }
});

test('planos prontos só usam exercícios que existem, sem repetir no mesmo treino', () => {
  assert.ok(PLANS.length >= 6);
  for (const p of PLANS) for (const w of p.workouts) {
    const used = w.items.map((i) => i[0]);
    assert.deepEqual(used.filter((i) => !ids.has(i)), [], `${p.title} / ${w.title}`);
    assert.equal(new Set(used).size, used.length, w.title);
  }
});

test('todo exercício dos planos tem animação', () => {
  const media = new Set(lib.filter((x) => x.media).map((x) => x.id));
  assert.deepEqual(PLANS.flatMap((p) => p.workouts.flatMap((w) => w.items.map((i) => i[0]))).filter((i) => !media.has(i)), []);
});

test('plano sem equipamento não pede equipamento', () => {
  const equip = new Map(lib.map((x) => [x.id, x.equip]));
  const home = PLANS.find((p) => p.id === 'casa');
  for (const w of home.workouts) for (const [ex] of w.items) assert.equal(equip.get(ex), 'corpo', ex);
});

test('usar um plano copia os treinos uma vez só', () => {
  let s = c.addPlan(c.newState(), PLANS[0], HOJE);
  assert.equal(s.workouts.length, PLANS[0].workouts.length);
  assert.equal(c.hasPlan(s, PLANS[0]), true);
  s = c.addPlan(s, PLANS[0], HOJE);
  assert.equal(s.workouts.length, PLANS[0].workouts.length);
  assert.equal(new Set(s.workouts.map((w) => w.id)).size, s.workouts.length);
});

test('exercícios somam 15 XP e o treino completo soma 50 de bônus, sem duplicar', () => {
  let s = c.toggleExercise(start(), 't1', 'Pushups', 'forca', HOJE);
  assert.equal(c.summary(s, HOJE).xp, 15);
  s = c.toggleExercise(s, 't1', 'Rope_Jumping', 'cardio', HOJE);
  assert.equal(c.summary(s, HOJE).xp, 80);
  assert.equal(c.workoutView(s, treino, HOJE).cleared, true);
  s = c.toggleExercise(s, 't1', 'Rope_Jumping', 'cardio', HOJE);
  assert.equal(c.summary(s, HOJE).xp, 15);
  assert.equal(c.summary(s, HOJE).streak, 1);
});

test('treino reinicia no dia seguinte e o XP fica', () => {
  const s = c.toggleExercise(start(), 't1', 'Pushups', 'forca', HOJE);
  assert.equal(c.workoutView(s, treino, '2026-12-24').doneCount, 0);
  assert.equal(c.summary(s, '2026-12-24').xp, 15);
});

test('cardio e alongamento sobem Agilidade; força sobe Força', () => {
  assert.equal(c.attrFor('forca'), 'FOR');
  assert.equal(c.attrFor('olimpico'), 'FOR');
  for (const t of ['cardio', 'alongamento', 'saltos']) assert.equal(c.attrFor(t), 'AGI');
});

test('excluir exercício próprio também o tira dos treinos', () => {
  let s = c.saveCustom(start(), { id: 'meu', name: 'Remada na toalha', equip: 'outros', type: 'forca', muscles: ['Bíceps'], also: [], steps: [], media: false });
  s = c.saveWorkout(s, { ...treino, items: [...treino.items, { ex: 'meu', sets: 3, reps: '8' }] }, HOJE);
  s = c.removeCustom(s, 'meu', HOJE);
  assert.equal(s.customs.length, 0);
  assert.deepEqual(s.workouts[0].items, treino.items);
});

test('backup leva os treinos e recusa treino quebrado', () => {
  assert.deepEqual(parseBackup(exportText(start())), start());
  assert.throws(() => parseBackup(JSON.stringify({ ...start(), workouts: [{ id: 'x' }] })), /backup/);
  assert.throws(() => parseBackup(JSON.stringify({ ...start(), customs: 3 })), /backup/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/core.js';

// 2026-12-23 é uma quarta-feira; a semana dela começa em 2026-12-21.
const HOJE = '2026-12-23';
const base = (...quests) => ({ ...c.newState(), quests, dungeons: [] });
const louca = { id: 'l', title: 'Lavar a louça', attr: 'DIS', diff: 'facil', freq: 'diaria' };
const faxina = { id: 'f', title: 'Faxina', attr: 'VIT', diff: 'dificil', freq: 'semanal' };
const done = (s, ...days) => days.reduce((st, d) => c.toggleQuest(st, 'l', d), s);

test('datas: dia local, virada de mês e semana começando na segunda', () => {
  assert.equal(c.dayKey(new Date(2026, 11, 23, 23, 59)), HOJE);
  assert.equal(c.shiftDay('2026-12-31', 1), '2027-01-01');
  assert.equal(c.weekKey(HOJE), '2026-12-21');
  assert.equal(c.weekKey('2026-12-27'), '2026-12-21');
  assert.equal(c.weekKey('2026-12-28'), '2026-12-28');
});

test('marcar, desmarcar e marcar de novo rende XP uma vez só', () => {
  let s = done(base(louca), HOJE);
  assert.equal(c.summary(s, HOJE).xp, 30);
  s = done(s, HOJE);
  assert.equal(c.summary(s, HOJE).xp, 0);
  s = done(s, HOJE);
  assert.equal(c.summary(s, HOJE).xp, 30);
});

test('mudar o estado não altera o objeto original', () => {
  const s = base(louca);
  done(s, HOJE);
  assert.deepEqual(s.log, {});
});

test('diária reinicia no dia seguinte e mantém o XP ganho', () => {
  const s = done(base(louca), HOJE);
  assert.equal(c.isDone(s, louca, HOJE), true);
  assert.equal(c.isDone(s, louca, '2026-12-24'), false);
  assert.equal(c.summary(s, '2026-12-24').xp, 30);
});

test('semanal vale até domingo e reinicia na segunda', () => {
  const s = c.toggleQuest(base(faxina), 'f', HOJE);
  assert.equal(c.isDone(s, faxina, '2026-12-27'), true);
  assert.equal(c.isDone(s, faxina, '2026-12-28'), false);
});

test('editar ou excluir missão concluída preserva o XP antigo', () => {
  let s = done(base(louca), HOJE);
  s = c.saveQuest(s, { ...louca, diff: 'epica' });
  assert.equal(c.summary(s, HOJE).xp, 30);
  s = c.removeQuest(s, 'l');
  assert.equal(s.quests.length, 0);
  assert.equal(c.summary(s, HOJE).xp, 30);
});

test('nível e rank seguem a curva do plano', () => {
  const at = (xp) => c.levelInfo(xp);
  assert.deepEqual(at(0), { level: 1, into: 0, need: 100, rank: 'E' });
  assert.equal(at(99).level, 1);
  assert.deepEqual(at(100), { level: 2, into: 0, need: 125, rank: 'E' });
  assert.equal(at(1799).rank, 'E');
  assert.deepEqual(at(1800), { level: 10, into: 0, need: 325, rank: 'D' });
  assert.equal(c.rankFor(20), 'C');
  assert.equal(c.rankFor(35), 'B');
  assert.equal(c.rankFor(50), 'A');
  assert.equal(c.rankFor(70), 'S');
});

test('atributos começam em 10 e sobem 1 a cada 100 XP', () => {
  const treino = { id: 't', title: 'Pernas', attr: 'FOR', diff: 'epica', freq: 'diaria' };
  const s = c.toggleQuest(base(treino), 't', HOJE);
  assert.deepEqual(c.summary(s, HOJE).attrs, { FOR: 11, AGI: 10, DIS: 10, VIT: 10 });
});

test('sequência conta dias seguidos e não zera antes de o dia acabar', () => {
  const s = done(base(louca), '2026-12-21', '2026-12-22');
  assert.equal(c.summary(s, HOJE).streak, 2);
  assert.equal(c.summary(done(s, HOJE), HOJE).streak, 3);
});

test('recuperação salva a sequência de um dia perdido', () => {
  let s = done(base(louca), '2026-12-20', '2026-12-21');
  assert.equal(c.summary(s, HOJE).streak, 0);
  assert.deepEqual(c.recovery(s, HOJE), { done: false, saves: 2 });
  s = c.toggleRecovery(s, HOJE);
  assert.deepEqual(c.recovery(s, HOJE), { done: true, saves: 2 });
  assert.equal(c.summary(s, HOJE).streak, 3);
  assert.equal(c.summary(s, HOJE).xp, 90);
  assert.equal(c.summary(c.toggleRecovery(s, HOJE), HOJE).streak, 0);
});

test('com dois dias perdidos a recuperação aparece, mas a sequência recomeça', () => {
  const s = done(base(louca), '2026-12-20');
  assert.deepEqual(c.recovery(s, HOJE), { done: false, saves: 0 });
  assert.equal(c.summary(c.toggleRecovery(s, HOJE), HOJE).streak, 1);
});

test('sem histórico ou sem falha ontem não há recuperação', () => {
  assert.equal(c.recovery(base(louca), HOJE), null);
  assert.equal(c.recovery(done(base(louca), '2026-12-22'), HOJE), null);
  assert.equal(c.recovery(done(base(louca), HOJE), HOJE), null);
});

const covil = { id: 'd', title: 'Faxina geral', run: 1,
  steps: [{ id: 'a', title: 'Cozinha', attr: 'DIS' }, { id: 'b', title: 'Banheiro', attr: 'VIT' }] };

test('masmorra: etapas somam, bônus entra ao concluir e sai ao desmarcar', () => {
  let s = c.saveDungeon(base(), covil);
  s = c.toggleStep(s, 'd', 'a', HOJE);
  assert.equal(c.summary(s, HOJE).xp, 30);
  s = c.toggleStep(s, 'd', 'b', HOJE);
  assert.equal(c.summary(s, HOJE).xp, 160);
  assert.equal(c.dungeonView(s, s.dungeons[0], HOJE).cleared, true);
  s = c.toggleStep(s, 'd', 'b', HOJE);
  assert.equal(c.summary(s, HOJE).xp, 30);
});

test('masmorra só reabre no dia seguinte e guarda o XP anterior', () => {
  let s = c.saveDungeon(base(), covil);
  for (const id of ['a', 'b']) s = c.toggleStep(s, 'd', id, HOJE);
  assert.equal(c.dungeonView(s, s.dungeons[0], HOJE).canReopen, false);
  assert.equal(c.reopenDungeon(s, 'd', HOJE), s);
  s = c.reopenDungeon(s, 'd', '2026-12-24');
  const v = c.dungeonView(s, s.dungeons[0], '2026-12-24');
  assert.equal(v.cleared, false);
  assert.equal(v.doneCount, 0);
  assert.equal(c.summary(s, '2026-12-24').xp, 160);
});

test('editar etapas de masmorra em andamento ajusta o bônus', () => {
  let s = c.saveDungeon(base(), covil);
  s = c.toggleStep(s, 'd', 'a', HOJE);
  s = c.saveDungeon(s, { ...s.dungeons[0], steps: [covil.steps[0]] }, HOJE);
  assert.equal(c.summary(s, HOJE).xp, 130);
  s = c.saveDungeon(s, { ...s.dungeons[0], steps: covil.steps }, HOJE);
  assert.equal(c.summary(s, HOJE).xp, 30);
});

test('estado inicial traz missões de treino e de casa', () => {
  const attrs = new Set(c.newState().quests.map((q) => q.attr));
  assert.deepEqual([...attrs].sort(), ['AGI', 'DIS', 'FOR', 'VIT']);
});

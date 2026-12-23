import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, exportText, parseBackup, KEY } from '../js/store.js';
import { newState, toggleQuest } from '../js/core.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};
const D1 = toggleQuest(newState(), 'q1', '2026-12-22');
const D2 = toggleQuest(D1, 'q1', '2026-12-23');

test('primeira abertura traz o estado inicial, sem aviso', () => {
  const { state, notice } = createStore(memory()).load();
  assert.deepEqual(state, newState());
  assert.equal(notice, null);
});

test('salvar e carregar devolve o mesmo progresso', () => {
  const store = createStore(memory());
  assert.equal(store.save(D2), true);
  assert.deepEqual(store.load().state, D2);
});

test('gravação corrompida recupera a cópia anterior, avisa e guarda o original', () => {
  const m = memory();
  const store = createStore(m);
  store.save(D1);
  store.save(D2);
  m.setItem(KEY, '{"v":1,"que');
  const { state, notice } = store.load();
  assert.deepEqual(state, D1);
  assert.match(notice, /cópia anterior/);
  assert.equal(m.getItem(`${KEY}-danificado`), '{"v":1,"que');
  store.save(state);
  assert.deepEqual(store.load().state, D1);
});

test('armazenamento bloqueado não derruba o app', () => {
  const store = createStore({
    getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } });
  assert.deepEqual(store.load().state, newState());
  assert.equal(store.save(D1), false);
});

test('backup vai e volta', () => assert.deepEqual(parseBackup(exportText(D2)), D2));

test('backup inválido é recusado', () => {
  const bad = (change) => JSON.stringify({ ...D1, ...change });
  for (const text of ['', 'oi', '[]', '{}', 'null', bad({ v: 99 }), bad({ quests: {} }),
    bad({ quests: [{ id: 'x' }] }), bad({ log: { a: { xp: 'muito', attr: 'FOR', on: '2026-12-22' } } }),
    bad({ log: { a: { xp: 10, attr: 'FOR', on: 'ontem' } } }),
    bad({ dungeons: [{ id: 'd', title: 'x', run: 1, steps: null }] })]) {
    assert.throws(() => parseBackup(text), /backup/i, text.slice(0, 40));
  }
});

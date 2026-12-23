// Gravação no aparelho, com cópia anterior de segurança e backup em arquivo.
import { ATTRS, DIFFS, EQUIPS, TYPES, newState } from './core.js';

export const KEY = 'sistema-cacador';
const PREV = `${KEY}-anterior`;
const DAMAGED = `${KEY}-danificado`;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isText = (x) => typeof x === 'string' && x.length > 0;
const isDay = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x);
const isAttr = (x) => Object.hasOwn(ATTRS, x);

function isValid(s) {
  return isObj(s) && s.v === 1 && isText(s.name)
    && Array.isArray(s.quests) && s.quests.every((q) => isObj(q) && isText(q.id) && isText(q.title)
      && isAttr(q.attr) && Object.hasOwn(DIFFS, q.diff) && ['diaria', 'semanal'].includes(q.freq))
    && Array.isArray(s.dungeons) && s.dungeons.every((d) => isObj(d) && isText(d.id) && isText(d.title)
      && Number.isInteger(d.run) && Array.isArray(d.steps)
      && d.steps.every((e) => isObj(e) && isText(e.id) && isText(e.title) && isAttr(e.attr)))
    && Array.isArray(s.workouts) && s.workouts.every((w) => isObj(w) && isText(w.id) && isText(w.title)
      && Array.isArray(w.items) && w.items.every((i) => isObj(i) && isText(i.ex)
        && Number.isInteger(i.sets) && i.sets > 0 && isText(i.reps)))
    && Array.isArray(s.customs) && s.customs.every((x) => isObj(x) && isText(x.id) && isText(x.name)
      && Object.hasOwn(EQUIPS, x.equip) && Object.hasOwn(TYPES, x.type)
      && [x.muscles, x.also, x.steps].every((l) => Array.isArray(l) && l.every(isText)))
    && isObj(s.log) && Object.values(s.log).every((e) => isObj(e)
      && Number.isFinite(e.xp) && e.xp >= 0 && isAttr(e.attr) && isDay(e.on));
}

function read(text) {
  try {
    const s = JSON.parse(text);
    return isValid(s) ? s : null;
  } catch {
    return null;
  }
}

export const exportText = (state) => JSON.stringify(state, null, 1);

export function parseBackup(text) {
  const s = read(text);
  if (!s) throw new Error('Este arquivo não é um backup válido. Nada foi alterado.');
  return s;
}

export function createStore(storage) {
  return {
    load() {
      try {
        const main = storage.getItem(KEY);
        if (main === null) return { state: newState(), notice: null };
        const state = read(main);
        if (state) return { state, notice: null };
        storage.setItem(DAMAGED, main);
        const prev = read(storage.getItem(PREV));
        return prev
          ? { state: prev, notice: 'A última gravação estava danificada. Recuperei a cópia anterior.' }
          : { state: newState(), notice: 'Não consegui ler o progresso salvo. Se tiver um backup, importe-o em Status.' };
      } catch {
        return { state: newState(), notice: 'Este navegador bloqueou a gravação. O progresso será perdido ao fechar.' };
      }
    },
    save(state) {
      try {
        const current = storage.getItem(KEY);
        if (current !== null && read(current)) storage.setItem(PREV, current);
        storage.setItem(KEY, JSON.stringify(state));
        return true;
      } catch {
        return false;
      }
    },
  };
}

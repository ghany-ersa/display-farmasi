import assert from 'node:assert/strict';
import test from 'node:test';
import { createCallQueue } from '../public/call-queue.js';
import { createLastCalled } from '../public/last-called.js';
import { step } from '../public/scroll.js';
import { callSentence, spokenName, tidyName } from '../public/text.js';

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

test('call sentence and name titles', () => {
  assert.equal(
    callSentence({ nomor: 'R-012', nama: 'SITI AMINAH, NY', tipe: 'racikan' }),
    'Panggilan antrian obat racikan, nomor 12, atas nama Nyonya Siti Aminah, mohon ke depan farmasi.',
  );
  assert.match(callSentence({ nomor: 'N-100', nama: 'Budi', tipe: 'non_racikan' }), /obat non racikan, nomor 100,/);
  for (const [name, expected] of [
    ['An. KEISHA PUTRI', 'Anak Keisha Putri'], ['Hj.NUR HALIMAH', 'Hajah Nur Halimah'],
    ['AN NISA', 'An Nisa'], ['By. NY SITI ROHMAH', 'Bayi Nyonya Siti Rohmah'], ['By. Ny. SITI', 'Bayi Nyonya Siti'],
  ]) assert.equal(spokenName(name), expected);
  assert.equal(tidyName("  NUR'AINI  AZ-ZAHRA "), "Nur'aini Az-Zahra");
});

test('scroll: still when it fits, goes down, rests at the bottom, returns to the top', () => {
  assert.equal(step({ position: 0, pause: 0 }, 1, 0, 30).position, 0);
  assert.deepEqual(step({ position: 0, pause: 5 }, 1, 100, 30), { position: 0, pause: 4 });
  assert.deepEqual(step({ position: 10, pause: 0 }, 1, 100, 30), { position: 40, pause: 0 });
  assert.deepEqual(step({ position: 90, pause: 0 }, 1, 100, 30), { position: 100, pause: 5 });
  assert.deepEqual(step({ position: 100, pause: 0.5 }, 1, 100, 30), { position: 100, pause: 0, rising: true });
  assert.deepEqual(step({ position: 100, pause: 0, rising: true }, 0.1, 100, 30), { position: 70, pause: 0, rising: true });
  assert.deepEqual(step({ position: 5, pause: 0, rising: true }, 0.1, 100, 30), { position: 0, pause: 5 });
  assert.deepEqual(step({ position: 300, pause: 0 }, 1, 100, 30), { position: 100, pause: 5 });
});

test('back-to-back calls do not cut each other off, failed ones are skipped', async () => {
  const log = [];
  const finished = Promise.withResolvers();
  const originalError = console.error;
  console.error = () => {};
  const queue = createCallQueue({
    showMs: 20, retryMs: 1,
    fetchCall: async (id) => { if (id === 2) { log.push('fail 2'); throw new Error('down'); } return { id }; },
    show: ({ id }) => log.push(`show ${id}`),
    announce: async ({ id }) => { await wait(id === 1 ? 50 : 1); log.push(`sound ${id}`); if (id === 3) throw new Error('mute'); },
    done: () => { log.push('list'); finished.resolve(); },
  });
  for (const id of [1, 2, 3, 1]) queue.add(id);
  await finished.promise;
  console.error = originalError;
  assert.deepEqual(log, [
    'show 1', 'sound 1', 'fail 2', 'fail 2', 'fail 2', 'show 3', 'sound 3', 'show 1', 'sound 1', 'list',
  ]);
});

test('last called: kept per type after a refresh, forgotten the next day', (t) => {
  t.mock.method(console, 'error', () => {});
  const saved = new Map();
  const storage = { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  let now = new Date(2026, 11, 26, 9);
  const create = () => createLastCalled(storage, () => now);
  assert.equal(create().get('racikan'), null);
  create().set('racikan', 'R-001');
  create().set('non_racikan', 'N-001');
  create().set('racikan', 'R-002');
  assert.deepEqual([create().get('racikan'), create().get('non_racikan')], ['R-002', 'N-001']);
  now = new Date(2026, 11, 27, 0, 1);
  assert.equal(create().get('racikan'), null);
  saved.set('last-called', 'rusak');
  assert.equal(create().get('racikan'), null);
});

// Renders one queue column and its animations.
import { EASE_OUT, shrinkToFit } from './dom.js';
import { tidyName } from './text.js';

/** A name that still doesn't fit after shrinking slides back and forth so it can be read in full. */
function fitName(box) {
  const name = box.firstChild;
  for (const animation of name.getAnimations()) animation.cancel();
  const overflow = () => name.offsetWidth - box.clientWidth;
  shrinkToFit(box, () => overflow() > 0, 0.85);
  if (overflow() <= 0) return;
  const end = `translateX(${-overflow()}px)`;
  name.animate([
    { transform: 'none' }, { transform: 'none', offset: 0.35 }, { transform: end, offset: 0.65 }, { transform: end },
  ], { duration: 6000, iterations: Infinity, direction: 'alternate', easing: 'linear' });
}

const EMPTY_KEY = 'empty';

function createEmptyRow() {
  const li = document.createElement('li');
  li.className = 'kosong';
  li.textContent = 'Tidak ada antrian';
  li.dataset.id = EMPTY_KEY;
  return li;
}

function createRow({ nomor, nama }) {
  const li = document.createElement('li');
  const number = document.createElement('b');
  const box = document.createElement('span');
  const label = document.createElement('small');
  number.textContent = nomor;
  box.append(document.createElement('em'));
  box.firstChild.textContent = tidyName(nama);
  label.textContent = 'Sudah dipanggil';
  label.hidden = true;
  li.append(number, box, label);
  return li;
}

/** Marks a row as called or waiting. Returns whether that changed. */
function setCalled(li, called) {
  if (li.classList.contains('dipanggil') === called) return false;
  li.classList.toggle('dipanggil', called);
  li.querySelector('small').hidden = !called;
  return true;
}

function updateLastCalled(element, number) {
  if (element.textContent === number) return;
  element.textContent = number;
  element.animate([
    { transform: 'rotateX(-90deg) scale(1.3)', opacity: 0 },
    { transform: 'rotateX(20deg) scale(1.3)', opacity: 1, offset: 0.5 },
    { transform: 'none' },
  ], { duration: 900, easing: EASE_OUT });
}

/**
 * Finished patients slide out sideways, called ones move below those still waiting,
 * the rest move up to fill the gap, new patients enter from the right.
 */
async function renderColumn(column, { lastCalled, entries }) {
  updateLastCalled(column.lastCalled, lastCalled ?? '-');
  const previous = new Map([...column.list.children].map((li, i) => [li.dataset.id, { li, i }]));
  // Changed data under the same id counts as a new row.
  const rowKey = (entry) => `${entry.id}|${entry.nomor}|${entry.nama}`;
  const nextKeys = new Set(entries.length ? entries.map(rowKey) : [EMPTY_KEY]);
  const rowHeight = column.frame.clientHeight / 7;
  // Off-screen rows don't need animating.
  const isVisible = (i) => i * rowHeight > column.position() - rowHeight
    && i * rowHeight < column.position() + column.frame.clientHeight;

  const leaving = [...previous].filter(([key, { i }]) => !nextKeys.has(key) && isVisible(i));
  await Promise.all(leaving.map(([, { li }], order) => li.animate([
    { transform: 'none', background: '#fff' },
    { transform: 'scale(1.03)', background: '#ffe08a', offset: 0.45 },
    { transform: 'translateX(-105%)', background: '#ffe08a' },
  ], { duration: 900, delay: order * 50, easing: 'ease-in-out', fill: 'forwards' }).finished));

  const changed = new Set();
  const rows = entries.map((entry) => {
    const key = rowKey(entry);
    const li = previous.get(key)?.li ?? createRow(entry);
    li.dataset.id = key;
    if (setCalled(li, entry.status === 'dipanggil')) changed.add(li);
    return li;
  });
  // Reused while the column stays empty, so it doesn't animate on every reload.
  if (!rows.length) rows.push(previous.get(EMPTY_KEY)?.li ?? createEmptyRow());
  column.list.replaceChildren(...rows);

  let entered = 0;
  rows.forEach((li, i) => {
    const old = previous.get(li.dataset.id);
    const box = li.querySelector('span');
    // The label leaves less room for the name.
    if (box && (!old || changed.has(li))) fitName(box);
    if (!isVisible(i) && !(old && isVisible(old.i))) return;
    if (!old) {
      li.animate([{ transform: 'translateX(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 800, delay: entered++ * 90, easing: EASE_OUT, fill: 'backwards' });
    } else if (old.i !== i) {
      // A row that was just called lights up and passes over the others.
      const lit = changed.has(li) ? { background: '#ffe08a', zIndex: 1 } : {};
      li.animate([{ transform: `translateY(${(old.i - i) * rowHeight}px)`, ...lit }, { transform: 'none', ...lit }],
        { duration: changed.has(li) ? 1400 : 700, delay: Math.min(i, 7) * 30, easing: EASE_OUT, fill: 'backwards' });
    }
  });
}

/** Changes arriving during an animation are rendered afterwards; only the latest data matters. */
export async function updateColumn(column, data) {
  column.pending = data;
  if (column.busy) return;
  column.busy = true;
  while (column.pending) {
    const current = column.pending;
    column.pending = null;
    try {
      await renderColumn(column, current);
    } catch (error) {
      console.error(error);
    }
  }
  column.busy = false;
}

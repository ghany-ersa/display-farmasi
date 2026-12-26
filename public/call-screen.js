// Call mode: the full-screen announcement, its animations and sound.
import { fetchJson } from './api.js';
import { createCallQueue } from './call-queue.js';
import { el, shrinkToFit } from './dom.js';
import { lastCalled, renderDeferred } from './queue-list.js';
import { chime, speak } from './sound.js';
import { callSentence, tidyName, TYPE_LABELS } from './text.js';

/** Splits text into pieces that appear one after another. */
const stagger = (parts, start, step) => parts.map((part, i) => {
  const span = document.createElement('span');
  span.textContent = part;
  span.style.animationDelay = `${start + i * step}s`;
  return span;
});

export const callQueue = createCallQueue({
  fetchCall: (id) => fetchJson(`/api/antrian/${encodeURIComponent(id)}`),
  async show(entry) {
    lastCalled.set(entry.tipe, entry.nomor);
    const screen = el('panggilan');
    if (!screen.hidden) {
      await el('p-isi').animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-30%)', opacity: 0 }],
        { duration: 350, easing: 'ease-in', fill: 'forwards' }).finished;
    }
    // The content is rebuilt for every call, so all CSS animations restart.
    const content = el('p-isi').cloneNode();
    content.append(el('t-panggilan').content.cloneNode(true));
    content.querySelector('.p-tipe').textContent = TYPE_LABELS[entry.tipe] ?? 'Farmasi';
    content.querySelector('.p-nomor p').append(...stagger([...entry.nomor], 0.5, 0.12));
    const name = content.querySelector('.p-nama');
    name.append(...stagger(tidyName(entry.nama).split(/(?<= )/), 1.2, 0.18));
    el('p-isi').replaceWith(content);

    if (screen.hidden) {
      screen.hidden = false;
      // The screen opens from the column the patient was waiting in.
      screen.style.setProperty('--x', entry.tipe === 'racikan' ? '25%' : '75%');
      screen.animate([{ clipPath: 'circle(0 at var(--x) 40%)' }, { clipPath: 'circle(125vw at var(--x) 40%)' }],
        { duration: 900, easing: 'cubic-bezier(.6, 0, .3, 1)' });
    }
    shrinkToFit(name, () => name.offsetHeight > parseFloat(getComputedStyle(name).fontSize) * 1.5, 0.6);
  },
  async announce(entry) {
    await chime();
    el('p-isi').classList.add('bicara');
    const heard = await speak(callSentence(entry)).finally(() => el('p-isi').classList.remove('bicara'));
    if (!heard) console.error('No Indonesian voice found on this device.');
  },
  async done() {
    const screen = el('panggilan');
    if (!screen.hidden) {
      await screen.animate([{ clipPath: 'circle(125vw at var(--x) 40%)' }, { clipPath: 'circle(0 at var(--x) 40%)' }],
        { duration: 800, easing: 'cubic-bezier(.6, 0, .3, 1)' }).finished;
      screen.hidden = true;
    }
    // Runs after the call queue is really empty.
    setTimeout(renderDeferred);
  },
});

// List mode: loads the queue data and hands it to both columns.
import { fetchJson } from './api.js';
import { updateColumn } from './column.js';
import { el } from './dom.js';
import { createLastCalled } from './last-called.js';
import { autoScroll } from './scroll.js';
import { hasProblem, setStatus } from './status.js';

const RELOAD_MS = 30_000;
const columns = [...document.querySelectorAll('section')].map((section) => ({
  type: section.dataset.tipe,
  lastCalled: section.querySelector('b'),
  frame: section.querySelector('.bingkai'),
  list: section.querySelector('ol'),
}));

export const lastCalled = createLastCalled(localStorage);

let deferredData;
let isHeld = () => false;

/** The list is not redrawn while `check()` is true. */
export const holdWhile = (check) => { isHeld = check; };

function renderList(data) {
  // The list is covered during a call. Changes are held so their animation is seen when it returns.
  if (isHeld()) { deferredData = data; return; }
  deferredData = null;
  for (const column of columns) {
    updateColumn(column, { lastCalled: lastCalled.get(column.type), entries: data[column.type] });
  }
}

export const renderDeferred = () => { if (deferredData) renderList(deferredData); };

let latestRequest = 0;
let loadTimer;

export async function loadList() {
  const request = ++latestRequest;
  try {
    const data = await fetchJson('/api/antrian');
    if (request !== latestRequest) return; // a newer request exists
    renderList(data);
    setStatus('data', false);
  } catch (error) {
    if (request !== latestRequest) return;
    console.error(error); // the last list stays on screen
    setStatus('data', true);
  }
}

export const scheduleLoad = () => { clearTimeout(loadTimer); loadTimer = setTimeout(loadList, 200); };
setInterval(() => { if (hasProblem()) loadList(); }, RELOAD_MS);

for (const column of columns) {
  column.position = autoScroll(column.frame, column.list, () => column.busy || !el('panggilan').hidden);
}

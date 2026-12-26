// The "Menyambung ulang…" (reconnecting) notice shows while the socket is down or data failed to load.
import { el } from './dom.js';

const problems = { socket: false, data: false };

export function setStatus(source, failing) {
  problems[source] = failing;
  el('status').hidden = !hasProblem();
}

export const hasProblem = () => problems.socket || problems.data;

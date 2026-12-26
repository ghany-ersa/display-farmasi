// Entry point of the display page: wires up the list mode, the call mode and the socket.
import { callQueue } from './call-screen.js';
import { el } from './dom.js';
import config from './config.js';
import { holdWhile, loadList, scheduleLoad } from './queue-list.js';
import { connect } from './socket.js';
import { soundAllowed } from './sound.js';
import { setStatus } from './status.js';

holdWhile(callQueue.busy);

function handleEvent(event, data) {
  console.log('Socket event:', event, data);
  if (event === 'antrean.dipanggil') callQueue.add(data.antrean_id);
  else if (event !== 'antrean.diperbarui') return;
  scheduleLoad();
}

// ---------- Start ----------
const updateClock = () => {
  el('jam').textContent = new Date().toLocaleString('id-ID', { weekday: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit' });
};
updateClock();
setInterval(updateClock, 1000);

const checkSound = async () => { el('izin').hidden = await soundAllowed(); };
document.addEventListener('click', checkSound);
checkSound();

document.fonts.load('68px "Atkinson Next"').finally(loadList);

if (config.key) connect(config, { onReady: scheduleLoad, onEvent: handleEvent });
else { setStatus('socket', true); console.error('The browser key is not set in config.js.'); }

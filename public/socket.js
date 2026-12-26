// Connection to Socket Management.
import { setStatus } from './status.js';

export async function connect({ socketUrl, channel, key }, { onReady, onEvent }) {
  let modules;
  for (let attempt = 0; !modules; attempt++) {
    try {
      // The URL differs per attempt, because the browser can remember a module that failed to load.
      const [{ io }, { connectSocket }] = await Promise.all([
        import(`${socketUrl}/socket.io/socket.io.esm.min.js?${attempt}`),
        import(`${socketUrl}/rsu-socket.js?${attempt}`),
      ]);
      modules = { io, connectSocket };
    } catch (error) {
      console.error('Socket Management is not reachable yet:', error);
      setStatus('socket', true);
      await new Promise((resolve) => { setTimeout(resolve, 5000); });
    }
  }
  const setDown = (down) => setStatus('socket', down);
  modules.connectSocket({
    url: socketUrl, io: modules.io, key,
    onStatus: (state, code) => {
      if (state !== 'connected') {
        setDown(true)
        console.error('Socket:', state);
      };
      if (code) console.error('Socket:', code);
    },
  }).subscribe(channel, {
    // Events missed while disconnected are not resent, so the list is reloaded on every connect.
    onReady: () => {
      setDown(false);
      console.log(`Connected to channel ${channel} at ${socketUrl}`);
      onReady();
    },
    onEvent,
    onError: (code) => { console.error(`Channel ${channel}:`, code); setDown(true); },
  });
}

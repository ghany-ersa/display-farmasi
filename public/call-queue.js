const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Calls are processed one at a time. Each stays on screen for at least `showMs`, or until the sound ends.
 * `done` is only called once no call is waiting.
 */
export function createCallQueue({ fetchCall, show, announce, done, showMs = 10_000, retryMs = 1000 }) {
  const waiting = [];
  let running = false;

  async function fetchWithRetry(id) {
    for (let left = 2; ; left--) {
      try {
        return await fetchCall(id);
      } catch (error) {
        if (!left) throw error;
        await wait(retryMs);
      }
    }
  }

  async function run() {
    running = true;
    while (waiting.length) {
      const id = waiting.shift();
      try {
        const entry = await fetchWithRetry(id);
        await show(entry);
        const sound = Promise.resolve().then(() => announce(entry))
          .catch((error) => console.error('Sound failed:', error));
        await Promise.all([sound, wait(showMs)]);
      } catch (error) {
        console.error(`Call ${id} skipped:`, error);
      }
      // A new call can arrive during the closing animation.
      if (!waiting.length) await done();
    }
    running = false;
  }

  return {
    busy: () => running,
    add(id) { waiting.push(id); if (!running) run(); },
  };
}

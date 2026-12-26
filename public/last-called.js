// Remembers the last called number per type, because SIMRS only stores a flag, not when a patient was called.
const KEY = 'last-called';

/** Survives a page refresh, but only for today. */
export function createLastCalled(storage, now = () => new Date()) {
  const today = () => now().toLocaleDateString('en-CA');

  function read() {
    try {
      const saved = JSON.parse(storage.getItem(KEY));
      return saved?.date === today() ? saved.numbers : {};
    } catch (error) {
      console.error(error);
      return {};
    }
  }

  return {
    get: (type) => read()[type] ?? null,
    set(type, number) {
      storage.setItem(KEY, JSON.stringify({ date: today(), numbers: { ...read(), [type]: number } }));
    },
  };
}

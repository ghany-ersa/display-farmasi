export async function fetchJson(path) {
  const res = await fetch(path, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

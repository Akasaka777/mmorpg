// Tiny pub/sub bus used to decouple gameplay from UI/audio.
const map = new Map();
export const bus = {
  on(ev, fn) { if (!map.has(ev)) map.set(ev, new Set()); map.get(ev).add(fn); return () => map.get(ev).delete(fn); },
  emit(ev, ...a) { const s = map.get(ev); if (s) for (const fn of [...s]) fn(...a); },
};

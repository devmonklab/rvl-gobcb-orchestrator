// GOBCB sandbox — small pure helpers for reading form values.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.

export const toStr = (value: unknown): string => (value === null || value === undefined ? '' : String(value).trim());

/** Number from a form string; 0/"0" stay 0, anything unparsable becomes the fallback. */
export const toNum = (value: unknown, fallback = 0): number => {
  if (value === null || value === undefined || value === '') return fallback;
  const number = typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isFinite(number) ? number : fallback;
};

export const toBool = (value: unknown, fallback = false): boolean => {
  if (value === true || value === 'true' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  return fallback;
};

/** Form fields that carry JSON arrive as strings; pass anything else through. */
export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return (value as T) ?? fallback;
  const text = value.trim();
  if (!text.startsWith('{') && !text.startsWith('[')) return value as unknown as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/** "A1, a2 ,B3" → ["A1","A2","B3"]; seats are stored uppercase to match /^[A-Z]+[0-9]+$/. */
export function seatsList(seats: unknown): string[] {
  if (Array.isArray(seats)) return seats.map(s => toStr(s).toUpperCase()).filter(Boolean);
  return toStr(seats)
    .split(',')
    .map(seat => seat.trim().toUpperCase())
    .filter(Boolean);
}

export const seatsToString = (seats: unknown): string => seatsList(seats).join(',');

/** Deterministic pseudo-random numbers, so seed data is the same on every reset. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(random: () => number, list: T[]): T => list[Math.floor(random() * list.length)];

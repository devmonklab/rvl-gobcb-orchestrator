// GOBCB sandbox — seat counts and capacity roll-up.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.

export interface SeatHolder {
  hasSeats?: boolean;
  seats?: string | null;
  seatingCapacity?: number;
}

/** A level with seat numbers is sized by its seat list; otherwise by the typed capacity. */
export function seatCount(level: SeatHolder): number {
  if (level.hasSeats) {
    const seats = (level.seats ?? '').split(',').map(s => s.trim()).filter(Boolean);
    if (seats.length) return seats.length;
  }
  return Number(level.seatingCapacity) || 0;
}

/** Total capacity of a set of levels; a venue's total is the sum of its levels. */
export function rollUpCapacity(levels: SeatHolder[]): number {
  return levels.reduce((total, level) => total + seatCount(level), 0);
}

/** Seat numbers for `rows` rows of `perRow` seats: A1…A120, B1…B120 … */
export function generateSeats(rows: string[], perRow: number): string[] {
  return rows.flatMap(row => Array.from({ length: perRow }, (_, i) => `${row}${i + 1}`));
}

/** Row letters A, B, … Z, AA, AB … */
export function rowLetters(count: number): string[] {
  const letters: string[] = [];
  for (let i = 0; i < count; i++) {
    let n = i;
    let label = '';
    do {
      label = String.fromCharCode(65 + (n % 26)) + label;
      n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    letters.push(label);
  }
  return letters;
}

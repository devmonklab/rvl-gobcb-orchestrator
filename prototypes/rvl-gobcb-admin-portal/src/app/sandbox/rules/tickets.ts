// GOBCB sandbox — ticket numbering and promo/discount status.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.

export function pad(sequence: number, width: number): string {
  return String(sequence).padStart(width, '0');
}

/** "<prefix><event suffix><sequence>" — e.g. prefix BDSL, event 3, seat 12 → BDSL03-000012. */
export function ticketNumber(prefix: string, eventSequence: number, ticketSequence: number): string {
  return `${prefix || 'TCK'}${pad(eventSequence, 2)}-${pad(ticketSequence, 6)}`;
}

/** Order numbers count up per program: <shortName>-<year>-<sequence>. */
export function orderNumber(programShortName: string, year: number, sequence: number): string {
  return `${programShortName || 'ORD'}-${year}-${pad(sequence, 5)}`;
}

export type PromoStatus = 'Active' | 'Expired' | 'Upcoming' | 'LimitReached';

export interface PromoWindow {
  startDate?: string;
  endDate?: string;
  usageLimit?: number | null;
  usedCount?: number;
  isActive?: boolean;
}

/** The status badge the promo and discount lists show. */
export function promoStatus(promo: PromoWindow, now: Date = new Date()): PromoStatus {
  if (promo.isActive === false) return 'Expired';
  if (promo.usageLimit !== null && promo.usageLimit !== undefined && Number(promo.usedCount ?? 0) >= Number(promo.usageLimit)) return 'LimitReached';
  if (promo.endDate && new Date(promo.endDate) < now) return 'Expired';
  if (promo.startDate && new Date(promo.startDate) > now) return 'Upcoming';
  return 'Active';
}

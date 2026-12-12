// GOBCB sandbox — event timing rules.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.

export type EventStatus = 'Upcoming' | 'Running' | 'Past';

export interface TimedEvent {
  startDateTime: string;
  endDateTime: string;
  isPublished?: boolean;
  /** Hours before the start when tickets go on sale (EventSettings.TicketSellingStartFromHour). */
  ticketSellingStartFromHour?: number;
}

const asDate = (value: string | Date): Date => (value instanceof Date ? value : new Date(value));

export function eventStatus(event: TimedEvent, now: Date = new Date()): EventStatus {
  if (asDate(event.endDateTime) < now) return 'Past';
  if (asDate(event.startDateTime) > now) return 'Upcoming';
  return 'Running';
}

/** Ticket sales are open once the selling window has opened and the event has not ended. */
export function sellingIsOpen(event: TimedEvent, now: Date = new Date()): boolean {
  const opensAt = new Date(asDate(event.startDateTime).getTime() - (Number(event.ticketSellingStartFromHour) || 0) * 3600_000);
  return opensAt <= now && asDate(event.endDateTime) >= now;
}

/** Backend CheckVenueHasRunningEventsAsync: a published event whose selling window is open and that has not ended. */
export function hasRunningEvents(events: TimedEvent[], now: Date = new Date()): boolean {
  return events.some(event => event.isPublished && sellingIsOpen(event, now));
}

/** Backend HasActivePublishedEventsAsync: a published event that has not ended yet — this locks the venue. */
export function hasActivePublishedEvents(events: TimedEvent[], now: Date = new Date()): boolean {
  return events.some(event => event.isPublished && asDate(event.endDateTime) >= now);
}

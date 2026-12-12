// GOBCB sandbox — paged results and text search, as the p-table lists expect them.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.

export interface Paged<T> {
  items: T[];
  totalCount: number;
}

export function paginate<T>(rows: T[], pageOffset: number, pageSize: number): Paged<T> {
  const size = pageSize > 0 ? pageSize : 100;
  const offset = Math.max(0, pageOffset) * size;
  return { items: rows.slice(offset, offset + size), totalCount: rows.length };
}

/** Case-insensitive "contains" over the given fields (nested with dots: "venue.name"). */
export function searchRows<T>(rows: T[], text: string, fields: string[]): T[] {
  const needle = String(text ?? '').trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter(row =>
    fields.some(field =>
      field
        .split('.')
        .reduce<any>((value, key) => (value === null || value === undefined ? value : value[key]), row)
        ?.toString()
        .toLowerCase()
        .includes(needle),
    ),
  );
}

export const sortBy = <T>(rows: T[], field: (row: T) => any, descending = false): T[] =>
  [...rows].sort((a, b) => {
    const left = field(a);
    const right = field(b);
    const order = left < right ? -1 : left > right ? 1 : 0;
    return descending ? -order : order;
  });

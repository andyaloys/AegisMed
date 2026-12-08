/**
 * Neutralizes potential spreadsheet formula injection on string cells
 * starting with '=', '+', '-', '@', tab, or carriage return.
 */
export function sanitizeExcelCell(val: unknown): unknown {
  if (typeof val !== 'string') return val;
  if (/^[=+\-@\t\r]/.test(val)) {
    return `'${val}`;
  }
  return val;
}

export function sanitizeExcelRows<T extends Record<string, any>>(rows: T[]): T[] {
  return rows.map(row => {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(row)) {
      clean[k] = sanitizeExcelCell(v);
    }
    return clean as T;
  });
}

export function escapeCsvCell(val: unknown): string {
  const safe = sanitizeExcelCell(val ?? '');
  return `"${String(safe).replace(/"/g, '""')}"`;
}

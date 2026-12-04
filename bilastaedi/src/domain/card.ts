/** Gildistími korts á forminu MM/ÁÁ. Skilar null ef ógilt eða útrunnið. */
export function parseExpiry(value: string, now = new Date()): { month: number; year: number } | null {
  const m = value.replace(/\s/g, '').match(/^(\d{1,2})\/?(\d{2})$/);
  if (!m) return null;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return null;
  const endOfMonth = Date.UTC(year, month, 1);
  return endOfMonth > now.getTime() ? { month, year } : null;
}

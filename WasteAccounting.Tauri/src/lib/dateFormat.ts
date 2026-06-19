/** ISO-дата (YYYY-MM-DD) → ДД.ММ.ГГГГ */
export function formatBatchDate(iso?: string | null): string {
  if (!iso) return "—";
  const datePart = iso.slice(0, 10);
  const [year, month, day] = datePart.split("-");
  if (!year || !month || !day) return datePart;
  return `${day}.${month}.${year}`;
}

export function batchDateIso(iso?: string | null): string {
  return iso?.slice(0, 10) ?? "";
}

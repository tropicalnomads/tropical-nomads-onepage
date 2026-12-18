const colors = [
  '#ffca28', '#7fe0bf', '#ff6577', '#ffad55', '#a885ff', '#51c7ee',
  '#f483ce', '#a3cf5c', '#769eff', '#ffde8a', '#b9c3d5',
] as const;

export function costDonut<T extends { cents: number }>(rows: readonly T[], total: number) {
  if (total <= 0 || !Number.isSafeInteger(total) || rows.some(({ cents }) => cents < 0 || !Number.isSafeInteger(cents)) ||
    rows.reduce((sum, { cents }) => sum + cents, 0) !== total) return [];

  let running = 0;
  return rows.filter(({ cents }) => cents > 0).sort((a, b) => b.cents - a.cents).map((row, index) => {
    const start = running / total;
    running += row.cents;
    return {
      ...row,
      color: colors[index % colors.length],
      share: row.cents / total,
      start,
      end: running / total,
    };
  });
}

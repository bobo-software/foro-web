/** Parse a comma/space separated reminder-days input into sorted unique positive integers. */
export function parseScheduleDaysInput(raw: string): number[] {
  const days = new Set<number>();
  for (const part of raw.split(/[\s,;]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const value = Number(trimmed);
    if (Number.isInteger(value) && value >= 1 && value <= 365) days.add(value);
  }
  return [...days].sort((a, b) => a - b);
}

export function formatScheduleDaysInput(days: readonly number[]): string {
  return days.join(', ');
}

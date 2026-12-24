// India has no daylight saving, so a fixed offset is safe.
const HOUR_MS = 3_600_000;

export function istTime(date: string, hour: number) {
  const midnight = new Date(`${date}T00:00:00+05:30`);
  return new Date(midnight.getTime() + hour * HOUR_MS);
}

export const istDayRange = (date: string) => ({ gte: istTime(date, 0), lt: istTime(date, 24) });

export const istDate = (at: Date) => at.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

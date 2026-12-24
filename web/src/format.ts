const zone = "Asia/Kolkata";

export const rupees = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);

export const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { timeZone: zone, hour: "numeric", minute: "2-digit" });

export const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: zone, weekday: "short", day: "numeric", month: "short" });

export const timeRange = (slot: { startAt: string; endAt: string }) => `${time(slot.startAt)} to ${time(slot.endAt)}`;

/** YYYY-MM-DD in India, a number of days from today. */
export const istDate = (daysFromNow = 0) =>
  new Date(Date.now() + daysFromNow * 86_400_000).toLocaleDateString("en-CA", { timeZone: zone });

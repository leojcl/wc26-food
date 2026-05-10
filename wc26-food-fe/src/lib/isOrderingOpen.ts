/**
 * Returns true if the current Vietnam time (UTC+7) is within the allowed
 * ordering window: 22:00 (10 PM) — 12:00 (noon) the following day.
 */
export function isOrderingOpen(): boolean {
  const now = new Date();
  const vtHour = (now.getUTCHours() + 7) % 24;
  return vtHour >= 22 || vtHour < 12;
}

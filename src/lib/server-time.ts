/**
 * Epoch milliseconds from the backend's times: epoch seconds, epoch milliseconds,
 * or ISO with up to nanoseconds. A time without a time zone is UTC. Null when missing.
 */
export function toEpochMs(time: string | number | null | undefined): number | null {
  if (typeof time === "number" && time > 0) return time > 1e12 ? time : time * 1000;
  if (typeof time !== "string") return null;
  const iso = time.replace(/(\.\d{3})\d+/, "$1");
  const parsed = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(parsed) ? null : parsed;
}

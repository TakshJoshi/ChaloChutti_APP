/** The latest try at reserving. Kept in memory, and dropped at sign-out with the guest details. */
export type ReserveAttempt = {
  /** Everything that was asked for, to notice a changed booking. */
  request: string;
  /** Sent again when a try got no answer, so the server never reserves twice. */
  idempotencyKey: string;
  reservation: { id: string; expiresAt: number | null } | null;
};

let attempt: ReserveAttempt | null = null;

export const getReserveAttempt = () => attempt;
export const setReserveAttempt = (next: ReserveAttempt | null) => {
  attempt = next;
};

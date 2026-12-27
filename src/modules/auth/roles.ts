export const TRAVEL_AGENT_ADMIN = "TRAVEL_AGENT_ADMIN";
export const TRAVEL_AGENT_USER = "TRAVEL_AGENT_USER";

export function hasPartnerAccess(roles: string[] | undefined): boolean {
  return !!roles?.some((role) => role === TRAVEL_AGENT_ADMIN || role === TRAVEL_AGENT_USER);
}

export function isPartnerAdmin(roles: string[] | undefined): boolean {
  return !!roles?.includes(TRAVEL_AGENT_ADMIN);
}

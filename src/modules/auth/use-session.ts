import { useSyncExternalStore } from "react";

import { hasPartnerAccess, isPartnerAdmin } from "./roles";
import { getSession, subscribe } from "./session";

export function useSession() {
  const session = useSyncExternalStore(subscribe, getSession);
  return {
    isSignedIn: !!session,
    isPartner: hasPartnerAccess(session?.roles),
    isPartnerAdmin: isPartnerAdmin(session?.roles),
  };
}

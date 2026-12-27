import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";

import { useSession } from "@/modules/auth/use-session";

import { getPackageQuote, packageChoiceParams, readPackageChoice, type PackageChoiceParams, type PackageQuote } from "./package-quote";
import { bookingParams, getQuote, readBookingChoice, type BookingParams, type Quote } from "./quote";

/** The hotel stay this route is booking, with the server's price for it. */
export function useQuote() {
  const choice = readBookingChoice(useLocalSearchParams<BookingParams>());
  const params = choice && bookingParams(choice);
  return { ...useServerQuote("stay", params, (signal) => getQuote(choice!, signal)), choice, params };
}

/** The package this route is booking, with the server's price for it. */
export function usePackageQuote() {
  const choice = readPackageChoice(useLocalSearchParams<PackageChoiceParams>());
  const params = choice && packageChoiceParams(choice);
  return { ...useServerQuote("package", params, (signal) => getPackageQuote(choice!, signal)), choice, params };
}

export type AnyQuote = Quote | PackageQuote;

/** Whichever of the two this route is booking. The last steps are the same for both. */
export function useAnyQuote() {
  const stay = useQuote();
  const trip = usePackageQuote();
  return trip.choice ? trip : stay;
}

function useServerQuote<T>(kind: string, params: object | null, getQuote: (signal: AbortSignal) => Promise<T>) {
  const { isSignedIn, isPartner } = useSession();
  return useQuery({
    // Travel partners get their own prices, so a guest's price can't be reused after sign-in.
    queryKey: ["quote", kind, isSignedIn, isPartner, params],
    queryFn: ({ signal }) => getQuote(signal),
    enabled: !!params,
  });
}

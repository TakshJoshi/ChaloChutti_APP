import { formatPrice } from "@/lib/format-price";
import { api } from "@/lib/http/api";
import { getPackageDetails, noHotelMessage, type PackageDetails, type PackageResponse } from "@/modules/packages/package-details";
import { cityIds, splitRooms } from "@/modules/packages/package-results";
import { addDays, formatWeekday, parseIsoDay, toIsoDay } from "@/modules/search/dates";
import {
  packageSearchParams,
  readPackageSearch,
  type PackageSearch,
  type PackageSearchParams,
} from "@/modules/search/package-search";

import { priceLines, type PriceLine } from "./quote";

/** The package, date and group being booked. */
export type PackageChoice = PackageSearch & {
  packageId: string;
  /** The user's own version of it, when they changed something. */
  instanceId: string | null;
};
export type PackageChoiceParams = PackageSearchParams & { packageId?: string; instanceId?: string };

export const packageChoiceParams = (choice: PackageChoice) => ({
  ...packageSearchParams(choice),
  packageId: choice.packageId,
  ...(choice.instanceId ? { instanceId: choice.instanceId } : {}),
});

/** The server needs to know whose version it is pricing or booking. */
export const instancePart = ({ instanceId }: PackageChoice) =>
  instanceId ? { customerPackageId: Number(instanceId) } : {};

export function readPackageChoice(params: PackageChoiceParams): PackageChoice | null {
  return params.packageId ? { ...readPackageSearch(params), packageId: params.packageId, instanceId: params.instanceId ?? null }
    : null;
}

/** The server's own price and terms for a package. Asking for one books nothing. */
export type PackageQuote = {
  trip: PackageDetails;
  /** For the payment page: the name first. */
  summary: string[];
  cancellation: { steps: { when: string; charge: string }[]; notes: string[] };
  /** Null when only full payment is possible. */
  payLater: { now: number; later: number; dueDate: string } | null;
  /** Adds up to `total`. */
  lines: PriceLine[];
  total: number;
};

type Maybe<T> = T | null | undefined;

type PreviewResponse = PackageResponse & {
  paymentOptions?: Maybe<{
    allowPartialPayment?: Maybe<boolean>;
    partialPaymentEligible?: Maybe<boolean>;
    payToBookAmount?: Maybe<number>;
    balanceAmount?: Maybe<number>;
    balanceDueDate?: Maybe<string>;
  }>;
  cancellationPolicyInfo?: Maybe<{
    summaryText?: Maybe<string>;
    phases?: Maybe<{ label?: Maybe<string>; cancellationFee?: Maybe<number>; nonRefundable?: Maybe<boolean> }[]>;
    notes?: Maybe<string[]>;
  }>;
};

export async function getPackageQuote(choice: PackageChoice, signal?: AbortSignal): Promise<PackageQuote> {
  // The price check needs the package's hotels, transfers and activities. Loading them
  // now also notices when a hotel has filled up since the details page.
  const trip = await getPackageDetails(choice.packageId, choice, choice.instanceId, signal);
  if (trip.daysWithoutHotel.length) throw new Error(noHotelMessage(trip.daysWithoutHotel));

  const response = await api<PreviewResponse>(`/customer/packages/${encodeURIComponent(choice.packageId)}/preview`, {
    method: "POST",
    signal,
    body: {
      packageId: Number(choice.packageId),
      travelDate: toIsoDay(choice.date),
      departureCityId: cityIds(choice).departureCityId,
      rooms: splitRooms(choice.travellers),
      selectedComponents: trip.parts,
      ...instancePart(choice),
    },
  });

  const { pricing, paymentOptions: options, cancellationPolicyInfo: terms } = response;
  const total = pricing?.finalPrice;
  // Without a price there is nothing to agree to.
  if (!total) throw new Error("This package is no longer available for your date.");
  const base = pricing.originalPrice ?? 0;
  const dueDate = parseIsoDay(options?.balanceDueDate?.slice(0, 10));

  return {
    trip,
    summary: [
      trip.name,
      trip.places.join(" → "),
      `${formatWeekday(choice.date)} – ${formatWeekday(addDays(choice.date, trip.days - 1))}`,
    ].filter(Boolean),
    cancellation: {
      steps: (terms?.phases ?? []).flatMap(({ label, cancellationFee, nonRefundable }) => {
        const when = label?.split("\n")[0].trim();
        if (!when) return [];
        const charge = nonRefundable
          ? "No refund"
          : cancellationFee
            ? `${formatPrice(cancellationFee)} charge`
            : "Free cancellation";
        return { when, charge };
      }),
      notes: (terms?.phases?.length ? [] : [terms?.summaryText ?? "Ask us about the cancellation terms."]).concat(
        terms?.notes ?? [],
      ),
    },
    payLater:
      options?.allowPartialPayment &&
      options.partialPaymentEligible &&
      options.payToBookAmount &&
      options.balanceAmount &&
      dueDate
        ? { now: options.payToBookAmount, later: options.balanceAmount, dueDate: formatWeekday(dueDate) }
        : null,
    lines: priceLines(
      [
        { label: "Package price", amount: base },
        { label: "Discount", amount: -(base * (pricing.discountPercentage ?? 0)) / 100 },
        { label: "Taxes & fees", amount: pricing.taxAmount ?? 0 },
      ],
      total,
    ),
    total,
  };
}

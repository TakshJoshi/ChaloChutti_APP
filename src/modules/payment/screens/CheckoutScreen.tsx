import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { formatPrice } from "@/lib/format-price";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { useSession } from "@/modules/auth/use-session";
import { bookingStyles, Box, Row } from "@/modules/booking/components/BookingPage";
import { setReserveAttempt } from "@/modules/booking/reserve-attempt";
import { formatWeekday, parseIsoDay } from "@/modules/search/dates";
import { OptionRow } from "@/modules/search/components/OptionRow";
import { colors } from "@/theme/colors";

import {
  getReservation,
  methodNames,
  pay,
  waitForPayment,
  type BookingRef,
  type PaymentMethod,
  type Reservation,
} from "../payment-api";

/** Pays for a reservation. */
export function CheckoutScreen() {
  const { isSignedIn } = useSession();
  const { bookingId, type } = useLocalSearchParams<{ bookingId?: string; type?: string }>();
  const booking: BookingRef | null =
    bookingId && (type === "HOTEL" || type === "PACKAGE") ? { bookingId, type } : null;
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["reservation", type, bookingId],
    queryFn: ({ signal }) => getReservation(booking!, signal),
    enabled: isSignedIn && !!booking,
    // It can be paid or expire at any moment.
    staleTime: 0,
  });

  if (!isSignedIn) return <SignInPrompt title="Sign in to pay" text="You need to sign in before payment." />;
  if (booking && data) return <Checkout booking={booking} reservation={data} />;
  if (booking && !error) return <ActivityIndicator style={styles.screen} size="large" color={colors.action} />;
  return (
    <Page>
      <Box title="Could not load your booking">
        <Text style={bookingStyles.text}>{error?.message ?? "Go back and choose again."}</Text>
        {booking ? <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} /> : null}
      </Box>
    </Page>
  );
}

function Checkout({ booking, reservation }: { booking: BookingRef; reservation: Reservation }) {
  const { name, reference, dueNow, total, balanceDueDate, methods, state, guest } = reservation;
  const [method, setMethod] = useState<PaymentMethod | undefined>(methods[0]);
  const [confirming, setConfirming] = useState(false);
  const client = useQueryClient();
  const leaving = useRef<AbortController | null>(null);
  const secondsLeft = useSecondsUntil(reservation.expiresAt);

  // Stop asking the server once the user has left.
  useEffect(() => {
    const controller = new AbortController();
    leaving.current = controller;
    return () => controller.abort();
  }, []);

  const payment = useMutation({
    mutationFn: async (askAgain: boolean) => {
      const { signal } = leaving.current!;
      if (askAgain) {
        setConfirming(true);
        return waitForPayment(booking, method!, signal);
      }
      return pay(booking, reservation, method!, { onConfirming: () => setConfirming(true), signal });
    },
    onSuccess: (result) => {
      // Booking the same again has to make a new reservation.
      if (result === "paid") setReserveAttempt(null);
      client.invalidateQueries({ queryKey: ["bookings"] });
    },
    onSettled: () => setConfirming(false),
  });

  const later = total - dueNow;
  const dueDate = parseIsoDay(balanceDueDate ?? undefined);
  const amounts = (
    <>
      <Text style={bookingStyles.strong}>{name}</Text>
      <Row label="Booking reference" value={reference} />
      {later > 0 ? <Row label="Total" value={formatPrice(total)} /> : null}
    </>
  );
  const laterRow =
    later > 0 ? (
      <Row label={dueDate ? `Still to pay by ${formatWeekday(dueDate)}` : "Still to pay"} value={formatPrice(later)} />
    ) : null;

  if (state === "paid" || payment.data === "paid") {
    return (
      <Page>
        <Box title="Booking confirmed">
          {amounts}
          <Row label="Paid" value={formatPrice(dueNow)} />
          {laterRow}
          {guest.email ? <Text style={bookingStyles.text}>Your voucher will be sent to {guest.email}.</Text> : null}
          <Button
            label="View booking"
            onPress={() => {
              goHome();
              router.push({ pathname: "/booking", params: { id: booking.bookingId, type: booking.type } });
            }}
          />
          <Button label="Back to home" variant="outline" onPress={goHome} />
        </Box>
      </Page>
    );
  }

  if (confirming) {
    return (
      <Page>
        <Box title="Confirming your payment">
          <ActivityIndicator size="large" color={colors.action} />
          <Text style={bookingStyles.text}>This can take a moment. Please don&apos;t pay again.</Text>
          <Row label="Booking reference" value={reference} />
        </Box>
      </Page>
    );
  }

  // Comes before the expiry: a payment that is still under way outlives the reservation.
  if (payment.data === "unconfirmed") {
    return (
      <Page>
        <Box title="We're still confirming your payment">
          <Text style={bookingStyles.text}>
            Please don&apos;t pay again. You can also find this booking under My trips.
          </Text>
          <Row label="Booking reference" value={reference} />
          <Button label="Check again" onPress={() => payment.mutate(true)} />
          <Button label="Back to home" variant="outline" onPress={goHome} />
        </Box>
      </Page>
    );
  }

  if (state === "closed" || (secondsLeft === 0 && !payment.isPending)) {
    return (
      <Page>
        <Box title="Reservation expired">
          <Text style={bookingStyles.text}>This booking is no longer held for you. Please book again.</Text>
          <Button label="Book again" onPress={() => (router.canGoBack() ? router.back() : goHome())} />
        </Box>
      </Page>
    );
  }

  const problem =
    payment.error?.message ??
    (payment.data === "failed" ? "The payment was not completed. You can try again." : "");
  return (
    <Page>
      {secondsLeft !== null ? (
        <Text style={[bookingStyles.strong, styles.countdown]}>
          Held for you for {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
        </Text>
      ) : null}
      <Box title="Your booking">
        {amounts}
        <Row label="To pay now" value={formatPrice(dueNow)} />
        {laterRow}
      </Box>
      <Box title="How would you like to pay?">
        {methods.map((option) => (
          <OptionRow
            key={option}
            role="radio"
            label={methodNames[option]}
            selected={option === method}
            onPress={() => setMethod(option)}
          />
        ))}
        {methods.length ? null : <Text style={bookingStyles.text}>Payment isn&apos;t possible right now.</Text>}
        {problem ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {problem}
          </Text>
        ) : null}
        <Button
          label={`Pay ${formatPrice(dueNow)}`}
          loading={payment.isPending}
          disabled={!method}
          onPress={() => payment.mutate(false)}
        />
      </Box>
    </Page>
  );
}

function goHome() {
  router.dismissAll();
  router.navigate("/");
}

/** Counts to a clock time, so it stays right while Razorpay or another app is open. */
function useSecondsUntil(time: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (time === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [time]);
  return time === null ? null : Math.max(0, Math.ceil((time - now) / 1000));
}

function Page({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.boxes}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 16 },
  boxes: { gap: 12 },
  countdown: { textAlign: "center" },
  error: { ...bookingStyles.text, color: colors.error },
});

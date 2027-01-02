import { useMutation, useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { formatPrice } from "@/lib/format-price";
import { openPdf } from "@/lib/open-pdf";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { useSession } from "@/modules/auth/use-session";
import { bookingStyles, Box, PriceBox, Row, TripBox } from "@/modules/booking/components/BookingPage";
import { colors } from "@/theme/colors";

import { downloadDocument, getBooking, type BookingDetails, type BookingDocument, type BookingKey } from "../bookings-api";
import { CancelSheet } from "../components/CancelSheet";
import { StatusBadge } from "../components/StatusBadge";

export function BookingScreen() {
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useSession();
  const { id, type, invoiceKind } = useLocalSearchParams<{ id?: string; type?: string; invoiceKind?: string }>();
  const key: BookingKey | null =
    id && (type === "HOTEL" || type === "PACKAGE") ? { id, type, invoiceKind: invoiceKind ?? null } : null;
  const { data, error, isFetching, isRefetching, refetch } = useQuery({
    queryKey: ["booking", key],
    queryFn: ({ signal }) => getBooking(key!, signal),
    enabled: isSignedIn && !!key,
    // It may just have been paid or cancelled.
    staleTime: 0,
  });

  if (!isSignedIn) return <SignInPrompt title="Your booking" text="Sign in to see your booking." />;
  if (key && !data && !error) return <ActivityIndicator style={styles.screen} size="large" color={colors.action} />;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      {data ? (
        <Details booking={data} />
      ) : (
        <Box title="Could not load your booking">
          <Text style={bookingStyles.text}>{error?.message ?? "Go back and choose it again."}</Text>
          {key ? <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} /> : null}
        </Box>
      )}
    </ScrollView>
  );
}

function Details({ booking }: { booking: BookingDetails }) {
  const { id, type, title, place, imageUrl, start, end, facts, guest, lines, total, payment, refund, documents } = booking;
  const [cancelling, setCancelling] = useState(false);
  const hotel = type === "HOTEL";
  return (
    <>
      <StatusBadge status={booking.status} />
      <TripBox
        imageUrl={imageUrl}
        name={title}
        place={place}
        dates={[
          { label: hotel ? "Check-in" : "Departure", date: start },
          { label: hotel ? "Check-out" : "Return", date: end },
        ].filter(({ date }) => date)}
        facts={facts}
      />
      <Box title="Your booking">
        <Row label="Booking reference" value={booking.reference} />
        {booking.bookedOn ? <Row label="Booked on" value={booking.bookedOn} /> : null}
        {guest.name ? <Row label="Lead guest" value={guest.name} /> : null}
        {guest.contact ? <Text style={bookingStyles.text}>{guest.contact}</Text> : null}
      </Box>
      {payment.canPay ? (
        <Box title="Not paid yet">
          <Text style={bookingStyles.text}>Pay soon to keep this booking.</Text>
          <Button
            label="Pay now"
            onPress={() => router.push({ pathname: "/checkout", params: { bookingId: id, type } })}
          />
        </Box>
      ) : null}
      {documents.length ? (
        <Box title="Documents">
          {documents.map((item) => (
            <DocumentButton key={item.path} item={item} />
          ))}
        </Box>
      ) : null}
      <PriceBox lines={lines} total={total} />
      {payment.paid !== null || refund ? (
        <Box title="Payment">
          {payment.paid !== null ? <Row label="Paid" value={formatPrice(payment.paid)} /> : null}
          {payment.pending > 0 ? (
            <Row
              label={payment.dueDate ? `Still to pay by ${payment.dueDate}` : "Still to pay"}
              value={formatPrice(payment.pending)}
            />
          ) : null}
          {refund ? <Row label="Refund" value={refund} /> : null}
        </Box>
      ) : null}
      {booking.canCancel ? (
        <Button label="Cancel booking" variant="outline" onPress={() => setCancelling(true)} />
      ) : null}
      {cancelling ? <CancelSheet booking={booking} onClose={() => setCancelling(false)} /> : null}
    </>
  );
}

function DocumentButton({ item }: { item: BookingDocument }) {
  const open = useMutation({
    mutationFn: async () => openPdf((await downloadDocument(item)).bytes, item.fileName),
  });
  return (
    <>
      <Button label={`Open ${item.label.toLowerCase()}`} variant="outline" loading={open.isPending} onPress={() => open.mutate()} />
      {open.error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {open.error.message}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: 12, padding: 16 },
  error: { ...bookingStyles.text, color: colors.error },
});

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text } from "react-native";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { formatPrice } from "@/lib/format-price";
import { bookingStyles, Row } from "@/modules/booking/components/BookingPage";
import { OptionRow } from "@/modules/search/components/OptionRow";
import { colors } from "@/theme/colors";

import { cancelBooking, getCancellationTerms, type BookingDetails } from "../bookings-api";

const reasons = ["Change of plans", "Booked by mistake", "Found a better option", "Other"];

/** Shows what cancelling costs before it can be confirmed. */
export function CancelSheet({ booking, onClose }: { booking: BookingDetails; onClose: () => void }) {
  const client = useQueryClient();
  const [reason, setReason] = useState(reasons[0]);
  const terms = useQuery({
    queryKey: ["cancellation-terms", booking.type, booking.id],
    queryFn: ({ signal }) => getCancellationTerms(booking, signal),
    // The charge goes up as the trip gets closer.
    staleTime: 0,
    gcTime: 0,
  });
  const cancel = useMutation({
    mutationFn: () => cancelBooking(booking, reason),
    onSuccess: onClose,
    // Without an answer it may have been cancelled all the same.
    onSettled: () =>
      Promise.all(["booking", "bookings"].map((name) => client.invalidateQueries({ queryKey: [name] }))),
  });
  const { data } = terms;

  return (
    <BottomSheet title="Cancel this booking?" onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content}>
        {data ? (
          <>
            {data.charge !== null ? <Row label="Cancellation charge" value={formatPrice(data.charge)} /> : null}
            {data.refund !== null ? <Row label="You get back" value={formatPrice(data.refund)} /> : null}
            {data.text ? <Text style={bookingStyles.text}>{data.text}</Text> : null}
            {data.charge === null && data.refund === null ? (
              <Text style={bookingStyles.strong}>We can&apos;t show the exact charge for this booking.</Text>
            ) : null}
            <Text style={bookingStyles.strong}>Why are you cancelling?</Text>
            {reasons.map((option) => (
              <OptionRow
                key={option}
                role="radio"
                label={option}
                selected={option === reason}
                onPress={() => setReason(option)}
              />
            ))}
            {cancel.error ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {cancel.error.message}
              </Text>
            ) : null}
            <Button label="Yes, cancel booking" loading={cancel.isPending} onPress={() => cancel.mutate()} />
            <Button label="Keep booking" variant="outline" disabled={cancel.isPending} onPress={onClose} />
          </>
        ) : terms.error ? (
          <>
            <Text style={styles.error}>{terms.error.message}</Text>
            <Button label="Try again" variant="outline" loading={terms.isFetching} onPress={() => terms.refetch()} />
          </>
        ) : (
          <ActivityIndicator color={colors.action} />
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 10 },
  error: { ...bookingStyles.text, color: colors.error },
});

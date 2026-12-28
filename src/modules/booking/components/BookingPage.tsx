import type { ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { formatAmount, type PriceLine } from "../quote";

const HEADER_HEIGHT = 56;

type BookingPageProps<T> = {
  quote: { data?: T; error: Error | null; isFetching: boolean; choice: object | null; refetch: () => void };
  children: (quote: T) => ReactNode;
  /** Left out where there is nothing to continue to. */
  action?: { label: string; onPress: () => void; loading?: boolean };
};

/** A step of the booking: its content, then the total and the button to go on. */
export function BookingPage<T extends { total: number }>({ quote, children, action }: BookingPageProps<T>) {
  const insets = useSafeAreaInsets();
  const { data, error, isFetching, choice, refetch } = quote;

  if (!data) {
    if (choice && !error) return <ActivityIndicator style={styles.loading} size="large" color={colors.action} />;
    return (
      <View style={styles.content}>
        <Box title="Could not load your booking">
          <Text style={bookingStyles.text}>{error?.message ?? "Go back and choose again."}</Text>
          {choice ? <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} /> : null}
        </Box>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={insets.top + HEADER_HEIGHT} style={styles.screen}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {children(data)}
      </ScrollView>
      <View style={[styles.bar, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.total}>
          <Text style={bookingStyles.text}>Total with taxes</Text>
          <Text style={styles.price}>{formatPrice(data.total)}</Text>
        </View>
        {action ? <Button {...action} /> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

export function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.box}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={[bookingStyles.text, styles.rowLabel]}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export function PriceBox({ lines, total }: { lines: PriceLine[]; total: number }) {
  return (
    <Box title="Price breakdown">
      {lines.map(({ label, amount }) => (
        <Row key={label} label={label} value={formatAmount(amount)} />
      ))}
      <View style={[styles.row, lines.length > 0 && styles.totalRow]}>
        <Text style={[bookingStyles.strong, styles.rowLabel]}>Total</Text>
        <Text style={bookingStyles.strong}>{formatPrice(total)}</Text>
      </View>
    </Box>
  );
}

type TripBoxProps = {
  imageUrl: string;
  name: string;
  place: string;
  dates: { label: string; date: string; time?: string }[];
  facts: string;
  notice?: string;
};

/** What is being booked, where and when. */
export function TripBox({ imageUrl, name, place, dates, facts, notice }: TripBoxProps) {
  return (
    <View style={styles.trip}>
      {imageUrl ? <Photo uri={imageUrl} style={styles.photo} /> : null}
      <View style={styles.tripBody}>
        <Text style={styles.name} accessibilityRole="header">
          {name}
        </Text>
        {place ? <Text style={bookingStyles.text}>{place}</Text> : null}
        <View style={styles.dates}>
          {dates.map(({ label, date, time }) => (
            <View key={label} style={styles.date}>
              <Text style={bookingStyles.text}>{label}</Text>
              <Text style={bookingStyles.strong}>{date}</Text>
              {time ? <Text style={bookingStyles.text}>{time}</Text> : null}
            </View>
          ))}
        </View>
        <Text style={bookingStyles.text}>{facts}</Text>
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </View>
    </View>
  );
}

export const bookingStyles = StyleSheet.create({
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  strong: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 22, color: colors.text },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  loading: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: 12, padding: 16 },
  box: {
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  heading: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 25, color: colors.text },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  trip: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  photo: { height: 150 },
  tripBody: { padding: 16, gap: 8 },
  name: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 27, color: colors.text },
  dates: { flexDirection: "row", gap: 8 },
  date: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: colors.canvas },
  notice: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.navy },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowLabel: { flex: 1 },
  rowValue: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.text },
  totalRow: { paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  total: { flexShrink: 1 },
  price: { fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 26, color: colors.text },
});

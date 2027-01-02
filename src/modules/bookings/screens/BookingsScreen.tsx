import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { useSession } from "@/modules/auth/use-session";
import { bookingStyles } from "@/modules/booking/components/BookingPage";
import { Message } from "@/modules/search/components/ResultsParts";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { getBookings, type BookingItem } from "../bookings-api";
import { StatusBadge } from "../components/StatusBadge";

export function BookingsScreen() {
  const { isSignedIn } = useSession();
  return isSignedIn ? (
    <Bookings />
  ) : (
    <SignInPrompt title="Your bookings" text="Sign in to see your hotel and package bookings." />
  );
}

function Bookings() {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const query = useInfiniteQuery({
    queryKey: ["bookings", search],
    queryFn: ({ pageParam, signal }) => getBookings(search, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextPage,
  });
  const { data, error, isPending, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage } = query;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      data={data?.pages.flatMap((page) => page.bookings) ?? []}
      keyExtractor={({ type, id }) => `${type}-${id}`}
      renderItem={({ item }) => <BookingCard booking={item} />}
      refreshControl={
        <RefreshControl refreshing={query.isRefetching && !isFetchingNextPage} onRefresh={() => void query.refetch()} />
      }
      onEndReached={() => {
        if (hasNextPage && !isFetching && !isFetchNextPageError) query.fetchNextPage();
      }}
      ListHeaderComponent={
        <TextInput
          style={styles.search}
          value={text}
          onChangeText={setText}
          placeholder="Search by name or booking reference"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search your bookings"
          autoCorrect={false}
          returnKeyType="search"
        />
      }
      ListEmptyComponent={
        isPending ? (
          <ActivityIndicator style={styles.loading} size="large" color={colors.action} />
        ) : error ? (
          <Message title="Could not load your bookings" text={error.message}>
            <Button label="Try again" variant="outline" loading={isFetching} onPress={() => query.refetch()} />
          </Message>
        ) : search ? (
          <Message title="No bookings found" text="Check the name or the booking reference." />
        ) : (
          <Message title="No bookings yet" text="Hotels and packages you book will show up here.">
            <Button label="Find a stay" onPress={() => router.navigate("/")} />
          </Message>
        )
      }
      ListFooterComponent={
        isFetchingNextPage ? (
          <ActivityIndicator color={colors.action} />
        ) : isFetchNextPageError ? (
          <Message title="Could not load more bookings" text={error?.message ?? ""}>
            <Button label="Try again" variant="outline" onPress={() => query.fetchNextPage()} />
          </Message>
        ) : undefined
      }
    />
  );
}

function BookingCard({ booking }: { booking: BookingItem }) {
  const { id, type, title, place, dates, reference, amount, status, imageUrl, invoiceKind } = booking;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[title, dates, status.label].filter(Boolean).join(", ")}
      onPress={() =>
        router.push({
          pathname: "/booking",
          params: { id, type, ...(invoiceKind === null ? {} : { invoiceKind }) },
        })
      }
    >
      {imageUrl ? <Photo uri={imageUrl} style={styles.photo} /> : null}
      <View style={styles.body}>
        <StatusBadge status={status} />
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {place ? <Text style={bookingStyles.text}>{place}</Text> : null}
        {dates ? <Text style={bookingStyles.text}>{dates}</Text> : null}
        <View style={styles.bottom}>
          <Text style={[bookingStyles.text, styles.reference]} numberOfLines={1}>
            {reference}
          </Text>
          {amount !== null ? <Text style={bookingStyles.strong}>{formatPrice(amount)}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  list: { paddingVertical: 16, gap: 12 },
  loading: { marginTop: 40 },
  search: {
    minHeight: 48,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    backgroundColor: colors.surface,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
  },
  card: {
    flexDirection: "row",
    overflow: "hidden",
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.8 },
  photo: { width: 104 },
  body: { flex: 1, gap: 4, padding: 14 },
  title: { marginTop: 4, fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 22, color: colors.text },
  bottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  reference: { flex: 1 },
});

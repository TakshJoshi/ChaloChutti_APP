import { useInfiniteQuery } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { getReviews, type ReviewSummary } from "../hotel-details";

type HotelReviewsProps = { hotelId: string; summary: ReviewSummary | null | undefined };

/** Loads on its own, so a problem with reviews never hides the rooms. */
export function HotelReviews({ hotelId, summary }: HotelReviewsProps) {
  const query = useInfiniteQuery({
    queryKey: ["hotel-reviews", hotelId],
    queryFn: ({ pageParam, signal }) => getReviews(hotelId, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextPage,
  });
  const reviews = query.data?.pages.flatMap((page) => page.reviews) ?? [];

  return (
    <>
      {summary ? (
        <Text style={styles.summary}>
          {[`${summary.rating.toFixed(1)}/5`, summary.label, count(summary.count, "rating")].filter(Boolean).join(" · ")}
        </Text>
      ) : null}
      {query.isPending ? <ActivityIndicator color={colors.action} /> : null}
      {query.data && !reviews.length ? <Text style={styles.text}>No written reviews yet.</Text> : null}
      {reviews.map((review) => (
        <View key={review.id} style={styles.review}>
          <View style={styles.top}>
            <Text style={styles.name}>{review.name}</Text>
            <Text style={styles.name} accessibilityLabel={`Rated ${review.rating} out of 5`}>
              {review.rating.toFixed(1)}
            </Text>
          </View>
          {review.about ? <Text style={styles.text}>{review.about}</Text> : null}
          {review.title ? <Text style={styles.title}>{review.title}</Text> : null}
          {review.text ? <Text style={styles.body}>{review.text}</Text> : null}
          {review.reply ? <Text style={styles.reply}>Reply from the hotel: {review.reply}</Text> : null}
        </View>
      ))}
      {query.error ? (
        <>
          <Text style={styles.text}>Could not load reviews. {query.error.message}</Text>
          <Button
            label="Try again"
            variant="outline"
            loading={query.isFetching}
            onPress={() => (query.data ? query.fetchNextPage() : query.refetch())}
          />
        </>
      ) : query.hasNextPage ? (
        <Button
          label="Show more reviews"
          variant="outline"
          loading={query.isFetchingNextPage}
          onPress={() => query.fetchNextPage()}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  summary: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.navy },
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  review: { gap: 4, padding: 12, borderRadius: 12, backgroundColor: colors.canvas },
  top: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  name: { fontFamily: fonts.extrabold, fontSize: 14, lineHeight: 20, color: colors.text },
  title: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.text },
  body: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 21, color: colors.text },
  reply: { marginTop: 4, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
});

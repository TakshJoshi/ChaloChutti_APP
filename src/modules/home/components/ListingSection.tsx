import type { UseQueryResult } from "@tanstack/react-query";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { ListingCard } from "@/components/ListingCard";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import type { Listing } from "../listings";
import { Section } from "./Section";

const CARD_WIDTH = 246;
const GAP = 12;

type ListingSectionProps = {
  eyebrow: string;
  title: string;
  query: UseQueryResult<Listing[]>;
  onViewAll: () => void;
};

export function ListingSection({ eyebrow, title, query, onViewAll }: ListingSectionProps) {
  const { data, error, isFetching, refetch } = query;
  // Nothing to recommend: leave the section out, as the web panel does.
  if (data?.length === 0) return null;
  return (
    <Section eyebrow={eyebrow} title={title} onViewAll={onViewAll}>
      {error && !data ? (
        <View style={styles.error}>
          <Text style={styles.errorText}>{error.message}</Text>
          <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} />
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={CARD_WIDTH + GAP}
          decelerationRate="fast"
          contentContainerStyle={styles.row}
        >
          {data
            ? data.map((listing) => <ListingCard key={listing.key} listing={listing} width={CARD_WIDTH} />)
            : [1, 2].map((key) => <View key={key} style={styles.placeholder} />)}
        </ScrollView>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 20, gap: GAP },
  placeholder: { width: CARD_WIDTH, height: 256, borderRadius: 16, backgroundColor: colors.field },
  error: { marginHorizontal: 20, padding: 16, gap: 12, borderRadius: 18, backgroundColor: colors.field },
  errorText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: colors.muted },
});

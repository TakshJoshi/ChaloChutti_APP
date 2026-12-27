import { FlatList, StyleSheet, Text } from "react-native";

import { ListingCard } from "@/components/ListingCard";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { useSavedListings } from "../saved-listings";

export function SavedScreen() {
  const saved = useSavedListings();
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.list}
      data={saved}
      keyExtractor={(listing) => listing.key}
      renderItem={({ item }) => <ListingCard listing={item} />}
      ListEmptyComponent={
        <Text style={styles.empty}>Tap the heart on a hotel or package to keep it here.</Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: 20, gap: 16 },
  empty: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.muted },
});

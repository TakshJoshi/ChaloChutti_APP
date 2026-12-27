import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { formatShortDay } from "@/modules/search/dates";
import type { HotelSearch } from "@/modules/search/hotel-search";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type ResultsHeaderProps = {
  title: string;
  /** Left out for the popular hotels list, which has no dates. */
  search?: HotelSearch;
  onEdit?: () => void;
};

export function ResultsHeader({ title, search, onEdit }: ResultsHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        style={styles.back}
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <View style={styles.flipped}>
          <Icon name="arrow" size={18} color="#ffffff" />
        </View>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {search ? (
        <View style={styles.summary}>
          <View style={styles.summaryText}>
            <Text style={styles.dates}>
              {formatShortDay(search.checkIn)} – {formatShortDay(search.checkOut)}
            </Text>
            <Text style={styles.guests}>
              {count(search.travellers.rooms, "room")} ·{" "}
              {count(search.travellers.adults + search.travellers.childAges.length, "guest")}
            </Text>
          </View>
          <Pressable style={styles.edit} onPress={onEdit} accessibilityRole="button">
            <Text style={styles.editText}>Edit search</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 20, backgroundColor: colors.navy },
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, minHeight: 44, paddingRight: 12 },
  flipped: { transform: [{ rotate: "180deg" }] },
  backText: { fontFamily: fonts.bold, fontSize: 14, color: "#ffffff" },
  title: { fontFamily: fonts.extrabold, fontSize: 28, lineHeight: 36, color: "#ffffff" },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  summaryText: { flexShrink: 1, paddingVertical: 4 },
  dates: { fontFamily: fonts.extrabold, fontSize: 14, lineHeight: 20, color: colors.text },
  guests: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  edit: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  editText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.accent },
});

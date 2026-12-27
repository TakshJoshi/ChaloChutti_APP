import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { env } from "@/config/env";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type ResultsControlsProps = {
  title: string;
  filterCount: number;
  sortLabel: string;
  onFilters: () => void;
  onSort: () => void;
};

/** How many results there are, with the filter and sort buttons. */
export function ResultsControls({ title, filterCount, sortLabel, onFilters, onSort }: ResultsControlsProps) {
  return (
    <View style={styles.controls}>
      <View style={styles.countRow}>
        <View accessibilityLiveRegion="polite">
          <Text style={styles.count}>{title}</Text>
          {env.usesSampleData ? <Text style={styles.text}>Sample listings</Text> : null}
        </View>
        <Pressable
          style={[styles.control, styles.filters]}
          onPress={onFilters}
          accessibilityRole="button"
        >
          <Text style={styles.controlText}>Filters{filterCount ? ` (${filterCount})` : ""}</Text>
        </Pressable>
      </View>
      <Pressable
        style={styles.control}
        onPress={onSort}
        accessibilityRole="button"
        accessibilityLabel={`Sort by: ${sortLabel}`}
      >
        <Text style={styles.sortBy}>Sort by</Text>
        <Text style={styles.sortValue} numberOfLines={1}>
          {sortLabel}
        </Text>
        <Icon name="chevron" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

export function Placeholders() {
  return [1, 2, 3].map((key) => <View key={key} style={[styles.item, styles.placeholder]} />);
}

export function Message({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={[styles.item, styles.message]}>
      <Text style={styles.messageTitle}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 12, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 },
  countRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  count: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 26, color: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  control: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  filters: { minHeight: 44 },
  controlText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.text },
  sortBy: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  sortValue: { flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.navy },
  item: { marginHorizontal: 16, marginBottom: 16 },
  placeholder: { height: 330, borderRadius: 16, backgroundColor: colors.border },
  message: {
    gap: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  messageTitle: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text },
});

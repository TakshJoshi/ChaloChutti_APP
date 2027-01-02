import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type Chip = { text: string; /** For screen readers, when the text says too little. */ name?: string; icon?: IconName; active?: boolean; onPress: () => void };
type PackagesHeaderProps = { from: string; to: string; about: string; onEdit: () => void; chips: Chip[] };

/** The search at the top of the results, and the ways to narrow them down. Always in view. */
export function PackagesHeader({ from, to, about, onEdit, chips }: PackagesHeaderProps) {
  return (
    <View>
      <View style={styles.search}>
        <Pressable
          style={styles.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <View style={styles.flipped}>
            <Icon name="arrow" size={22} color="#ffffff" />
          </View>
        </Pressable>
        <View style={styles.texts}>
          <Text style={styles.from}>{from} to</Text>
          <Text style={styles.to} numberOfLines={1} accessibilityRole="header">
            {to}
          </Text>
          <Text style={styles.about}>{about}</Text>
        </View>
        <Pressable style={styles.edit} onPress={onEdit} accessibilityRole="button" accessibilityLabel="Edit search">
          <Icon name="edit" size={18} color="#ffffff" />
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.strip}
        contentContainerStyle={styles.chips}
      >
        {chips.map(({ text, name, icon, active, onPress }) => (
          <Pressable
            key={name ?? text}
            style={[styles.chip, active && styles.chipActive]}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={name ?? text}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{text}</Text>
            <Icon name={icon ?? "chevron"} size={16} color={active ? colors.primary : colors.muted} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: "row", alignItems: "center", paddingRight: 16, paddingBottom: 14, backgroundColor: colors.navy },
  back: { width: 54, height: 54, alignItems: "center", justifyContent: "center" },
  flipped: { transform: [{ rotate: "180deg" }] },
  texts: { flex: 1 },
  from: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: "#cbd5e1" },
  to: { fontFamily: fonts.extrabold, fontSize: 25, lineHeight: 32, color: "#ffffff" },
  about: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: "#ffffff" },
  edit: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  strip: { borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: "#eff6ff" },
  chipText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  chipTextActive: { color: colors.primary },
});

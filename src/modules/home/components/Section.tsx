import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type SectionProps = {
  eyebrow: string;
  title: string;
  onViewAll?: () => void;
  children: ReactNode;
};

export function Section({ eyebrow, title, onViewAll, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.headings}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
        </View>
        {onViewAll ? (
          <Pressable
            style={styles.viewAll}
            onPress={onViewAll}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={`View all ${title.toLowerCase()}`}
          >
            <Text style={styles.viewAllText}>View all</Text>
            <Icon name="arrow" size={15} color={colors.accent} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 28, gap: 12 },
  header: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 20 },
  headings: { flex: 1 },
  eyebrow: { fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 1.7, color: colors.accent },
  title: { fontFamily: fonts.extrabold, marginTop: 2, fontSize: 23, lineHeight: 30, letterSpacing: -0.6, color: colors.text },
  viewAll: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 },
  viewAllText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.accent },
});

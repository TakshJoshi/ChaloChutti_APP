import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type FullSheetProps = {
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** Stays above the scrolling part. */
  banner?: ReactNode;
  children: ReactNode;
};

/** A page on top of the current one. Mount it to open it. */
export function FullSheet({ title, subtitle, onBack, banner, children }: FullSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={onBack} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable style={styles.back} onPress={onBack} accessibilityRole="button" accessibilityLabel="Back">
            <View style={styles.flipped}>
              <Icon name="arrow" size={22} color={colors.text} />
            </View>
          </Pressable>
          <View style={styles.titles}>
            <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
        </View>
        {banner}
        <ScrollView style={styles.body} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Dark behind the clock, which is white on the pages this opens from.
  screen: { flex: 1, backgroundColor: colors.navy },
  header: { flexDirection: "row", alignItems: "center", minHeight: 60, paddingRight: 16, backgroundColor: colors.surface },
  back: { width: 54, height: 54, alignItems: "center", justifyContent: "center" },
  flipped: { transform: [{ rotate: "180deg" }] },
  titles: { flex: 1 },
  title: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 25, color: colors.text },
  subtitle: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.muted },
  body: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: 14, padding: 16 },
});

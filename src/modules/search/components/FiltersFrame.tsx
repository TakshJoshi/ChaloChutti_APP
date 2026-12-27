import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type FiltersFrameProps = {
  showLabel: string;
  loading: boolean;
  onClear: () => void;
  onClose: () => void;
  children: ReactNode;
};

/** The sheet around a list of filters, with its Clear and Show buttons. */
export function FiltersFrame({ showLabel, loading, onClear, onClose, children }: FiltersFrameProps) {
  return (
    <BottomSheet title="Filters" onClose={onClose}>
      <ScrollView style={styles.body}>{children}</ScrollView>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button label="Clear all" variant="outline" onPress={onClear} />
        </View>
        <View style={styles.action}>
          <Button label={showLabel} loading={loading} onPress={onClose} />
        </View>
      </View>
    </BottomSheet>
  );
}

export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0, flexShrink: 1 },
  group: { marginBottom: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { marginBottom: 4, fontFamily: fonts.extrabold, fontSize: 16, color: colors.text },
  actions: { flexDirection: "row", gap: 10, marginTop: 8 },
  action: { flexGrow: 1 },
});

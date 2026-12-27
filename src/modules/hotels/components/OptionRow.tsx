import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type OptionRowProps = {
  label: string;
  /** "radio" when only one option can be chosen. */
  role: "radio" | "checkbox";
  selected: boolean;
  onPress: () => void;
};

export function OptionRow({ label, role, selected, onPress }: OptionRowProps) {
  return (
    <Pressable
      style={styles.row}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
    >
      <View style={[styles.box, role === "radio" && styles.round, selected && styles.selected]}>
        {selected ? <Icon name="check" size={14} color="#ffffff" /> : null}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  box: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#94a3b8",
    borderRadius: 4,
  },
  round: { borderRadius: 10 },
  selected: { borderColor: colors.navy, backgroundColor: colors.navy },
  label: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text },
});

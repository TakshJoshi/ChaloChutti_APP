import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

const highlights = [
  { icon: "shield", label: "Secure booking" },
  { icon: "support", label: "24/7 support" },
  { icon: "heart", label: "Best price guarantee" },
  { icon: "calendar", label: "Instant confirmation" },
] as const;

export function Highlights() {
  return (
    <View style={styles.box}>
      {highlights.map(({ icon, label }) => (
        <View key={label} style={styles.item}>
          <Icon name={icon} size={17} color={colors.accent} />
          <Text style={styles.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 28,
    marginHorizontal: 20,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.field,
  },
  item: { width: "50%", flexDirection: "row", alignItems: "center", gap: 8, padding: 10 },
  label: { flex: 1, fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.text },
});

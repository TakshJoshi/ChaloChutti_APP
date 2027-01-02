import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type MenuRowProps = {
  icon: IconName;
  label: string;
  detail?: string;
  onPress: () => void;
};

export function MenuRow({ icon, label, detail, onPress }: MenuRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={detail}
    >
      <Icon name={icon} size={22} color={colors.fieldIcon} />
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <Icon name="next" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52, paddingVertical: 8 },
  pressed: { opacity: 0.6 },
  texts: { flex: 1 },
  label: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.text },
  detail: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
});

import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type SearchFieldProps = {
  icon: IconName;
  label: string;
  value: string;
  onPress: () => void;
  showChevron?: boolean;
};

export function SearchField({ icon, label, value, onPress, showChevron = true }: SearchFieldProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.field, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
    >
      <Icon name={icon} size={20} color={colors.fieldIcon} />
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value} numberOfLines={1}>
          {value}
        </Text>
      </View>
      {showChevron ? <Icon name="chevron" size={18} color={colors.text} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 60,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.field,
  },
  pressed: { opacity: 0.7 },
  text: { flex: 1 },
  label: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  value: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.text },
});

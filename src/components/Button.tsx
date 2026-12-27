import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: "primary" | "outline";
  loading?: boolean;
  disabled?: boolean;
};

export function Button({ label, onPress, icon, variant = "primary", loading, disabled }: ButtonProps) {
  const outline = variant === "outline";
  const inactive = !!loading || !!disabled;
  const color = outline ? colors.primary : "#ffffff";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outline && styles.outline,
        pressed && styles.pressed,
        inactive && styles.inactive,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={19} color={color} /> : null}
          <Text style={[styles.label, { color }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.action,
  },
  outline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.8 },
  inactive: { opacity: 0.5 },
  label: { fontFamily: fonts.extrabold, fontSize: 16 },
});

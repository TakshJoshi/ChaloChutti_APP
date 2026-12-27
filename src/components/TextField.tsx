import type { Ref } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";

import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type TextFieldProps = Omit<TextInputProps, "style"> & {
  label: string;
  error?: string;
  /** Fixed text before the value, e.g. +91. */
  prefix?: string;
  ref?: Ref<TextInputInstance>;
};

export function TextField({ label, error, prefix, ref, ...input }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, !!error && styles.invalid]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={colors.muted}
          {...input}
          style={styles.input}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  box: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.error },
  prefix: { paddingLeft: 14, fontFamily: fonts.semibold, fontSize: 16, color: colors.muted },
  input: { flex: 1, minHeight: 48, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  error: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.error },
});

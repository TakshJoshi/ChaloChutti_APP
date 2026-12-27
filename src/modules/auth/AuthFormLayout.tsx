import type { ReactNode } from "react";
import { Image, KeyboardAvoidingView, ScrollView, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "@/theme/colors";

const HEADER_HEIGHT = 56;

type AuthFormLayoutProps = {
  title: string;
  subtitle: string;
  error: string;
  children: ReactNode;
};

export function AuthFormLayout({ title, subtitle, error, children }: AuthFormLayoutProps) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={insets.top + HEADER_HEIGHT}
      style={styles.screen}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      >
        <Image
          source={require("../../../assets/images/logo.png")}
          accessibilityLabel="ChaloChutti"
          resizeMode="contain"
          style={styles.logo}
        />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        {error ? (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        ) : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 32,
    gap: 16,
  },
  logo: { width: 180, height: 50, alignSelf: "center" },
  title: { fontSize: 22, fontWeight: "800", color: colors.text, textAlign: "center" },
  subtitle: {
    marginTop: -8,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: "center",
  },
  error: { fontSize: 14, lineHeight: 20, color: colors.error, textAlign: "center" },
});

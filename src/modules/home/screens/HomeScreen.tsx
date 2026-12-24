import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/Screen";
import { colors } from "@/theme/colors";

const links = [
  { href: "/hotels", label: "Hotels" },
  { href: "/packages", label: "Holiday packages" },
  { href: "/login", label: "Sign in" },
] as const;

export function HomeScreen() {
  return (
    <Screen>
      <Text style={styles.title}>ChaloChutti</Text>
      <Text style={styles.subtitle}>
        Hotels and holiday packages for customers and travel partners.
      </Text>
      <View style={styles.list}>
        {links.map((item) => (
          <Pressable
            key={item.href}
            style={styles.card}
            onPress={() => router.push(item.href)}
          >
            <Text style={styles.cardLabel}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.primary,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    lineHeight: 22,
    color: colors.muted,
  },
  list: {
    marginTop: 24,
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  cardLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
});

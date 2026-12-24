import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { colors } from "@/theme/colors";

export function ProfileScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Profile</Text>
      <Text style={styles.body}>
        Account details and travel-partner tools will live in this module.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.text,
  },
  body: {
    marginTop: 8,
    fontSize: 16,
    lineHeight: 22,
    color: colors.muted,
  },
});

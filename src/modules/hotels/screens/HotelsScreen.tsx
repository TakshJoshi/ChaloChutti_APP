import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { colors } from "@/theme/colors";

export function HotelsScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Hotels</Text>
      <Text style={styles.body}>
        Search and hotel details will load from the Staycore API.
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

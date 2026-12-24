import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { colors } from "@/theme/colors";

export function BookingsScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Bookings</Text>
      <Text style={styles.body}>
        Hotel and package bookings for the signed-in customer will show here.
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

import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { colors } from "@/theme/colors";

export function LoginScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Sign in</Text>
      <Text style={styles.body}>
        Email OTP sign-in will connect to the same auth API as the website.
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

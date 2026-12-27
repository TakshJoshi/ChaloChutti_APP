import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { useSession } from "@/modules/auth/use-session";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

export function BookingsScreen() {
  const { isSignedIn } = useSession();
  if (!isSignedIn) {
    return (
      <SignInPrompt title="Your bookings" text="Sign in to see your hotel and package bookings." />
    );
  }
  return (
    <Screen>
      <Text style={styles.text}>Your hotel and package bookings are coming soon.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.muted },
});

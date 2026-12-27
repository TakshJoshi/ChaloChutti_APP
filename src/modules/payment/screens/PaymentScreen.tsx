import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { useSession } from "@/modules/auth/use-session";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

/** Payment always needs an account: there is no guest checkout in the app. */
export function PaymentScreen() {
  const { isSignedIn } = useSession();
  if (!isSignedIn) {
    return (
      <SignInPrompt
        title="Sign in to pay"
        text="You need to sign in before payment, so your booking is saved to your account."
      />
    );
  }
  return (
    <Screen>
      <Text style={styles.text}>Payment is coming soon.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.muted },
});

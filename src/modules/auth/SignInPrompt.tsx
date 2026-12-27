import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type SignInPromptProps = {
  title: string;
  text: string;
  /** Already known, so the user needn't type it again. */
  email?: string;
};

/**
 * Shown in place of a screen's content while signed out. The sign-in screens open
 * on top and close themselves, so the user comes back to the same screen.
 */
export function SignInPrompt({ title, text, email }: SignInPromptProps) {
  return (
    <Screen>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.text}>{text}</Text>
      <View style={styles.action}>
        <Button label="Sign in" onPress={() => router.push({ pathname: "/login", params: email ? { email } : {} })} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.text },
  text: { marginTop: 8, fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.muted },
  action: { marginTop: 20 },
});

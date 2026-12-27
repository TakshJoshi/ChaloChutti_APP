import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useSession } from "@/modules/auth/use-session";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

const openSignIn = () => router.push("/login");

/** Closing it hides it until the app is next opened. */
export function SignInCard() {
  const { isSignedIn } = useSession();
  const [closed, setClosed] = useState(false);
  if (isSignedIn || closed) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Ready to book?
        </Text>
        <Pressable
          onPress={() => setClosed(true)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close sign-in message"
        >
          <Icon name="close" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <Text style={styles.text}>Browse freely. You’ll only need to sign in before you pay.</Text>
      <Button label="Sign in" variant="outline" onPress={openSignIn} />
      <Pressable style={styles.partner} onPress={openSignIn} accessibilityRole="button">
        <Icon name="briefcase" size={16} color={colors.accent} />
        <Text style={styles.partnerText}>Travel partner? Sign in here</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 20,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.field,
  },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { flex: 1, fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 24, color: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  partner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44 },
  partnerText: { fontFamily: fonts.bold, fontSize: 14, color: colors.accent },
});

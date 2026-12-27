import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { signOut } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/use-session";
import { colors } from "@/theme/colors";

import { displayName, getProfile } from "../profile-api";

export function ProfileScreen() {
  const { isSignedIn, isPartner, isPartnerAdmin } = useSession();
  return isSignedIn ? (
    <SignedInProfile
      accountType={isPartnerAdmin ? "Travel partner admin" : isPartner ? "Travel partner" : "Customer"}
    />
  ) : (
    <SignInPrompt
      title="My account"
      text="Sign in to see your account and bookings. Travel partners sign in here too."
    />
  );
}

function SignedInProfile({ accountType }: { accountType: string }) {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: ({ signal }) => getProfile(signal),
  });

  return (
    <Screen>
      <View style={styles.card}>
        {isPending ? (
          <ActivityIndicator color={colors.primary} />
        ) : data ? (
          <>
            <Text style={styles.title}>{displayName(data)}</Text>
            {data.email ? <Text style={styles.body}>{data.email}</Text> : null}
            {data.mobile ? <Text style={styles.body}>{data.mobile}</Text> : null}
          </>
        ) : (
          <>
            <Text style={styles.error}>{error?.message ?? "Could not load your profile."}</Text>
            <View style={styles.action}>
              <Button label="Try again" variant="outline" onPress={() => refetch()} />
            </View>
          </>
        )}
        <Text style={styles.accountType}>{accountType}</Text>
      </View>
      <View style={styles.action}>
        <Button label="Sign out" variant="outline" onPress={signOut} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  title: { fontSize: 24, fontWeight: "700", color: colors.text },
  body: { marginTop: 8, fontSize: 16, lineHeight: 22, color: colors.muted },
  error: { fontSize: 15, lineHeight: 21, color: colors.error },
  accountType: { marginTop: 12, fontSize: 14, fontWeight: "600", color: colors.primary },
  action: { marginTop: 16 },
});

import { useQuery } from "@tanstack/react-query";
import * as Application from "expo-application";
import { router } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { MenuRow } from "@/components/MenuRow";
import { callPhone, SUPPORT_PHONE } from "@/lib/support";
import { signOut } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/use-session";
import { bookingStyles, Box } from "@/modules/booking/components/BookingPage";
import { colors } from "@/theme/colors";

import { Avatar } from "../components/Avatar";
import { displayName, getProfile } from "../profile-api";

export function ProfileScreen() {
  const { isSignedIn } = useSession();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {isSignedIn ? (
        <ProfileCard />
      ) : (
        <Box title="Welcome to ChaloChutti">
          <Text style={bookingStyles.text}>
            Sign in to see your account and bookings. Travel partners sign in here too.
          </Text>
          <Button label="Sign in" onPress={() => router.push("/login")} />
        </Box>
      )}
      <Box title="Your trips">
        <MenuRow icon="bag" label="My trips" onPress={() => router.navigate("/bookings")} />
        <MenuRow icon="heart" label="Saved hotels and packages" onPress={() => router.navigate("/saved")} />
      </Box>
      <Box title="Help">
        <MenuRow icon="support" label="24/7 Support" detail={`Call us on ${SUPPORT_PHONE}`} onPress={() => callPhone()} />
        <MenuRow icon="mail" label="Contact us" onPress={() => router.push("/contact-us")} />
      </Box>
      <Box title="About">
        <MenuRow icon="info" label="About us" onPress={() => router.push("/about-us")} />
        <MenuRow icon="shield" label="Privacy policy" onPress={() => router.push("/privacy-policy")} />
        <MenuRow icon="file" label="Terms and conditions" onPress={() => router.push("/terms-and-conditions")} />
      </Box>
      {isSignedIn ? <Button label="Sign out" variant="outline" onPress={signOut} /> : null}
      <Text style={styles.version}>Version {Application.nativeApplicationVersion}</Text>
    </ScrollView>
  );
}

function ProfileCard() {
  const { isPartner, isPartnerAdmin } = useSession();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: ({ signal }) => getProfile(signal),
  });

  if (!data) {
    return error ? (
      <Box title="Could not load your profile">
        <Text style={bookingStyles.text}>{error.message}</Text>
        <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} />
      </Box>
    ) : (
      <ActivityIndicator style={styles.loading} color={colors.action} />
    );
  }
  return (
    <Box title={displayName(data)}>
      <View style={styles.person}>
        <Avatar profile={data} />
        <View style={styles.details}>
          {data.email ? <Text style={bookingStyles.text}>{data.email}</Text> : null}
          {data.mobile ? <Text style={bookingStyles.text}>{data.mobile}</Text> : null}
          <Text style={[bookingStyles.strong, styles.accountType]}>
            {isPartnerAdmin ? "Travel partner admin" : isPartner ? "Travel partner" : "Customer"}
          </Text>
        </View>
      </View>
      <Button label="Edit profile" variant="outline" onPress={() => router.push("/edit-profile")} />
    </Box>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: 12, padding: 16 },
  loading: { height: 150 },
  person: { flexDirection: "row", alignItems: "center", gap: 14 },
  details: { flex: 1 },
  accountType: { color: colors.primary },
  version: { ...bookingStyles.text, textAlign: "center" },
});

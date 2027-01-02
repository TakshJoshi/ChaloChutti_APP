import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon } from "@/components/Icon";
import { useSession } from "@/modules/auth/use-session";
import { Avatar } from "@/modules/profile/components/Avatar";
import { getProfile } from "@/modules/profile/profile-api";
import { colors } from "@/theme/colors";

const SIZE = 44;

/** Opens My account. Shows who is signed in, or a plain person icon. */
export function AccountButton() {
  const { isSignedIn } = useSession();
  const { data } = useQuery({
    queryKey: ["profile"],
    queryFn: ({ signal }) => getProfile(signal),
    enabled: isSignedIn,
  });
  return (
    <Pressable
      style={({ pressed }) => pressed && styles.pressed}
      onPress={() => router.navigate("/profile")}
      accessibilityRole="button"
      accessibilityLabel="Open my account"
    >
      {isSignedIn && data ? (
        <Avatar profile={data} size={SIZE} />
      ) : (
        <View style={styles.empty}>
          <Icon name="user" size={20} color={colors.text} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  empty: {
    width: SIZE,
    height: SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: SIZE / 2,
  },
});

import { StyleSheet, Text, View } from "react-native";

import { Photo } from "@/components/Photo";
import { fonts } from "@/theme/fonts";

import { displayName, type UserProfile } from "../profile-api";

// All dark enough for white text.
const letterColors = ["#1659a5", "#b61922", "#0f766e", "#7c3aed", "#b45309", "#be185d", "#15803d"];

/** The user's photo, or the first letter of their name in a colour that stays the same. */
export function Avatar({ profile, size = 64 }: { profile: UserProfile; size?: number }) {
  const letter = displayName(profile).charAt(0).toUpperCase();
  const circle = { width: size, height: size, borderRadius: size / 2 };
  return profile.avatarUrl ? (
    <Photo uri={profile.avatarUrl} style={circle} />
  ) : (
    <View style={[styles.avatar, circle, { backgroundColor: letterColors[letter.charCodeAt(0) % letterColors.length] }]}>
      <Text style={[styles.letter, { fontSize: size * 0.42 }]} maxFontSizeMultiplier={1.2}>
        {letter}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: "center", justifyContent: "center" },
  letter: { fontFamily: fonts.extrabold, color: "#ffffff" },
});

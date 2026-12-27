import { Image, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { fonts } from "@/theme/fonts";

/** How far the search card overlaps the bottom of the photo. */
export const HERO_OVERLAP = 40;

export function Hero() {
  return (
    <View>
      <Image source={require("../../../../assets/images/home/hero.webp")} style={styles.photo} resizeMode="cover" fadeDuration={0} />
      <View style={styles.shade}>
        <View style={styles.pill}>
          <Icon name="pin" size={13} color="#ffffff" />
          <Text style={styles.pillText}>EXPLORE INDIA</Text>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          Your perfect stay,{"\n"}just a <Text style={styles.highlight}>click</Text> away.
        </Text>
        <Text style={styles.subtitle}>Find hotels and holidays worth getting away for.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { position: "absolute", width: "100%", height: "100%" },
  shade: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: HERO_OVERLAP + 24,
    backgroundImage:
      "linear-gradient(to right, rgba(6,29,54,0.95), rgba(8,39,65,0.65) 50%, rgba(8,39,65,0.15))",
  },
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#112e4c",
  },
  pillText: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.56, color: "#ffffff" },
  title: {
    marginTop: 12,
    fontFamily: fonts.extrabold,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.76,
    color: "#ffffff",
  },
  highlight: { color: "#ffdd9f" },
  subtitle: { marginTop: 12, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: "#ffffff" },
});

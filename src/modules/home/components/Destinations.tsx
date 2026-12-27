import { router } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { popularPlaces } from "@/modules/search/places";
import { fonts } from "@/theme/fonts";

import { Section } from "./Section";

// Photos and order from the Figma design.
const destinations = [
  { place: popularPlaces.shillong, image: require("../../../../assets/images/home/city-shillong.webp") },
  { place: popularPlaces.newDelhi, image: require("../../../../assets/images/home/city-new-delhi.webp") },
  { place: popularPlaces.dalhousie, image: require("../../../../assets/images/home/city-dalhousie.webp") },
  { place: popularPlaces.bengaluru, image: require("../../../../assets/images/home/city-bengaluru.webp") },
  { place: popularPlaces.jaipur, image: require("../../../../assets/images/home/city-jaipur.webp") },
];

export function Destinations() {
  return (
    <Section eyebrow="FIND YOUR NEXT STOP" title="Top travel destinations">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {destinations.map(({ place, image }) => (
          <Pressable
            key={place.name}
            onPress={() => router.push({ pathname: "/hotels", params: { type: place.type, value: place.name } })}
            accessibilityRole="button"
            accessibilityLabel={`Hotels in ${place.name}`}
          >
            <View style={styles.card}>
              <Image source={image} style={styles.image} />
              <View style={styles.shade}>
                <Text style={styles.name} numberOfLines={1}>
                  {place.name}
                </Text>
                <Icon name="arrow" size={16} color="#ffffff" />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 20, gap: 12 },
  card: { width: 160, height: 112, borderRadius: 12, overflow: "hidden", backgroundColor: "#17466b" },
  image: { position: "absolute", width: "100%", height: "100%" },
  shade: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    padding: 12,
    backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0) 50%, rgba(0,0,0,0.75) 75%, #000)",
  },
  name: { flex: 1, fontFamily: fonts.bold, fontSize: 16, lineHeight: 20, color: "#ffffff" },
});

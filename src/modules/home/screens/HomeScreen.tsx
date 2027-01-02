import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SearchCard } from "@/modules/search/components/SearchCard";
import { colors } from "@/theme/colors";

import { AccountButton } from "../components/AccountButton";
import { Destinations } from "../components/Destinations";
import { Hero, HERO_OVERLAP } from "../components/Hero";
import { Highlights } from "../components/Highlights";
import { ListingSection } from "../components/ListingSection";
import { SignInCard } from "../components/SignInCard";
import { getHolidayPackages, getPopularHotels } from "../listings";

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const hotels = useQuery({ queryKey: ["popular-hotels"], queryFn: ({ signal }) => getPopularHotels(signal) });
  const packages = useQuery({ queryKey: ["holiday-packages"], queryFn: ({ signal }) => getHolidayPackages(signal) });

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image
            source={require("../../../../assets/images/logo.png")}
            fadeDuration={0}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="ChaloChutti"
          />
          <AccountButton />
        </View>
        <Hero />
        <View style={styles.search}>
          <SearchCard />
        </View>
        <SignInCard />
        <ListingSection
          eyebrow="HANDPICKED STAYS"
          title="Popular hotels"
          query={hotels}
          onViewAll={() => router.push("/hotels")}
        />
        <ListingSection
          eyebrow="PLAN A GETAWAY"
          title="Holiday packages"
          query={packages}
          onViewAll={() => router.push("/packages")}
        />
        <Destinations />
        <Highlights />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 28 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    height: 68,
  },
  // The file has blank space around the logo; the margin lines it up with the text.
  logo: { width: 178, height: 49, marginLeft: -12 },
  search: { marginTop: -HERO_OVERLAP, paddingHorizontal: 16 },
});

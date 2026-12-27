import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { defaultHotelSearch, hotelSearchParams } from "../hotel-search";
import { defaultPackageSearch, packageSearchParams } from "../package-search";
import { HotelSearchForm } from "./HotelSearchForm";
import { PackageSearchForm } from "./PackageSearchForm";

const tabs = [
  { key: "hotels", label: "Hotels", icon: "bed" },
  { key: "packages", label: "Holiday Packages", icon: "bag" },
] as const;

export function SearchCard() {
  const [tab, setTab] = useState<"hotels" | "packages">("hotels");
  const [initialSearch] = useState(defaultHotelSearch);
  const [initialTrip] = useState(defaultPackageSearch);
  return (
    <View style={styles.card}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {tabs.map(({ key, label, icon }) => {
          const selected = key === tab;
          const color = selected ? colors.accent : colors.muted;
          return (
            <Pressable
              key={key}
              style={[styles.tab, selected && styles.selectedTab]}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
            >
              <Icon name={icon} size={18} color={color} />
              <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {/* Both stay mounted so switching tabs keeps what was chosen. */}
      <View style={[styles.form, tab !== "hotels" && styles.hidden]}>
        <HotelSearchForm
          initial={initialSearch}
          onSearch={(search) => router.push({ pathname: "/hotels", params: hotelSearchParams(search) })}
        />
      </View>
      <View style={[styles.form, tab !== "packages" && styles.hidden]}>
        <PackageSearchForm
          initial={initialTrip}
          onSearch={(search) => router.push({ pathname: "/packages", params: packageSearchParams(search) })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    backgroundColor: colors.surface,
    boxShadow: "0 10px 15px -3px rgba(15, 23, 42, 0.1), 0 4px 6px -4px rgba(15, 23, 42, 0.1)",
  },
  tabs: { flexDirection: "row", padding: 4, gap: 4, borderRadius: 12, backgroundColor: "#f1f5f9" },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  selectedTab: { backgroundColor: colors.surface, boxShadow: "0 1px 3px rgba(15, 23, 42, 0.12)" },
  tabLabel: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14 },
  form: { marginTop: 12, gap: 10 },
  hidden: { display: "none" },
});

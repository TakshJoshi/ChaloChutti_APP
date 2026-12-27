import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { addDays, latest, startOfToday, toIsoDay } from "../dates";
import { defaultHotelSearch, hotelSearchParams } from "../hotel-search";
import { popularPlaces, type Place } from "../places";
import { defaultTravellers, describeTravellers, travellerParams } from "../travellers";
import { DateField } from "./DateField";
import { HotelSearchForm } from "./HotelSearchForm";
import { PlaceSheet } from "./PlaceSheet";
import { SearchField } from "./SearchField";
import { TravellersSheet } from "./TravellersSheet";

const tabs = [
  { key: "hotels", label: "Hotels", icon: "bed" },
  { key: "packages", label: "Holiday Packages", icon: "bag" },
] as const;

// Same rule as the web panel: packages need three days' notice.
const PACKAGE_NOTICE_DAYS = 3;

export function SearchCard() {
  const [tab, setTab] = useState<"hotels" | "packages">("hotels");
  const [initialSearch] = useState(defaultHotelSearch);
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
        <PackageSearch />
      </View>
    </View>
  );
}

function PackageSearch() {
  const [from, setFrom] = useState<Place>(popularPlaces.chandigarh);
  const [to, setTo] = useState<Place>(popularPlaces.dalhousie);
  const [chosenDate, setDate] = useState(startOfToday);
  const [travellers, setTravellers] = useState(defaultTravellers);
  const [sheet, setSheet] = useState<"from" | "to" | "travellers" | null>(null);

  const earliest = addDays(startOfToday(), PACKAGE_NOTICE_DAYS);
  const date = latest(chosenDate, earliest);

  const onSearch = () =>
    router.push({
      pathname: "/packages",
      params: {
        from: from.name,
        fromCityId: from.id ?? "",
        to: to.name,
        toCityId: to.id ?? "",
        date: toIsoDay(date),
        ...travellerParams(travellers),
      },
    });

  return (
    <>
      <View style={styles.row}>
        <SearchField icon="pin" label="From" value={from.name} onPress={() => setSheet("from")} />
        <SearchField icon="pin" label="To" value={to.name} onPress={() => setSheet("to")} />
      </View>
      {/* The API takes only a departure date: each package has a fixed length. */}
      <DateField label="Departure" value={date} minimumDate={earliest} onChange={setDate} />
      <SearchField
        icon="people"
        label="Travellers"
        value={describeTravellers(travellers)}
        onPress={() => setSheet("travellers")}
      />
      <Button label="Search Packages" icon="search" onPress={onSearch} />
      {sheet === "from" || sheet === "to" ? (
        <PlaceSheet
          title={sheet === "from" ? "From" : "To"}
          source="packages"
          onSelect={sheet === "from" ? setFrom : setTo}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "travellers" ? (
        <TravellersSheet
          kind="packages"
          value={travellers}
          onChange={setTravellers}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </>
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
  row: { flexDirection: "row", gap: 10 },
});

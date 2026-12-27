import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { noFilters, priceBands, propertyTypes, type HotelFilters } from "../hotel-results";
import { OptionRow } from "./OptionRow";

const STARS = [3, 4, 5];

type FiltersSheetProps = {
  filters: HotelFilters;
  onChange: (filters: HotelFilters) => void;
  /** Label for the button that closes the sheet, e.g. "Show 4 properties". */
  showLabel: string;
  loading: boolean;
  onClose: () => void;
};

/** Results behind the sheet update as options are tapped. */
export function FiltersSheet({ filters, onChange, showLabel, loading, onClose }: FiltersSheetProps) {
  const { price, type, stars } = filters;
  return (
    <BottomSheet title="Filters" onClose={onClose}>
      <ScrollView style={styles.body}>
        <Group title="Price per night">
          {priceBands.map((band) => (
            <OptionRow
              key={band.label}
              role="radio"
              label={band.label}
              selected={band === price}
              onPress={() => onChange({ ...filters, price: band === price ? null : band })}
            />
          ))}
        </Group>
        <Group title="Star category">
          {STARS.map((star) => (
            <OptionRow
              key={star}
              role="checkbox"
              label={`${star} star`}
              selected={stars.includes(star)}
              onPress={() =>
                onChange({
                  ...filters,
                  stars: stars.includes(star) ? stars.filter((old) => old !== star) : [...stars, star].sort(),
                })
              }
            />
          ))}
        </Group>
        <Group title="Property type">
          {propertyTypes.map(({ value, label }) => (
            <OptionRow
              key={value}
              role="radio"
              label={label}
              selected={value === type}
              onPress={() => onChange({ ...filters, type: value === type ? null : value })}
            />
          ))}
        </Group>
      </ScrollView>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button label="Clear all" variant="outline" onPress={() => onChange(noFilters)} />
        </View>
        <View style={styles.action}>
          <Button label={showLabel} loading={loading} onPress={onClose} />
        </View>
      </View>
    </BottomSheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0, flexShrink: 1 },
  group: { marginBottom: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { marginBottom: 4, fontFamily: fonts.extrabold, fontSize: 16, color: colors.text },
  actions: { flexDirection: "row", gap: 10, marginTop: 8 },
  action: { flexGrow: 1 },
});

import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/Button";

import { addDays, startOfToday } from "../dates";
import { validStay, type HotelSearch } from "../hotel-search";
import { describeTravellers } from "../travellers";
import { DateField } from "./DateField";
import { PlaceSheet } from "./PlaceSheet";
import { SearchField } from "./SearchField";
import { TravellersSheet } from "./TravellersSheet";

type HotelSearchFormProps = {
  initial: HotelSearch;
  onSearch: (search: HotelSearch) => void;
  /** Leaves out the destination, to change only the dates and guests. */
  stayOnly?: boolean;
};

export function HotelSearchForm({ initial, onSearch, stayOnly = false }: HotelSearchFormProps) {
  const [place, setPlace] = useState(initial.place);
  const [dates, setDates] = useState({ checkIn: initial.checkIn, checkOut: initial.checkOut });
  const [travellers, setTravellers] = useState(initial.travellers);
  const [sheet, setSheet] = useState<"place" | "travellers" | null>(null);

  // The app can stay open past midnight, so never offer a day that has gone.
  const { checkIn, checkOut } = validStay(dates.checkIn, dates.checkOut);

  return (
    <View style={styles.form}>
      {stayOnly ? null : (
        <SearchField icon="pin" label="Destination" value={place.name} onPress={() => setSheet("place")} />
      )}
      <View style={styles.row}>
        <DateField
          label="Check-in"
          value={checkIn}
          minimumDate={startOfToday()}
          onChange={(date) => setDates(validStay(date, checkOut))}
        />
        <DateField
          label="Check-out"
          value={checkOut}
          minimumDate={addDays(checkIn, 1)}
          onChange={(date) => setDates({ checkIn, checkOut: date })}
        />
      </View>
      <SearchField
        icon="people"
        label="Travellers"
        value={describeTravellers(travellers)}
        onPress={() => setSheet("travellers")}
      />
      <Button
        label={stayOnly ? "Update" : "Search Hotels"}
        icon={stayOnly ? undefined : "search"}
        onPress={() => onSearch({ place, checkIn, checkOut, travellers })}
      />
      {sheet === "place" ? (
        <PlaceSheet title="Destination" source="hotels" onSelect={setPlace} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === "travellers" ? (
        <TravellersSheet
          kind="hotels"
          value={travellers}
          onChange={setTravellers}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
});

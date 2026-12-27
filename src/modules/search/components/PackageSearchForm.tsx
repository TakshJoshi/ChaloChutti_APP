import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/Button";

import { latest } from "../dates";
import { earliestDeparture, type PackageSearch } from "../package-search";
import { popularPlaces } from "../places";
import { describeTravellers } from "../travellers";
import { DateField } from "./DateField";
import { PlaceSheet } from "./PlaceSheet";
import { SearchField } from "./SearchField";
import { TravellersSheet } from "./TravellersSheet";

type PackageSearchFormProps = {
  initial: PackageSearch;
  /** Hides the cities, for changing the date or travellers of one package. */
  tripOnly?: boolean;
  onSearch: (search: PackageSearch) => void;
};

export function PackageSearchForm({ initial, tripOnly, onSearch }: PackageSearchFormProps) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to ?? popularPlaces.dalhousie);
  const [chosenDate, setDate] = useState(initial.date);
  const [travellers, setTravellers] = useState(initial.travellers);
  const [sheet, setSheet] = useState<"from" | "to" | "travellers" | null>(null);

  const earliest = earliestDeparture();
  const date = latest(chosenDate, earliest);

  return (
    <View style={styles.form}>
      {tripOnly ? null : (
        <View style={styles.row}>
          <SearchField icon="pin" label="From" value={from.name} onPress={() => setSheet("from")} />
          <SearchField icon="pin" label="To" value={to.name} onPress={() => setSheet("to")} />
        </View>
      )}
      {/* The API takes only a departure date: each package has a fixed length. */}
      <DateField label="Departure" value={date} minimumDate={earliest} onChange={setDate} />
      <SearchField
        icon="people"
        label="Travellers"
        value={describeTravellers(travellers)}
        onPress={() => setSheet("travellers")}
      />
      <Button
        label={tripOnly ? "Update" : "Search Packages"}
        icon={tripOnly ? undefined : "search"}
        onPress={() => onSearch({ from, to: tripOnly ? initial.to : to, date, travellers })}
      />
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
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
});

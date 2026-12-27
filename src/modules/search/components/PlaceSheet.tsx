import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";

import { Icon } from "@/components/Icon";
import { BottomSheet } from "@/components/BottomSheet";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { popularPlaces, suggestPlaces, type Place, type PlaceSource } from "../places";

type PlaceSheetProps = {
  title: string;
  source: PlaceSource;
  onSelect: (place: Place) => void;
  onClose: () => void;
};

export function PlaceSheet({ title, source, onSelect, onClose }: PlaceSheetProps) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const searching = query.length >= 2;
  const { data, error, isFetching } = useQuery({
    queryKey: ["places", source, query],
    queryFn: ({ signal }) => suggestPlaces(source, query, signal),
    enabled: searching,
  });
  const places = searching ? (data ?? []) : Object.values(popularPlaces);

  return (
    <BottomSheet title={title} onClose={onClose}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder={source === "hotels" ? "City, area or hotel" : "City"}
        placeholderTextColor={colors.muted}
        accessibilityLabel={`Search ${title.toLowerCase()}`}
        autoCorrect={false}
      />
      <ScrollView keyboardShouldPersistTaps="handled">
        {isFetching ? <ActivityIndicator style={styles.message} color={colors.action} /> : null}
        {places.map((place, index) => {
          const icon = place.type === "HOTEL" ? "building" : "pin";
          return (
            <Pressable
              key={`${place.type}-${place.id}-${place.name}-${index}`}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              onPress={() => {
                onSelect(place);
                onClose();
              }}
            >
              <Icon name={icon} size={18} color={colors.accent} />
              <Text style={styles.name}>{place.name}</Text>
            </Pressable>
          );
        })}
        {searching && !isFetching && places.length === 0 ? (
          <Text style={[styles.name, styles.message]}>
            {error ? error.message : `No places found for “${query}”.`}
          </Text>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.field,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pressed: { opacity: 0.6 },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  message: { marginVertical: 16 },
});

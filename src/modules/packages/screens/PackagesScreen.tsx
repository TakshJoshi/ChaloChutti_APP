import { useLocalSearchParams } from "expo-router";
import { StyleSheet, Text } from "react-native";

import { Screen } from "@/components/Screen";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type Params = { from?: string; to?: string; date?: string; rooms?: string; adults?: string; children?: string };

export function PackagesScreen() {
  const { from, to, date, rooms, adults, children } = useLocalSearchParams<Params>();
  return (
    <Screen>
      <Text style={styles.title}>{to ? `Holidays in ${to}` : "Holiday packages"}</Text>
      {from && date ? (
        <Text style={styles.body}>
          From {from} on {date}
          {"\n"}Rooms: {rooms}, adults: {adults}, children: {children}
        </Text>
      ) : null}
      <Text style={styles.body}>Package results are coming soon.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.text },
  body: { marginTop: 8, fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.muted },
});

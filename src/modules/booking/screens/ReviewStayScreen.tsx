import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { formatWeekday } from "@/modules/search/dates";
import { count } from "@/modules/search/travellers";
import { fonts } from "@/theme/fonts";

import { BookingPage, bookingStyles, Box, PriceBox, Row, TripBox } from "../components/BookingPage";
import { useQuote } from "../use-quote";

export function ReviewStayScreen() {
  const quote = useQuote();
  const { choice, params } = quote;
  if (!choice || !params) return <BookingPage quote={quote}>{() => null}</BookingPage>;

  const { checkIn, checkOut, travellers } = choice;
  const guests = [
    count(travellers.adults, "adult"),
    travellers.childAges.length ? count(travellers.childAges.length, "child", "children") : "",
  ].filter(Boolean);

  return (
    <BookingPage
      quote={quote}
      action={{ label: "Add guest details", onPress: () => router.push({ pathname: "/guest-details", params }) }}
    >
      {(stay) => (
        <>
          <TripBox
            imageUrl={stay.imageUrl}
            name={stay.hotelName}
            place={stay.city}
            dates={[
              { label: "Check-in", date: formatWeekday(checkIn), time: stay.checkInTime },
              { label: "Check-out", date: formatWeekday(checkOut), time: stay.checkOutTime },
            ]}
            facts={[count(stay.nights, "night"), count(stay.rooms, "room"), ...guests].join(" · ")}
            notice={
              stay.rooms > travellers.rooms
                ? `Your group needs ${count(stay.rooms, "room")}. The price covers all of them.`
                : undefined
            }
          />

          <Box title={stay.roomName}>
            {stay.inclusions.map((item) => (
              <View key={item} style={styles.inclusion}>
                <Icon name="check" size={15} color="#065f46" />
                <Text style={styles.inclusionText}>{item}</Text>
              </View>
            ))}
          </Box>

          <Box title="Cancellation">
            {stay.cancellation.steps.map(({ when, charge }) => (
              <Row key={when} label={when} value={charge} />
            ))}
            {stay.cancellation.note ? <Text style={bookingStyles.text}>{stay.cancellation.note}</Text> : null}
          </Box>

          <PriceBox lines={stay.lines} total={stay.total} />
        </>
      )}
    </BookingPage>
  );
}

const styles = StyleSheet.create({
  inclusion: { flexDirection: "row", alignItems: "center", gap: 8 },
  inclusionText: { flex: 1, fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: "#065f46" },
});

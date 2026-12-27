import { router } from "expo-router";
import { Text } from "react-native";

import { formatPrice } from "@/lib/format-price";
import { addDays, formatWeekday } from "@/modules/search/dates";
import { count, describeTravellers } from "@/modules/search/travellers";

import { BookingPage, bookingStyles, Box, PriceBox, Row, TripBox } from "../components/BookingPage";
import { usePackageQuote } from "../use-quote";

export function ReviewPackageScreen() {
  const quote = usePackageQuote();
  const { choice, params } = quote;
  if (!choice || !params) return <BookingPage quote={quote}>{() => null}</BookingPage>;

  return (
    <BookingPage
      quote={quote}
      action={{ label: "Add guest details", onPress: () => router.push({ pathname: "/guest-details", params }) }}
    >
      {({ trip, cancellation, payLater, lines, total }) => (
        <>
          <TripBox
            imageUrl={trip.images[0] ?? ""}
            name={trip.name}
            place={trip.places.join(" → ")}
            dates={[
              { label: "Departure", date: formatWeekday(choice.date) },
              { label: "Return", date: formatWeekday(addDays(choice.date, trip.days - 1)) },
            ]}
            facts={`${count(trip.nights, "night")} · ${describeTravellers(choice.travellers)}`}
          />
          <Box title="What's included">
            {trip.itinerary.flatMap((day) =>
              day.items
                .filter(({ kind, imageUrl, facts }) => kind !== "hotel" || imageUrl || facts.includes("night"))
                .map((item) => (
                  <Row key={`${day.number}-${item.key}`} label={item.title} value={`Day ${day.number}`} />
                )),
            )}
          </Box>
          <Box title="Cancellation">
            {cancellation.steps.map(({ when, charge }) => (
              <Row key={when} label={when} value={charge} />
            ))}
            {cancellation.notes.map((note) => (
              <Text key={note} style={bookingStyles.text}>
                {note}
              </Text>
            ))}
          </Box>
          {payLater ? (
            <Box title="Ways to pay">
              <Row label="Pay in full" value={formatPrice(total)} />
              <Row label="Or pay now to book" value={formatPrice(payLater.now)} />
              <Row label={`and the rest by ${payLater.dueDate}`} value={formatPrice(payLater.later)} />
              <Text style={bookingStyles.text}>
                If the rest isn&apos;t paid by then, the trip is cancelled and the amount already paid is lost.
              </Text>
            </Box>
          ) : null}
          <PriceBox lines={lines} total={total} />
        </>
      )}
    </BookingPage>
  );
}

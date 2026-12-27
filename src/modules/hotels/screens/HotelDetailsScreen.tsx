import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { Box, detailsStyles, DetailsFrame, PhotoHeader } from "@/components/DetailsParts";
import { Icon } from "@/components/Icon";
import { formatPrice } from "@/lib/format-price";
import { useSession } from "@/modules/auth/use-session";
import { bookingParams } from "@/modules/booking/quote";
import type { Listing } from "@/modules/home/listings";
import { HotelSearchForm } from "@/modules/search/components/HotelSearchForm";
import { formatShortDay, toIsoDay } from "@/modules/search/dates";
import {
  defaultHotelSearch,
  hotelSearchParams,
  nightsBetween,
  readHotelSearch,
  type HotelSearch,
  type HotelSearchParams,
} from "@/modules/search/hotel-search";
import { count, travellerParams } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { HotelReviews } from "../components/HotelReviews";
import { PhotoGallery } from "../components/PhotoGallery";
import { RoomCard } from "../components/RoomCard";
import { getHotelDetails, getReviewSummary, type HotelDetails, type RatePlan, type Room } from "../hotel-details";

const sections = ["Overview", "Rooms", "Policies", "Reviews"] as const;
type SectionName = (typeof sections)[number];

const AMENITIES_SHOWN = 6;

export function HotelDetailsScreen() {
  const { isSignedIn, isPartner } = useSession();
  const params = useLocalSearchParams<HotelSearchParams & { name?: string }>();
  const hotelId = params.hotelId ?? "";
  const search = readHotelSearch({ ...params, value: params.value || params.name || "Hotel" }) ?? defaultHotelSearch();

  const query = useQuery({
    // Travel partners get their own prices, so guest prices can't be reused after sign-in.
    queryKey: ["hotel-details", hotelId, isSignedIn, isPartner, hotelSearchParams(search)],
    queryFn: ({ signal }) => getHotelDetails(hotelId, search, signal),
    enabled: !!hotelId,
  });

  return (
    <DetailsFrame what="this hotel" query={query} known={!!hotelId}>
      {query.data ? <Details hotel={query.data} search={search} /> : null}
    </DetailsFrame>
  );
}

function Details({ hotel, search }: { hotel: HotelDetails; search: HotelSearch }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const tops = useRef<Partial<Record<SectionName, number>>>({});
  const [gallery, setGallery] = useState<{ title: string; images: string[] } | null>(null);
  const [editing, setEditing] = useState(false);
  const [allAmenities, setAllAmenities] = useState(false);

  const { data: rating } = useQuery({
    queryKey: ["hotel-review-summary", hotel.id],
    queryFn: ({ signal }) => getReviewSummary(hotel.id, signal),
  });

  const { checkIn, checkOut, travellers } = search;
  const nights = nightsBetween(checkIn, checkOut);
  const cheapest = hotel.rooms[0]?.plans[0];
  const amenities = allAmenities ? hotel.amenities : hotel.amenities.slice(0, AMENITIES_SHOWN);

  const jump = (name: SectionName) => scroll.current?.scrollTo({ y: (tops.current[name] ?? 0) - 12, animated: true });
  const saveTop = (name: SectionName, event: LayoutChangeEvent) => {
    tops.current[name] = event.nativeEvent.layout.y;
  };

  const reserve = (room: Room, plan: RatePlan) =>
    router.push({
      pathname: "/review-stay",
      params: bookingParams({ hotelId: hotel.id, roomId: room.id, ratePlanId: plan.id, checkIn, checkOut, travellers }),
    });

  const listing: Listing = {
    key: `hotel:${hotel.id}`,
    kind: "hotel",
    title: hotel.name,
    place: hotel.city,
    imageUrl: hotel.images[0] ?? "",
    // A price for several rooms would look wrong on a saved card.
    price: cheapest?.rooms === 1 ? cheapest.price : null,
    badge: rating ? rating.rating.toFixed(1) : hotel.stars ? `${hotel.stars}-star` : null,
    badgeHasStar: true,
  };

  return (
    <>
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        <PhotoHeader
          images={hotel.images}
          listing={listing}
          onOpen={() => setGallery({ title: hotel.name, images: hotel.images })}
        />

        <View style={[styles.box, styles.summary]}>
          <Text style={styles.name} accessibilityRole="header">
            {hotel.name}
          </Text>
          {hotel.stars ? (
            <View style={styles.stars} accessible accessibilityLabel={`${hotel.stars} star`}>
              {Array.from({ length: hotel.stars }, (_, index) => (
                <Icon key={index} name="star" size={15} color="#925200" filled />
              ))}
            </View>
          ) : null}
          {rating ? (
            <Pressable style={styles.rating} onPress={() => jump("Reviews")} accessibilityRole="button">
              <Text style={styles.ratingValue}>{rating.rating.toFixed(1)}</Text>
              <Text style={styles.ratingText}>
                {[rating.label, count(rating.count, "rating")].filter(Boolean).join(" · ")}
              </Text>
            </Pressable>
          ) : null}
          <View style={styles.address}>
            <Icon name="pin" size={18} color={colors.accent} />
            <Text style={styles.addressText}>{hotel.address || hotel.city}</Text>
          </View>
          <Pressable
            style={styles.stay}
            onPress={() => setEditing(true)}
            accessibilityRole="button"
            accessibilityLabel="Change dates and guests"
          >
            <View style={styles.stayText}>
              <Text style={styles.stayValue}>
                {formatShortDay(checkIn)} – {formatShortDay(checkOut)} · {count(nights, "night")}
              </Text>
              <Text style={styles.text}>
                {count(travellers.rooms, "room")} · {count(travellers.adults + travellers.childAges.length, "guest")}
              </Text>
            </View>
            <Text style={styles.link}>Change</Text>
          </Pressable>
        </View>

        <View style={styles.tabs}>
          {sections.map((name) => (
            <Pressable key={name} style={styles.tab} onPress={() => jump(name)} accessibilityRole="button">
              <Text style={styles.tabText}>{name}</Text>
            </Pressable>
          ))}
        </View>

        <Box title="Property overview" onLayout={(event) => saveTop("Overview", event)}>
          <Text style={styles.text}>{hotel.description || `Hotel in ${hotel.city}.`}</Text>
          {amenities.length ? (
            <>
              <Text style={styles.subheading}>Amenities</Text>
              <View style={styles.amenities}>
                {amenities.map((item) => (
                  <View key={item} style={styles.amenity}>
                    <Icon name="check" size={15} color={colors.navy} />
                    <Text style={styles.amenityText}>{item}</Text>
                  </View>
                ))}
              </View>
              {hotel.amenities.length > AMENITIES_SHOWN ? (
                <Pressable
                  style={styles.more}
                  onPress={() => setAllAmenities(!allAmenities)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: allAmenities }}
                >
                  <Text style={styles.link}>
                    {allAmenities ? "Show fewer amenities" : `Show all ${hotel.amenities.length} amenities`}
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
        </Box>

        <View style={styles.rooms} onLayout={(event) => saveTop("Rooms", event)}>
          <Text style={styles.roomsTitle} accessibilityRole="header">
            Choose your room
          </Text>
          {hotel.rooms.map((room, index) => (
            <RoomCard
              key={room.id}
              room={room}
              nights={nights}
              bestValue={index === 0 && hotel.rooms.length > 1}
              onOpenPhotos={() => setGallery({ title: room.name, images: room.images })}
              onReserve={(plan) => reserve(room, plan)}
            />
          ))}
          {hotel.rooms.length ? null : (
            <View style={[styles.box, styles.noRooms]}>
              <Text style={styles.heading}>No rooms for this stay</Text>
              <Text style={styles.text}>Try other dates or fewer guests.</Text>
              <Button label="Change dates or guests" variant="outline" onPress={() => setEditing(true)} />
            </View>
          )}
        </View>

        <Box title="Property rules & policies" onLayout={(event) => saveTop("Policies", event)}>
          {hotel.checkInTime || hotel.checkOutTime ? (
            <View style={styles.times}>
              {[
                ["Check-in", hotel.checkInTime],
                ["Check-out", hotel.checkOutTime],
              ].map(([label, time]) => (
                <View key={label} style={styles.time}>
                  <Text style={styles.text}>{label}</Text>
                  <Text style={styles.timeValue}>{time || "Ask the hotel"}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {hotel.policies.map(({ title, lines }) => (
            <View key={title} style={styles.policy}>
              <Text style={styles.subheading}>{title}</Text>
              {lines.map((line) => (
                <Text key={line} style={styles.text}>
                  {line}
                </Text>
              ))}
            </View>
          ))}
        </Box>

        <Box title="Guest reviews" onLayout={(event) => saveTop("Reviews", event)}>
          <HotelReviews hotelId={hotel.id} summary={rating} />
        </Box>
      </ScrollView>

      {cheapest ? (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
          <View style={styles.from}>
            <Text style={styles.text}>
              From <Text style={styles.fromPrice}>{formatPrice(cheapest.price)}</Text> / night
            </Text>
            <Text style={styles.text}>
              {cheapest.rooms > 1 ? `for ${cheapest.rooms} rooms, ` : ""}plus taxes & fees
            </Text>
          </View>
          <Button label="See rooms" onPress={() => jump("Rooms")} />
        </View>
      ) : null}

      {gallery ? <PhotoGallery {...gallery} onClose={() => setGallery(null)} /> : null}
      {editing ? (
        <BottomSheet title="Dates and guests" onClose={() => setEditing(false)}>
          <HotelSearchForm
            initial={search}
            stayOnly
            onSearch={(next) => {
              setEditing(false);
              router.setParams({
                checkIn: toIsoDay(next.checkIn),
                checkOut: toIsoDay(next.checkOut),
                ...travellerParams(next.travellers),
              });
            }}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}

const styles = {
  ...detailsStyles,
  ...StyleSheet.create({
    stars: { flexDirection: "row", gap: 2 },
    rating: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
    ratingValue: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 8,
      overflow: "hidden",
      backgroundColor: "#0b65b5",
      fontFamily: fonts.extrabold,
      fontSize: 17,
      color: "#ffffff",
    },
    ratingText: { flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.navy },
    address: { flexDirection: "row", gap: 8 },
    addressText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.text },
    amenities: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    amenity: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: colors.canvas,
    },
    amenityText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
    rooms: { gap: 12, paddingHorizontal: 16 },
    roomsTitle: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 28, color: colors.text },
    noRooms: { marginHorizontal: 0 },
    times: { flexDirection: "row", gap: 8 },
    time: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: colors.canvas },
    timeValue: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 22, color: colors.text },
    policy: { gap: 2, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  }),
};

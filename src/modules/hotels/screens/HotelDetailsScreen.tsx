import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { useSession } from "@/modules/auth/use-session";
import type { Listing } from "@/modules/home/listings";
import { toggleSaved, useSavedListings } from "@/modules/saved/saved-listings";
import { HotelSearchForm } from "@/modules/search/components/HotelSearchForm";
import { formatShortDay, toIsoDay } from "@/modules/search/dates";
import {
  defaultHotelSearch,
  hotelSearchParams,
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

const PHOTO_HEIGHT = 290;
const AMENITIES_SHOWN = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

export function HotelDetailsScreen() {
  const insets = useSafeAreaInsets();
  const { isSignedIn, isPartner } = useSession();
  const params = useLocalSearchParams<HotelSearchParams & { name?: string }>();
  const hotelId = params.hotelId ?? "";
  const search = readHotelSearch({ ...params, value: params.value || params.name || "Hotel" }) ?? defaultHotelSearch();

  // White clock and battery on the dark strip, only while this screen is on top.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  const { data, error, isFetching, refetch } = useQuery({
    // Travel partners get their own prices, so guest prices can't be reused after sign-in.
    queryKey: ["hotel-details", hotelId, isSignedIn, isPartner, hotelSearchParams(search)],
    queryFn: ({ signal }) => getHotelDetails(hotelId, search, signal),
    enabled: !!hotelId,
  });

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.page}>
        {data ? (
          <Details hotel={data} search={search} />
        ) : (
          <>
            <View style={styles.plainHeader}>
              <BackButton />
            </View>
            {hotelId && !error ? (
              <ActivityIndicator style={styles.loading} size="large" color={colors.action} />
            ) : (
              <View style={[styles.box, styles.message]}>
                <Text style={styles.heading}>Could not load this hotel</Text>
                <Text style={styles.text}>{error?.message ?? "This hotel is no longer available."}</Text>
                {hotelId ? (
                  <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} />
                ) : null}
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}

function BackButton() {
  return (
    <Pressable
      style={styles.back}
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <View style={styles.flipped}>
        <Icon name="arrow" size={20} color="#ffffff" />
      </View>
    </Pressable>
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
  // Rounded, because a day is 23 or 25 hours long when clocks change.
  const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / DAY_MS);
  const cheapest = hotel.rooms[0]?.plans[0];
  const amenities = allAmenities ? hotel.amenities : hotel.amenities.slice(0, AMENITIES_SHOWN);

  const jump = (name: SectionName) => scroll.current?.scrollTo({ y: (tops.current[name] ?? 0) - 12, animated: true });
  const saveTop = (name: SectionName, event: LayoutChangeEvent) => {
    tops.current[name] = event.nativeEvent.layout.y;
  };

  // The guest details step comes between these two once it is built.
  const reserve = (room: Room, plan: RatePlan) =>
    router.push({
      pathname: "/payment",
      params: {
        hotelId: hotel.id,
        roomId: room.id,
        ratePlanId: plan.id,
        checkIn: toIsoDay(checkIn),
        checkOut: toIsoDay(checkOut),
        ...travellerParams(travellers),
      },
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
        <View>
          <Photos images={hotel.images} onOpen={() => setGallery({ title: hotel.name, images: hotel.images })} />
          <View style={styles.photoBar} pointerEvents="box-none">
            <BackButton />
            <SaveButton listing={listing} />
          </View>
        </View>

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

function Photos({ images, onOpen }: { images: string[]; onOpen: () => void }) {
  const { width } = useWindowDimensions();
  if (!images.length) {
    return (
      <View style={[styles.photo, styles.noPhoto]}>
        <Icon name="pin" size={28} color="#ffffff" />
      </View>
    );
  }
  return (
    <View style={styles.photo}>
      <FlatList
        horizontal
        pagingEnabled
        data={images}
        keyExtractor={(url) => url}
        initialNumToRender={1}
        windowSize={3}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => <Photo uri={item} style={{ width, height: PHOTO_HEIGHT }} />}
      />
      <Pressable style={styles.viewPhotos} onPress={onOpen} accessibilityRole="button">
        <Text style={styles.onPhotoText}>View {count(images.length, "photo")}</Text>
      </Pressable>
    </View>
  );
}

function SaveButton({ listing }: { listing: Listing }) {
  const isSaved = useSavedListings().some((item) => item.key === listing.key);
  return (
    <Pressable
      style={styles.save}
      onPress={() => toggleSaved(listing)}
      accessibilityRole="button"
      accessibilityLabel={`${isSaved ? "Remove" : "Save"} ${listing.title}`}
      accessibilityState={{ selected: isSaved }}
    >
      <Icon name="heart" size={17} color="#ffffff" filled={isSaved} />
      <Text style={styles.onPhotoText}>{isSaved ? "Saved" : "Save"}</Text>
    </Pressable>
  );
}

type BoxProps = { title: string; onLayout: (event: LayoutChangeEvent) => void; children: ReactNode };

function Box({ title, onLayout, children }: BoxProps) {
  return (
    <View style={styles.box} onLayout={onLayout}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  page: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: 16, paddingBottom: 24 },
  plainHeader: { padding: 12, backgroundColor: colors.navy },
  loading: { marginTop: 80 },
  message: { marginTop: 16 },
  photo: { height: PHOTO_HEIGHT, backgroundColor: "#17466b" },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  photoBar: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  flipped: { transform: [{ rotate: "180deg" }] },
  save: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  viewPhotos: {
    position: "absolute",
    right: 12,
    bottom: 40,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  onPhotoText: { fontFamily: fonts.extrabold, fontSize: 14, color: "#ffffff" },
  box: {
    marginHorizontal: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  // Overlaps the bottom of the photo.
  summary: { marginTop: -44, borderRadius: 24, padding: 20 },
  name: { fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6, color: colors.text },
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
  stay: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#b6d0e9",
    borderRadius: 12,
  },
  stayText: { flex: 1 },
  stayValue: { fontFamily: fonts.extrabold, fontSize: 14, lineHeight: 21, color: colors.navy },
  link: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.accent },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  tab: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center" },
  tabText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.navy },
  heading: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 25, color: colors.text },
  subheading: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 22, color: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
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
  more: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  rooms: { gap: 12, paddingHorizontal: 16 },
  roomsTitle: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 28, color: colors.text },
  noRooms: { marginHorizontal: 0 },
  times: { flexDirection: "row", gap: 8 },
  time: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: colors.canvas },
  timeValue: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 22, color: colors.text },
  policy: { gap: 2, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  from: { flexShrink: 1 },
  fromPrice: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },
});

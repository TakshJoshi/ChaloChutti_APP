import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { DetailsFrame, detailsStyles, PhotoButtons } from "@/components/DetailsParts";
import { Icon } from "@/components/Icon";
import { formatPrice } from "@/lib/format-price";
import { useSession } from "@/modules/auth/use-session";
import { packageChoiceParams, readPackageChoice, type PackageChoice, type PackageChoiceParams } from "@/modules/booking/package-quote";
import { PhotoGallery } from "@/modules/hotels/components/PhotoGallery";
import { PackageSearchForm } from "@/modules/search/components/PackageSearchForm";
import { addDays, formatWeekday } from "@/modules/search/dates";
import { packageSearchParams } from "@/modules/search/package-search";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { ActivitySheet, CarPicture, CarSheet, HotelSheet } from "../components/ChangeSheets";
import { ItineraryBar } from "../components/ItineraryBar";
import { ActivityRow, AddToDay, DayHeader, DayText, HotelRow, MealNote, StayNote, TransferRow } from "../components/TripCards";
import { TripCollage, type Tile } from "../components/TripCollage";
import { changePackage, type Change } from "../customise";
import { getPackageDetails, noHotelMessage, type HotelItem, type PackageDetails, type TripDay, type TripItem } from "../package-details";
import type { Stop } from "../package-results";

type ViewName = "plan" | "hotels" | "car" | "activities";
type Sheet = { kind: "hotel"; item: HotelItem } | { kind: "car" } | { kind: "activity"; day: TripDay } | { kind: "search" };

export function PackageDetailsScreen() {
  const { isSignedIn, isPartner } = useSession();
  const choice = readPackageChoice(useLocalSearchParams<PackageChoiceParams>());
  // Travel partners get their own prices, so guest prices can't be reused after sign-in.
  const keyOf = (of: PackageChoice | null) => ["package-details", isSignedIn, isPartner, of && packageChoiceParams(of)];
  const query = useQuery({
    queryKey: keyOf(choice),
    queryFn: ({ signal }) => getPackageDetails(choice!.packageId, choice!, choice!.instanceId, signal),
    enabled: !!choice,
  });
  return (
    <DetailsFrame what="this package" query={query} known={!!choice}>
      {query.data && choice ? <Details trip={query.data} choice={choice} keyOf={keyOf} /> : null}
    </DetailsFrame>
  );
}

type DetailsProps = { trip: PackageDetails; choice: PackageChoice; keyOf: (choice: PackageChoice) => unknown[] };

function Details({ trip, choice, keyOf }: DetailsProps) {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [view, setView] = useState<ViewName>("plan");
  const [activeDay, setActiveDay] = useState(0);
  const [gallery, setGallery] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [notice, setNotice] = useState("");
  const scroll = useRef<ScrollViewInstance>(null);
  // Where things are on the page, for jumping to a day and noticing which one is in view.
  const places = useRef({ bar: 0, barHeight: 0, body: 0, days: [] as number[] });

  const { date, travellers } = choice;
  const { itinerary, daysWithoutHotel, car } = trip;
  const guests = count(travellers.adults + travellers.childAges.length, "guest");
  const available = !daysWithoutHotel.length;
  const items = itinerary.flatMap((day) => day.items);
  const activities = items.filter((item) => item.kind === "activity");
  const stays = items.filter((item): item is HotelItem => item.kind === "hotel" && !item.continues);
  const dateOf = (day: TripDay) => formatWeekday(addDays(date, day.number - 1));
  const { tiles, photos } = tripPhotos(trip, stays, activities);

  const change = useMutation({
    mutationFn: ({ change }: { change: Change; done: string }) => changePackage(trip, choice, change),
    onSuccess: (next, { done }) => {
      const difference = Math.round(next.total - trip.total);
      // The price of a package with a full hotel leaves that hotel out, so it says nothing.
      const price =
        available && difference ? ` The price went ${difference > 0 ? "up" : "down"} by ${formatPrice(Math.abs(difference))}.` : "";
      setNotice(done + price);
      setSheet(null);
      client.setQueryData(keyOf({ ...choice, instanceId: next.instanceId }), next);
      // The server keeps the same ID for later changes, so prices asked for before are out of date.
      client.removeQueries({ queryKey: ["quote", "package"] });
      router.setParams({ instanceId: next.instanceId ?? undefined });
    },
  });
  const openSheet = (next: Sheet) => {
    change.reset();
    setSheet(next);
  };

  const scrollTo = (y: number) => scroll.current?.scrollTo({ y, animated: true });
  const openDay = (index: number) => {
    const { body, barHeight, days } = places.current;
    scrollTo(body + (days[index] ?? 0) - barHeight);
  };
  const openView = (next: ViewName) => {
    setView(next);
    setActiveDay(0);
    scrollTo(places.current.bar);
  };
  const noticeDay = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (view !== "plan") return;
    const { body, barHeight, days } = places.current;
    const top = nativeEvent.contentOffset.y + barHeight - body + 40;
    setActiveDay(Math.max(0, days.findLastIndex((y) => y <= top)));
  };

  const renderItem = (item: TripItem) => {
    if (item.kind === "transfer") {
      const first = items.find(({ kind }) => kind === "transfer") === item;
      return (
        <TransferRow key={item.key} item={item} onChange={first && car ? () => openSheet({ kind: "car" }) : undefined} />
      );
    }
    if (item.kind === "hotel") {
      if (item.continues) return <StayNote key={item.key} text={`Your stay at ${item.title} continues`} />;
      return (
        <HotelRow
          key={item.key}
          item={item}
          onChange={item.dayId === null ? undefined : () => openSheet({ kind: "hotel", item })}
        />
      );
    }
    const pending = change.isPending ? change.variables.change : null;
    const removing = !!pending && "activityUpdate" in pending && !!pending.activityUpdate.removeActivityIds?.includes(item.id);
    return (
      <ActivityRow
        key={item.key}
        item={item}
        removing={removing}
        onRemove={() =>
          change.mutate({
            change: { dayId: item.dayId!, activityUpdate: { removeActivityIds: [item.id] } },
            done: `${item.title} was removed.`,
          })
        }
      />
    );
  };

  const sheetProps = {
    trip,
    search: choice,
    saving: change.isPending,
    error: change.error,
    onChange: (next: Change, done: string) => change.mutate({ change: next, done }),
    onClose: () => setSheet(null),
  };
  const views: { name: ViewName; label: string }[] = [
    { name: "plan", label: "Day plan" },
    ...(stays.length ? [{ name: "hotels" as const, label: count(stays.length, "Hotel") }] : []),
    ...(car ? [{ name: "car" as const, label: "Car" }] : []),
    ...(activities.length ? [{ name: "activities" as const, label: count(activities.length, "Activity", "Activities") }] : []),
  ];

  return (
    <>
      <ScrollView
        ref={scroll}
        style={styles.page}
        stickyHeaderIndices={[1]}
        onScroll={noticeDay}
        scrollEventThrottle={100}
        contentContainerStyle={[styles.content, !available && { paddingBottom: insets.bottom + 24 }]}
      >
        <View>
          <TripCollage tiles={tiles} total={photos.length} onOpen={() => setGallery(true)} />
          <PhotoButtons
            listing={{
              key: `package:${trip.id}`,
              kind: "package",
              title: trip.name,
              place: trip.places.join(", "),
              imageUrl: trip.images[0] ?? "",
              price: available ? trip.total / travellers.adults : null,
              badge: count(trip.nights, "night"),
              badgeHasStar: false,
            }}
          />
          <View style={styles.info}>
            <Text style={styles.length}>
              {trip.nights}N / {trip.days}D
            </Text>
            <Text style={styles.tripName} accessibilityRole="header">
              {trip.name}
            </Text>
            <Stops stops={trip.stops} />
            <Pressable
              style={styles.stay}
              onPress={() => openSheet({ kind: "search" })}
              accessibilityRole="button"
              accessibilityLabel="Change date and travellers"
            >
              <Icon name="calendar" size={20} color={colors.fieldIcon} />
              <Text style={[styles.stayValue, styles.flex]}>
                {formatWeekday(date)} – {formatWeekday(addDays(date, trip.days - 1))}
                <Text style={styles.text}>
                  {"  "}·  {count(travellers.rooms, "room")}, {guests}
                </Text>
              </Text>
              <Icon name="edit" size={18} color={colors.primary} />
            </Pressable>
            {choice.instanceId ? (
              <View style={styles.changed}>
                <Text style={[styles.text, styles.flex]}>You have changed this package.</Text>
                <Pressable
                  onPress={() => {
                    setNotice("Your changes were undone.");
                    router.setParams({ instanceId: undefined });
                  }}
                  hitSlop={12}
                  accessibilityRole="button"
                >
                  <Text style={styles.blue}>Undo all</Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {available ? null : (
            <View style={styles.warning}>
              <Text style={styles.subheading}>Not available on this date</Text>
              <Text style={styles.text}>{noHotelMessage(daysWithoutHotel)}</Text>
              <Button label="Change date or travellers" variant="outline" onPress={() => openSheet({ kind: "search" })} />
            </View>
          )}
          <View style={styles.itineraryTitle}>
            <Text style={styles.heading} accessibilityRole="header">
              Itinerary
            </Text>
            <Text style={styles.text}>What you do each day. Change what you like.</Text>
          </View>
        </View>

        <View
          onLayout={({ nativeEvent: { layout } }) => {
            places.current.bar = layout.y;
            places.current.barHeight = layout.height;
          }}
        >
          <ItineraryBar
            views={views}
            view={view}
            onView={openView}
            dates={view === "plan" ? itinerary.map((day) => addDays(date, day.number - 1)) : []}
            activeDay={activeDay}
            onDay={openDay}
          />
        </View>

        <View onLayout={({ nativeEvent: { layout } }) => (places.current.body = layout.y)}>
          {view === "plan"
            ? itinerary.map((day, index) => {
                const night = itinerary[index - 1]?.items.find((item): item is HotelItem => item.kind === "hotel" && !!item.chosen);
                const staysOn = day.items.some((item) => item.kind === "hotel" && item.key === night?.key);
                return (
                  <View
                    key={day.number}
                    style={styles.day}
                    onLayout={({ nativeEvent: { layout } }) => (places.current.days[index] = layout.y)}
                  >
                    <DayHeader day={day} date={dateOf(day)} />
                    {day.text ? <DayText text={day.text} /> : null}
                    {night && /breakfast/i.test(night.meals) ? <MealNote text={`Breakfast at ${night.title}`} /> : null}
                    {night && !staysOn ? <StayNote text={`Check out from ${night.title}`} /> : null}
                    {day.items.map(renderItem)}
                    {day.id === null ? null : (
                      <AddToDay city={day.city} onPress={() => openSheet({ kind: "activity", day })} />
                    )}
                  </View>
                );
              })
            : null}
          {view === "hotels" ? <View style={styles.listed}>{stays.map(renderItem)}</View> : null}
          {view === "activities" ? <View style={styles.listed}>{activities.map(renderItem)}</View> : null}
          {view === "car" && car ? (
            <View style={styles.listed}>
              <View style={styles.car}>
                <CarPicture />
                <View style={styles.flex}>
                  <Text style={styles.subheading}>{car.name}</Text>
                  <Text style={styles.text}>{["Private car", car.facts].filter(Boolean).join(" · ")}</Text>
                  <Pressable style={styles.carLink} onPress={() => openSheet({ kind: "car" })} accessibilityRole="button">
                    <Text style={styles.blue}>Change car</Text>
                  </Pressable>
                </View>
              </View>
              <Text style={[styles.heading, styles.inset]}>
                {activities.length ? `Sightseeing points: ${activities.length}` : "Your route"}
              </Text>
              {itinerary.map((day, index) => (
                <View key={day.number} style={styles.stop}>
                  <View style={styles.stopRail}>
                    <View style={styles.stopDot} />
                    {index === itinerary.length - 1 ? null : <View style={styles.stopLine} />}
                  </View>
                  <View style={styles.stopCity}>
                    <Text style={styles.subheading}>{day.city || `Day ${day.number}`}</Text>
                    <Text style={styles.text}>Day {day.number}</Text>
                  </View>
                  <View style={styles.stopPoints}>
                    {day.items
                      .filter((item) => item.kind !== "hotel")
                      .map((item) => (
                        <Text key={item.key} style={styles.text}>
                          {item.title}
                        </Text>
                      ))}
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {trip.policies.length ? (
            <View style={styles.policies}>
              <Text style={styles.heading} accessibilityRole="header">
                Policies
              </Text>
              {trip.policies.map(({ title, lines }) => (
                <View key={title}>
                  <Text style={styles.subheading}>{title}</Text>
                  {lines.map((line, index) => (
                    <Text key={index} style={styles.text}>
                      {line}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {notice || (change.error && !sheet) ? (
        <View style={[styles.notice, !!change.error && styles.noticeError]} accessibilityLiveRegion="polite">
          <Text style={[styles.noticeText, styles.flex]}>{change.error?.message ?? notice}</Text>
          <Pressable
            onPress={() => {
              setNotice("");
              change.reset();
            }}
            hitSlop={14}
            accessibilityRole="button"
            accessibilityLabel="Close message"
          >
            <Icon name="close" size={18} color="#ffffff" />
          </Pressable>
        </View>
      ) : null}
      {available ? (
        <View style={[styles.priceBar, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.flex}>
            <Text style={styles.priceText}>
              <Text style={styles.price}>{formatPrice(trip.total / travellers.adults)}</Text> / adult
            </Text>
            <Text style={styles.priceText}>
              Total {formatPrice(trip.total)} for {guests}
            </Text>
          </View>
          <Button
            label="Book now"
            disabled={change.isPending}
            onPress={() => router.push({ pathname: "/review-package", params: packageChoiceParams(choice) })}
          />
        </View>
      ) : null}

      {gallery ? <PhotoGallery title={trip.name} images={photos} onClose={() => setGallery(false)} /> : null}
      {sheet?.kind === "hotel" ? <HotelSheet item={sheet.item} {...sheetProps} /> : null}
      {sheet?.kind === "car" ? <CarSheet {...sheetProps} /> : null}
      {sheet?.kind === "activity" ? <ActivitySheet day={sheet.day} {...sheetProps} /> : null}
      {sheet?.kind === "search" ? (
        <BottomSheet title="Date and travellers" onClose={() => setSheet(null)}>
          <PackageSearchForm
            initial={choice}
            tripOnly
            onSearch={(next) => {
              setSheet(null);
              setNotice("");
              router.setParams(packageSearchParams(next));
            }}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}

const Stops = ({ stops }: { stops: Stop[] }) =>
  stops.length ? (
    <Text style={styles.stops}>{stops.map(({ name, nights }) => (nights ? `${nights}N ${name}` : name)).join("  •  ")}</Text>
  ) : null;

/** Packages often have a single photo of their own, so hotels and activities fill the rest. */
function tripPhotos(trip: PackageDetails, stays: HotelItem[], activities: TripItem[]) {
  const hotels = stays.flatMap((stay) => stay.photos.slice(0, 4));
  const sights = activities.flatMap(({ imageUrl }) => imageUrl || []);
  const photos = [...new Set([...trip.images, ...hotels, ...sights])];
  const [main, ...others] = trip.images;
  const tiles: Tile[] = [
    { uri: main ?? photos[0], label: undefined },
    { uri: hotels[0], label: "Hotels" },
    { uri: sights[0], label: "Activities" },
    { uri: others[0] ?? sights[1] ?? hotels[1] },
  ].filter(({ uri }, index, all) => uri && all.findIndex((tile) => tile.uri === uri) === index);
  return { photos, tiles };
}

const styles = {
  ...detailsStyles,
  ...StyleSheet.create({
    flex: { flex: 1 },
    page: { backgroundColor: colors.surface },
    content: { paddingBottom: 24 },
    info: { gap: 8, padding: 16 },
    length: {
      alignSelf: "flex-start",
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderWidth: 1.5,
      borderColor: colors.navy,
      borderRadius: 7,
      fontFamily: fonts.extrabold,
      fontSize: 13,
      color: colors.navy,
    },
    tripName: { fontFamily: fonts.extrabold, fontSize: 23, lineHeight: 30, letterSpacing: -0.4, color: colors.text },
    stops: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.muted },
    blue: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.primary },
    changed: { flexDirection: "row", alignItems: "center", gap: 12 },
    warning: {
      gap: 8,
      marginHorizontal: 16,
      marginBottom: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: "#fcd34d",
      borderRadius: 16,
      backgroundColor: "#fffbeb",
    },
    itineraryTitle: { paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 8, borderTopColor: colors.canvas },
    day: { borderBottomWidth: 8, borderBottomColor: colors.canvas },
    listed: { paddingTop: 16 },
    inset: { paddingHorizontal: 16, paddingVertical: 12 },
    car: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginHorizontal: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
    },
    carLink: { alignSelf: "flex-start", minHeight: 36, justifyContent: "center" },
    stop: { flexDirection: "row", gap: 12, paddingHorizontal: 16 },
    stopRail: { width: 12, alignItems: "center", paddingTop: 6 },
    stopDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.navy },
    stopLine: { flex: 1, width: 2, marginBottom: -6, backgroundColor: "#cbd5e1" },
    stopCity: { width: 96, paddingBottom: 20 },
    stopPoints: { flex: 1, gap: 4, paddingBottom: 20 },
    policies: { gap: 10, padding: 16 },
    notice: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: "#065f46",
    },
    noticeError: { backgroundColor: colors.error },
    noticeText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: "#ffffff" },
    priceBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingTop: 12,
      backgroundColor: "#0b1626",
    },
    price: { fontFamily: fonts.extrabold, fontSize: 21, color: "#ffffff" },
    priceText: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 20, color: "#cbd5e1" },
  }),
};

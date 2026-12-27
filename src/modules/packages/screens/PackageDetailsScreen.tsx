import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { Box, DetailsFrame, detailsStyles, PhotoHeader } from "@/components/DetailsParts";
import { Icon, type IconName } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { useSession } from "@/modules/auth/use-session";
import { PhotoGallery } from "@/modules/hotels/components/PhotoGallery";
import { PackageSearchForm } from "@/modules/search/components/PackageSearchForm";
import { addDays, formatWeekday } from "@/modules/search/dates";
import {
  packageSearchParams,
  readPackageSearch,
  type PackageSearch,
  type PackageSearchParams,
} from "@/modules/search/package-search";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { getPackageDetails, noHotelMessage, type PackageDetails, type TripDay, type TripItem } from "../package-details";

const views = ["Overview", "Itinerary", "Summary"] as const;
const kinds: Record<TripItem["kind"], { label: string; icon: IconName }> = {
  hotel: { label: "Hotel", icon: "bed" },
  transfer: { label: "Transfer", icon: "arrow" },
  activity: { label: "Activity", icon: "pin" },
};

export function PackageDetailsScreen() {
  const { isSignedIn, isPartner } = useSession();
  const params = useLocalSearchParams<PackageSearchParams & { packageId?: string }>();
  const packageId = params.packageId ?? "";
  const search = readPackageSearch(params);
  const query = useQuery({
    // Travel partners get their own prices, so guest prices can't be reused after sign-in.
    queryKey: ["package-details", packageId, isSignedIn, isPartner, packageSearchParams(search)],
    queryFn: ({ signal }) => getPackageDetails(packageId, search, signal),
    enabled: !!packageId,
  });
  return (
    <DetailsFrame what="this package" query={query} known={!!packageId}>
      {query.data ? <Details trip={query.data} search={search} /> : null}
    </DetailsFrame>
  );
}

function Details({ trip, search }: { trip: PackageDetails; search: PackageSearch }) {
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<(typeof views)[number]>("Overview");
  const [dayIndex, setDayIndex] = useState(0);
  const [gallery, setGallery] = useState(false);
  const [editing, setEditing] = useState(false);

  const { date, travellers } = search;
  const { itinerary, daysWithoutHotel } = trip;
  const guests = count(travellers.adults + travellers.childAges.length, "guest");
  const available = !daysWithoutHotel.length;
  const dateOf = (day: TripDay) => formatWeekday(addDays(date, day.number - 1));
  const openDay = (index: number) => {
    setDayIndex(index);
    setView("Itinerary");
  };

  return (
    <>
      <ScrollView contentContainerStyle={[styles.content, !available && { paddingBottom: insets.bottom + 24 }]}>
        <PhotoHeader
          images={trip.images}
          onOpen={() => setGallery(true)}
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
        <View style={[styles.box, styles.summary]}>
          <Text style={styles.eyebrow}>HOLIDAY PACKAGE</Text>
          <Text style={styles.name} accessibilityRole="header">
            {trip.name}
          </Text>
          <Text style={styles.length}>
            {count(trip.nights, "night")} / {count(trip.days, "day")}
          </Text>
          {trip.places.length ? <Text style={styles.text}>{trip.places.join(" → ")}</Text> : null}
          <Pressable
            style={styles.stay}
            onPress={() => setEditing(true)}
            accessibilityRole="button"
            accessibilityLabel="Change date and travellers"
          >
            <View style={styles.stayText}>
              <Text style={styles.stayValue}>
                {formatWeekday(date)} – {formatWeekday(addDays(date, trip.days - 1))}
              </Text>
              <Text style={styles.text}>
                {count(travellers.rooms, "room")} · {guests}
              </Text>
            </View>
            <Text style={styles.link}>Change</Text>
          </Pressable>
        </View>

        {available ? null : (
          <View style={[styles.box, styles.warning]}>
            <Text style={styles.subheading}>Not available on this date</Text>
            <Text style={styles.text}>{noHotelMessage(daysWithoutHotel)}</Text>
            <Button label="Change date or travellers" variant="outline" onPress={() => setEditing(true)} />
          </View>
        )}

        <View style={styles.tabs} accessibilityRole="tablist">
          {views.map((name) => (
            <Pressable
              key={name}
              style={[styles.tab, view === name && styles.selected]}
              onPress={() => setView(name)}
              accessibilityRole="tab"
              accessibilityState={{ selected: view === name }}
            >
              <Text style={[styles.tabText, view === name && styles.selectedText]}>{name}</Text>
            </Pressable>
          ))}
        </View>

        {view === "Overview" ? (
          <>
            <Box title="Trip at a glance">
              {trip.counts.length ? (
                <View style={styles.counts}>
                  {trip.counts.map(({ label, value }) => (
                    <View key={label} style={styles.count}>
                      <Text style={styles.countValue}>{value}</Text>
                      <Text style={styles.countLabel}>{label}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {itinerary.map((day, index) => (
                <Pressable key={day.number} style={styles.day} onPress={() => openDay(index)} accessibilityRole="button">
                  <Text style={styles.dayNumber}>Day {day.number}</Text>
                  <View style={styles.dayBody}>
                    <Text style={styles.dayCity}>{day.city}</Text>
                    {day.text ? (
                      <Text style={styles.text} numberOfLines={2}>
                        {day.text.replace(/\n/g, " ")}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.forward}>
                    <Icon name="chevron" size={18} color={colors.muted} />
                  </View>
                </Pressable>
              ))}
            </Box>
            {trip.policies.length ? (
              <Box title="Policies">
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
              </Box>
            ) : null}
          </>
        ) : null}

        {view === "Itinerary" ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {itinerary.map((day, index) => (
                <Pressable
                  key={day.number}
                  style={[styles.chip, index === dayIndex && styles.selected]}
                  onPress={() => setDayIndex(index)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: index === dayIndex }}
                >
                  <Text style={[styles.tabText, index === dayIndex && styles.selectedText]}>Day {day.number}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Day day={itinerary[dayIndex] ?? itinerary[0]} date={dateOf(itinerary[dayIndex] ?? itinerary[0])} />
          </>
        ) : null}

        {view === "Summary" ? (
          <Box title="Trip summary">
            {itinerary.map((day, index) => (
              <Pressable key={day.number} style={styles.summaryDay} onPress={() => openDay(index)} accessibilityRole="button">
                <Text style={styles.stayValue}>
                  Day {day.number} · {dateOf(day)} · {day.city}
                </Text>
                {day.items.map((item) => (
                  <View key={item.key} style={styles.summaryItem}>
                    <Icon name={kinds[item.kind].icon} size={15} color={colors.muted} />
                    <Text style={[styles.text, styles.flex]}>{item.title}</Text>
                  </View>
                ))}
                {day.items.length ? null : <Text style={styles.text}>{day.text || "Free day"}</Text>}
              </Pressable>
            ))}
          </Box>
        ) : null}
      </ScrollView>

      {available ? (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
          <View style={styles.from}>
            <Text style={styles.text}>Total for {guests}</Text>
            <Text style={styles.fromPrice}>{formatPrice(trip.total)}</Text>
          </View>
          <Button
            label="Review package"
            onPress={() =>
              router.push({
                pathname: "/review-package",
                params: { ...packageSearchParams(search), packageId: trip.id },
              })
            }
          />
        </View>
      ) : null}

      {gallery ? <PhotoGallery title={trip.name} images={trip.images} onClose={() => setGallery(false)} /> : null}
      {editing ? (
        <BottomSheet title="Date and travellers" onClose={() => setEditing(false)}>
          <PackageSearchForm
            initial={search}
            tripOnly
            onSearch={(next) => {
              setEditing(false);
              router.setParams(packageSearchParams(next));
            }}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}

function Day({ day, date }: { day: TripDay; date: string }) {
  return (
    <>
      <View style={styles.dayBanner}>
        <Text style={styles.bannerText}>
          {date} · {day.city}
        </Text>
        {day.text ? <Text style={styles.bannerText}>{day.text}</Text> : null}
      </View>
      {day.items.map(({ key, kind, title, facts, text, imageUrl }) => (
        <View key={key} style={styles.item}>
          <View style={styles.kind}>
            <Icon name={kinds[kind].icon} size={16} color={colors.navy} />
            <Text style={styles.kindText}>{kinds[kind].label}</Text>
          </View>
          {imageUrl ? <Photo uri={imageUrl} style={styles.itemPhoto} /> : null}
          <View style={styles.itemBody}>
            <Text style={styles.subheading}>{title}</Text>
            {facts ? <Text style={styles.facts}>{facts}</Text> : null}
            {text ? <Text style={styles.text}>{text}</Text> : null}
          </View>
        </View>
      ))}
    </>
  );
}

const styles = {
  ...detailsStyles,
  ...StyleSheet.create({
    eyebrow: { fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 1.4, color: colors.accent },
    length: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.navy },
    warning: { borderColor: "#fcd34d", backgroundColor: "#fffbeb" },
    selected: { borderRadius: 11, borderColor: colors.navy, backgroundColor: colors.navy },
    selectedText: { color: "#ffffff" },
    flex: { flex: 1 },
    counts: { flexDirection: "row", gap: 8 },
    count: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, backgroundColor: "#eff6ff" },
    countValue: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 25, color: colors.navy },
    countLabel: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.navy },
    day: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
    },
    dayNumber: { minWidth: 46, fontFamily: fonts.extrabold, fontSize: 14, color: colors.navy },
    dayBody: { flex: 1 },
    dayCity: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.text },
    forward: { transform: [{ rotate: "-90deg" }] },
    chips: { gap: 8, paddingHorizontal: 16 },
    chip: {
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    dayBanner: { gap: 6, marginHorizontal: 16, padding: 16, borderRadius: 12, backgroundColor: "#18569a" },
    bannerText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, color: "#ffffff" },
    item: {
      overflow: "hidden",
      marginHorizontal: 16,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      backgroundColor: colors.surface,
    },
    kind: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 40,
      paddingHorizontal: 16,
      backgroundColor: "#eff6ff",
    },
    kindText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.navy },
    itemPhoto: { height: 150 },
    itemBody: { gap: 4, padding: 16 },
    facts: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.navy },
    summaryDay: { gap: 6, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12 },
    summaryItem: { flexDirection: "row", gap: 8 },
  }),
};

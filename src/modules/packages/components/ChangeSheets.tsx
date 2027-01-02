import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { detailsStyles } from "@/components/DetailsParts";
import { FullSheet } from "@/components/FullSheet";
import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { formatPrice } from "@/lib/format-price";
import { formatWeekday } from "@/modules/search/dates";
import type { PackageSearch } from "@/modules/search/package-search";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import {
  getActivityOptions,
  getCarOptions,
  getHotelOptions,
  getRoomOptions,
  type Change,
  type HotelOption,
  type PriceChange,
  type RoomOption,
} from "../customise";
import type { HotelItem, PackageDetails, TripDay } from "../package-details";
import { Stars } from "./TripCards";

export type SheetProps = {
  trip: PackageDetails;
  search: PackageSearch;
  /** Set while a change is being made. */
  saving: boolean;
  error: Error | null;
  onChange: (change: Change, done: string) => void;
  onClose: () => void;
};

const guestsOf = ({ travellers }: PackageSearch) =>
  count(travellers.adults + travellers.childAges.length, "guest");
const subtitleOf = (search: PackageSearch) => `${formatWeekday(search.date)} · ${guestsOf(search)}`;

/** First the hotels at this stop, then the rooms of one of them. */
export function HotelSheet({ item, ...props }: SheetProps & { item: HotelItem }) {
  const { trip, search, saving, error, onChange, onClose } = props;
  const [hotel, setHotel] = useState<HotelOption | null>(null);
  const hotels = useQuery({
    queryKey: ["hotel-options", trip.id, trip.instanceId, item],
    queryFn: ({ signal }) => getHotelOptions(trip, search, item, signal),
    gcTime: 0,
  });
  const rooms = useQuery({
    queryKey: ["room-options", trip.id, trip.instanceId, item, hotel?.id],
    queryFn: ({ signal }) => getRoomOptions(trip, search, item, hotel!, signal),
    enabled: !!hotel,
    gcTime: 0,
  });
  const choose = (to: HotelOption, room: { roomId: string; ratePlanId: string }) =>
    onChange(
      {
        dayId: item.dayId!,
        hotelUpdate: { hotelId: to.id, roomId: room.roomId, ratePlanId: Number(room.ratePlanId) },
      },
      `You're now staying at ${to.name}.`,
    );

  if (hotel) {
    const names = [...new Set((rooms.data ?? []).map(({ name }) => name))];
    return (
      <FullSheet title={hotel.name} subtitle={[hotel.area, count(item.nights || 1, "night")].filter(Boolean).join(" · ")} onBack={() => setHotel(null)}>
        <Options query={rooms} error={error} empty="This hotel has no free rooms for your dates.">
          {names.map((name) => (
            <RoomCard
              key={name}
              rooms={(rooms.data ?? []).filter((room) => room.name === name)}
              guests={guestsOf(search)}
              saving={saving}
              onChoose={(room) => choose(hotel, room)}
            />
          ))}
        </Options>
      </FullSheet>
    );
  }
  return (
    <FullSheet
      title="Change hotel"
      subtitle={subtitleOf(search)}
      onBack={onClose}
      banner={
        item.chosen ? (
          <Banner title={item.title} text={[item.city, count(item.nights, "night"), item.room].filter(Boolean).join(" · ")} />
        ) : null
      }
    >
      <Options query={hotels} error={error} empty="There are no other hotels here for your dates.">
        {hotels.data?.map((option) => (
          <View key={option.id} style={[styles.card, option.current && styles.current]}>
            <View>
              {option.imageUrl ? <Photo uri={option.imageUrl} style={styles.photo} /> : null}
              {option.current ? <Selected floating /> : null}
            </View>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.name}>{option.name}</Text>
                {option.area ? <Text style={styles.text}>{option.area}</Text> : null}
              </View>
              <View style={styles.right}>
                <Stars count={option.stars} />
                {option.room.meals ? <Check text={option.room.meals} /> : null}
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.small}>Room type</Text>
                <Text style={styles.strong}>{option.room.name}</Text>
              </View>
              {option.current ? null : <Price change={option.priceChange} guests={guestsOf(search)} />}
            </View>
            <View style={styles.actions}>
              <Link label="Change room" hint={`See rooms at ${option.name}`} onPress={() => setHotel(option)} />
              {option.current ? null : (
                <Choose label={`Select ${option.name}`} saving={saving} onPress={() => choose(option, option.room)} />
              )}
            </View>
          </View>
        ))}
      </Options>
    </FullSheet>
  );
}

type RoomCardProps = { rooms: RoomOption[]; guests: string; saving: boolean; onChoose: (room: RoomOption) => void };

/** One room with its meal plans. */
function RoomCard({ rooms, guests, saving, onChoose }: RoomCardProps) {
  const [{ name, facts, imageUrl }] = rooms;
  return (
    <View style={styles.card}>
      {imageUrl ? <Photo uri={imageUrl} style={styles.photo} /> : null}
      <Text style={styles.name}>{name}</Text>
      {facts ? <Text style={styles.text}>{facts}</Text> : null}
      {rooms.map((room) => (
        <View key={room.key} style={[styles.row, styles.plan]}>
          <View style={styles.flex}>
            <Check text={room.meals || "Room only"} />
            {room.current ? null : <Price change={room.priceChange} guests={guests} left />}
          </View>
          {room.current ? <Selected /> : <Choose label={`Select ${name}, ${room.meals}`} saving={saving} onPress={() => onChoose(room)} />}
        </View>
      ))}
    </View>
  );
}

export function CarSheet({ trip, search, saving, error, onChange, onClose }: SheetProps) {
  const cars = useQuery({
    queryKey: ["car-options", trip.id, trip.car?.optionId, search.travellers],
    queryFn: ({ signal }) => getCarOptions(trip, search, signal),
    gcTime: 0,
  });
  const { dayId, transferId, name, facts } = trip.car!;
  return (
    <FullSheet title="Change car" subtitle={subtitleOf(search)} onBack={onClose} banner={<Banner title={name} text={facts} />}>
      <Options query={cars} error={error} empty="There are no other cars for this trip.">
        <Text style={styles.strong}>Your new car takes you through the whole trip.</Text>
        {cars.data?.map((car) => (
          <View key={car.id} style={[styles.card, car.current && styles.current]}>
            <View style={styles.row}>
              <CarPicture />
              <View style={styles.flex}>
                <Text style={styles.name}>{car.name}</Text>
                <Text style={styles.text}>{["Private car", car.facts].filter(Boolean).join(" · ")}</Text>
              </View>
            </View>
            <View style={[styles.row, styles.plan]}>
              <View style={styles.flex}>{car.current ? null : <Price change={car.priceChange} guests={guestsOf(search)} left />}</View>
              {car.current ? (
                <Selected />
              ) : (
                <Choose
                  label={`Select ${car.name}`}
                  saving={saving}
                  onPress={() =>
                    onChange(
                      { dayId, transferUpdate: { transferId, transferOptionId: car.id } },
                      `You're now travelling by ${car.name}.`,
                    )
                  }
                />
              )}
            </View>
          </View>
        ))}
      </Options>
    </FullSheet>
  );
}

export function ActivitySheet({ day, trip, search, saving, error, onChange, onClose }: SheetProps & { day: TripDay }) {
  const activities = useQuery({
    queryKey: ["activity-options", trip.id, trip.instanceId, day],
    queryFn: ({ signal }) => getActivityOptions(trip, search, day.id!, signal),
    gcTime: 0,
  });
  return (
    <FullSheet title={`Add to day ${day.number}`} subtitle={[day.city, guestsOf(search)].filter(Boolean).join(" · ")} onBack={onClose}>
      <Options query={activities} error={error} empty="There is nothing extra to add on this day.">
        {activities.data?.map((activity) => (
          <View key={activity.id} style={styles.card}>
            {activity.imageUrl ? <Photo uri={activity.imageUrl} style={styles.photo} /> : null}
            <Text style={styles.name}>{activity.title}</Text>
            {activity.facts ? <Text style={styles.strong}>{activity.facts}</Text> : null}
            {activity.text ? (
              <Text style={styles.text} numberOfLines={4}>
                {activity.text}
              </Text>
            ) : null}
            <View style={[styles.row, styles.plan]}>
              <View style={styles.flex}>
                <Price change={activity.price} guests={guestsOf(search)} left />
              </View>
              <Choose
                label={`Add ${activity.title}`}
                text="ADD"
                saving={saving}
                onPress={() =>
                  onChange(
                    { dayId: day.id!, activityUpdate: { addActivityIds: [activity.id] } },
                    `${activity.title} is now in your plan.`,
                  )
                }
              />
            </View>
          </View>
        ))}
      </Options>
    </FullSheet>
  );
}

type OptionsProps = {
  query: { data?: unknown[]; error: Error | null; isFetching: boolean; refetch: () => void };
  /** Of the change itself. */
  error: Error | null;
  empty: string;
  children: ReactNode;
};

function Options({ query, error, empty, children }: OptionsProps) {
  const { data, isFetching, refetch } = query;
  if (!data) {
    return query.error ? (
      <>
        <Text style={styles.error}>{query.error.message}</Text>
        <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} />
      </>
    ) : (
      <ActivityIndicator style={styles.loading} size="large" color={colors.action} />
    );
  }
  return (
    <>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error.message}
        </Text>
      ) : null}
      {data.length ? children : <Text style={styles.text}>{empty}</Text>}
    </>
  );
}

/** What the package has now. */
const Banner = ({ title, text }: { title: string; text: string }) => (
  <View style={styles.banner}>
    <View style={styles.flex}>
      <Text style={styles.strong}>{title}</Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
    </View>
    <Selected />
  </View>
);

const Selected = ({ floating }: { floating?: boolean }) => (
  <View style={[styles.selected, floating && styles.floating]}>
    <Icon name="check" size={14} color="#ffffff" />
    <Text style={styles.selectedText}>SELECTED</Text>
  </View>
);

export const Check = ({ text }: { text: string }) => (
  <View style={styles.check}>
    <Icon name="check" size={14} color="#0f766e" />
    <Text style={styles.checkText}>{text}</Text>
  </View>
);

export const CarPicture = () => (
  <View style={styles.car}>
    <Icon name="car" size={44} color={colors.navy} />
  </View>
);

function Price({ change, guests, left }: { change: PriceChange; guests: string; left?: boolean }) {
  const rounded = change === null ? null : Math.round(change);
  return (
    <View style={!left && styles.right}>
      <Text style={rounded === null ? styles.small : styles.price}>
        {rounded === null
          ? "New price shows after you select"
          : rounded
            ? `${rounded > 0 ? "+" : "−"}${formatPrice(Math.abs(rounded))}`
            : "Same price"}
      </Text>
      {rounded ? <Text style={styles.small}>for {guests}</Text> : null}
    </View>
  );
}

const Link = ({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) => (
  <Pressable style={styles.linkArea} onPress={onPress} accessibilityRole="button" accessibilityLabel={hint}>
    <Text style={styles.blue}>{label}</Text>
  </Pressable>
);

type ChooseProps = { label: string; text?: string; saving: boolean; onPress: () => void };

function Choose({ label, text = "SELECT", saving, onPress }: ChooseProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.choose, (pressed || saving) && styles.faded]}
      onPress={onPress}
      disabled={saving}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: saving, busy: saving }}
    >
      {saving ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={styles.blue}>{text}</Text>}
    </Pressable>
  );
}

const styles = {
  ...detailsStyles,
  ...StyleSheet.create({
    flex: { flex: 1 },
    faded: { opacity: 0.6 },
    loading: { marginVertical: 60 },
    card: {
      gap: 10,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      backgroundColor: colors.surface,
    },
    current: { borderWidth: 1.5, borderColor: "#60a5fa", backgroundColor: "#eff6ff" },
    photo: { height: 150, borderRadius: 12 },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    right: { alignItems: "flex-end", gap: 2 },
    name: { fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 23, color: colors.text },
    strong: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.text },
    small: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: colors.muted },
    price: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 24, color: colors.text },
    plan: { paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    linkArea: { minHeight: 44, justifyContent: "center" },
    blue: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.primary },
    choose: {
      minWidth: 96,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
      borderWidth: 1.5,
      borderColor: colors.primary,
      borderRadius: 10,
      backgroundColor: colors.surface,
    },
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: "#fdecd0",
    },
    selected: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: colors.primary,
    },
    floating: { position: "absolute", top: 10, left: 10 },
    selectedText: { fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 0.4, color: "#ffffff" },
    check: { flexDirection: "row", alignItems: "center", gap: 4 },
    checkText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: "#0f766e" },
    car: { width: 92, height: 68, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#e8f1fb" },
    error: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.error },
  }),
};

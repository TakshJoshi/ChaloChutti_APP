import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { detailsStyles } from "@/components/DetailsParts";
import { Icon, type IconName } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import type { ActivityItem, HotelItem, TransferItem, TripDay } from "../package-details";

export const Stars = ({ count: stars }: { count: number }) =>
  stars ? (
    <View style={styles.stars} accessible accessibilityLabel={`${stars}-star hotel`}>
      {Array.from({ length: stars }, (_, index) => (
        <Icon key={index} name="star" size={12} color="#334155" filled />
      ))}
    </View>
  ) : null;

type RowProps = {
  icon: IconName;
  /** e.g. HOTEL */
  kind: string;
  about?: string;
  photo?: string;
  children?: ReactNode;
  /** Below the text and the photo, over the full width. */
  footer?: ReactNode;
};

/** One thing on a day: what kind it is, its text with a photo beside it, and its links. */
function TripRow({ icon, kind, about, photo, children, footer }: RowProps) {
  return (
    <View style={styles.tripRow}>
      <View style={styles.rail}>
        <Icon name={icon} size={19} color={colors.text} />
        <View style={styles.railLine} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.kind}>
          {kind}
          {about ? <Text style={styles.about}> · {about}</Text> : null}
        </Text>
        {children ? (
          <View style={styles.content}>
            <View style={styles.flex}>{children}</View>
            {photo ? <Photo uri={photo} style={styles.thumb} /> : null}
          </View>
        ) : null}
        {footer}
      </View>
    </View>
  );
}

type LinkProps = { label: string; onPress: () => void; disabled?: boolean; name?: string };

const Link = ({ label, name, onPress, disabled }: LinkProps) => (
  <Pressable
    style={styles.link}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={name ?? label}
  >
    <Text style={styles.linkText}>{label}</Text>
  </Pressable>
);

const Point = ({ icon, text }: { icon: IconName; text: string }) => (
  <View style={styles.point}>
    <Icon name={icon} size={14} color={colors.muted} />
    <Text style={[styles.text, styles.flex]}>{text}</Text>
  </View>
);

export function HotelRow({ item, onChange }: { item: HotelItem; onChange?: () => void }) {
  if (!item.chosen) {
    return (
      <TripRow icon="bed" kind="HOTEL" footer={onChange ? <Link label="Choose a hotel" onPress={onChange} /> : null}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.warning}>{item.text}</Text>
      </TripRow>
    );
  }
  return (
    <TripRow
      icon="bed"
      kind="HOTEL"
      about={`${count(item.nights, "night")}${item.city ? ` in ${item.city}` : ""}`}
      photo={item.imageUrl}
      footer={onChange ? <Link label="Change hotel or room" onPress={onChange} /> : null}
    >
      <Text style={styles.title}>{item.title}</Text>
      <Stars count={item.stars} />
      {item.text ? <Point icon="pin" text={item.text} /> : null}
      {item.room ? <Point icon="bed" text={[item.room, item.roomFacts].filter(Boolean).join(" · ")} /> : null}
      {item.meals ? <Point icon="meal" text={item.meals} /> : null}
    </TripRow>
  );
}

export const StayNote = ({ text }: { text: string }) => <TripRow icon="bed" kind="HOTEL" about={text} />;
export const MealNote = ({ text }: { text: string }) => <TripRow icon="meal" kind="MEAL" about={text} />;

export function TransferRow({ item, onChange }: { item: TransferItem; onChange?: () => void }) {
  return (
    <TripRow icon="car" kind="TRANSFER" about={item.title} footer={onChange ? <Link label="Change car" onPress={onChange} /> : null}>
      <Text style={styles.text}>{item.facts ? `Private ${item.facts}` : "Private car"}</Text>
    </TripRow>
  );
}

export function ActivityRow({ item, removing, onRemove }: { item: ActivityItem; removing: boolean; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const long = item.text.length > 90 || item.text.includes("\n");
  return (
    <TripRow
      icon="pin"
      kind="ACTIVITY"
      about={item.facts}
      photo={item.imageUrl}
      footer={
        long || item.added ? (
          <View style={styles.links}>
            {long ? (
              <Link label={open ? "Show less" : "View details"} name={`${open ? "Less" : "More"} about ${item.title}`} onPress={() => setOpen(!open)} />
            ) : (
              <View />
            )}
            {item.added ? (
              <Link label={removing ? "Removing…" : "Remove"} name={`Remove ${item.title}`} disabled={removing} onPress={onRemove} />
            ) : null}
          </View>
        ) : null
      }
    >
      <Text style={styles.title}>{item.title}</Text>
      {item.added ? <Text style={styles.added}>Added by you</Text> : null}
      {item.text ? (
        <Text style={styles.text} numberOfLines={open ? undefined : 2}>
          {open ? item.text : item.text.replace(/\n/g, " ")}
        </Text>
      ) : null}
    </TripRow>
  );
}

/** Invites the user to fill the day. */
export function AddToDay({ city, onPress }: { city: string; onPress: () => void }) {
  return (
    <View style={styles.add}>
      <View style={styles.addTop}>
        <View style={styles.addIcon}>
          <Icon name="plus" size={20} color={colors.primary} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.addTitle}>Add activities to your day</Text>
          <Text style={styles.text}>Sightseeing and adventures{city ? ` in ${city}` : ""}</Text>
        </View>
      </View>
      <Pressable
        style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="button"
      >
        <Text style={styles.linkText}>ADD TO DAY</Text>
      </Pressable>
    </View>
  );
}

export function DayHeader({ day, date }: { day: TripDay; date: string }) {
  const has = (kind: string) => day.items.filter((item) => item.kind === kind).length;
  const included = [
    has("transfer") ? "Transfer" : "",
    has("hotel") ? "Hotel" : "",
    has("activity") ? count(has("activity"), "activity", "activities") : "",
  ].filter(Boolean);
  return (
    <View style={styles.dayHeader}>
      <Text style={styles.dayPill}>Day {day.number}</Text>
      <View style={styles.flex}>
        <Text style={styles.dayTitle} accessibilityRole="header">
          {[day.city, date].filter(Boolean).join(" · ")}
        </Text>
        <Text style={styles.small}>{included.length ? `Included: ${included.join(" · ")}` : "Free day"}</Text>
      </View>
    </View>
  );
}

/** Long texts start short. */
export function DayText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 140;
  return (
    <View style={styles.dayText}>
      <Text style={styles.text} numberOfLines={long && !open ? 3 : undefined}>
        {text}
      </Text>
      {long ? <Link label={open ? "Show less" : "Read more"} onPress={() => setOpen(!open)} /> : null}
    </View>
  );
}

const styles = {
  ...detailsStyles,
  ...StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.6 },
    stars: { flexDirection: "row", gap: 2, paddingVertical: 2 },
    tripRow: { flexDirection: "row", gap: 12, paddingHorizontal: 16 },
    rail: { width: 20, alignItems: "center", gap: 6 },
    railLine: { flex: 1, width: 1, backgroundColor: "#cbd5e1" },
    rowBody: { flex: 1, paddingBottom: 18 },
    kind: { fontFamily: fonts.extrabold, fontSize: 12, lineHeight: 19, letterSpacing: 0.5, color: colors.text },
    about: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 0, color: colors.muted },
    content: { flexDirection: "row", gap: 12, marginTop: 6 },
    title: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 22, color: colors.text },
    warning: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.error },
    thumb: { width: 92, height: 92, borderRadius: 14 },
    point: { flexDirection: "row", gap: 7, marginTop: 4, paddingTop: 1 },
    links: { flexDirection: "row", justifyContent: "space-between" },
    link: { alignSelf: "flex-start", minHeight: 40, justifyContent: "center" },
    linkText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.primary },
    added: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, color: "#0f766e" },
    add: { gap: 12, marginHorizontal: 16, marginBottom: 18, padding: 14, borderRadius: 16, backgroundColor: "#e8f1fb" },
    addTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    addIcon: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 20,
      backgroundColor: "#ffffff",
    },
    addTitle: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 21, color: colors.text },
    addButton: {
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: "#b6d0e9",
      borderRadius: 10,
      backgroundColor: "#ffffff",
    },
    dayHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    dayPill: {
      overflow: "hidden",
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 16,
      backgroundColor: colors.action,
      fontFamily: fonts.extrabold,
      fontSize: 13,
      color: "#ffffff",
    },
    dayTitle: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 22, color: colors.text },
    small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.muted },
    dayText: { paddingHorizontal: 16, paddingBottom: 14 },
  }),
};

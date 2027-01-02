import { useEffect, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";

import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

type ItineraryBarProps<Name extends string> = {
  views: { name: Name; label: string }[];
  view: Name;
  onView: (view: Name) => void;
  /** Empty where there are no days to jump to. */
  dates: Date[];
  activeDay: number;
  onDay: (index: number) => void;
};

const DATE_WIDTH = 52;

/** Switches what is shown, and jumps to a day. Stays in view while scrolling. */
export function ItineraryBar<Name extends string>({ views, view, onView, dates, activeDay, onDay }: ItineraryBarProps<Name>) {
  const strip = useRef<ScrollViewInstance>(null);
  // Keeps the current day in sight on long trips.
  useEffect(() => {
    strip.current?.scrollTo({ x: Math.max(0, (activeDay - 2) * DATE_WIDTH), animated: true });
  }, [activeDay]);

  return (
    <View style={styles.bar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityRole="tablist">
        {views.map(({ name, label }) => {
          const selected = name === view;
          return (
            <Pressable
              key={name}
              style={[styles.pill, selected && styles.pillSelected]}
              onPress={() => onView(name)}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
            >
              <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {dates.length ? (
        <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dates}>
          {dates.map((date, index) => {
            const newMonth = index === 0 || date.getMonth() !== dates[index - 1].getMonth();
            const active = index === activeDay;
            return (
              <View key={index} style={styles.dateGroup}>
                {newMonth ? (
                  <View style={styles.month}>
                    <Text style={styles.monthText}>{date.toLocaleDateString("en-IN", { month: "short" }).toUpperCase()}</Text>
                  </View>
                ) : null}
                <Pressable
                  style={[styles.date, active && styles.dateActive]}
                  onPress={() => onDay(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`Go to day ${index + 1}`}
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.weekday, active && styles.activeText]}>
                    {date.toLocaleDateString("en-IN", { weekday: "short" })}
                  </Text>
                  <Text style={[styles.dayNumber, active && styles.activeText]}>{date.getDate()}</Text>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 10, paddingVertical: 10, backgroundColor: "#dbeafb" },
  row: { gap: 8, paddingHorizontal: 16 },
  pill: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#ffffff",
    borderRadius: 10,
    backgroundColor: "#ffffff",
  },
  pillSelected: { borderColor: colors.primary, backgroundColor: "#f0f7ff" },
  pillText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  pillTextSelected: { fontFamily: fonts.extrabold, color: colors.primary },
  dates: { paddingHorizontal: 16 },
  dateGroup: { flexDirection: "row" },
  month: { width: 26, alignItems: "center", justifyContent: "center", borderRadius: 6, backgroundColor: "#1e293b" },
  monthText: { width: 44, textAlign: "center", fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 1, color: "#ffffff", transform: [{ rotate: "-90deg" }] },
  date: {
    width: DATE_WIDTH - 4,
    minHeight: 48,
    marginHorizontal: 2,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#ffffff",
  },
  dateActive: { backgroundColor: colors.primary },
  weekday: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 15, color: colors.muted },
  dayNumber: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 21, color: colors.text },
  activeText: { color: "#ffffff" },
});

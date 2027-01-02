import { StyleSheet, Text } from "react-native";

import { fonts } from "@/theme/fonts";

import type { BookingStatus } from "../bookings-api";

const tones = {
  good: { color: "#065f46", backgroundColor: "#d1fae5" },
  waiting: { color: "#92400e", backgroundColor: "#fef3c7" },
  bad: { color: "#991b1b", backgroundColor: "#fee2e2" },
  done: { color: "#334155", backgroundColor: "#e2e8f0" },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return status.label ? <Text style={[styles.badge, tones[status.tone]]}>{status.label}</Text> : null;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
});

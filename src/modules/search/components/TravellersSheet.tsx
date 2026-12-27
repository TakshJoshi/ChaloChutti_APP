import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { travellerLimits, withinLimits, type Travellers } from "../travellers";

const CHILD_AGES = Array.from({ length: 18 }, (_, age) => age);

type TravellersSheetProps = {
  kind: "hotels" | "packages";
  value: Travellers;
  onChange: (value: Travellers) => void;
  onClose: () => void;
};

export function TravellersSheet({ kind, value, onChange, onClose }: TravellersSheetProps) {
  const [draft, setDraft] = useState(value);
  const [showErrors, setShowErrors] = useState(false);
  const limits = travellerLimits[kind];
  const { rooms, adults, childAges } = draft;
  const update = (patch: Partial<Travellers>) => setDraft(withinLimits({ ...draft, ...patch }, limits));

  const onDone = () => {
    if (childAges.includes(null)) {
      setShowErrors(true);
      return;
    }
    onChange(draft);
    onClose();
  };

  return (
    <BottomSheet title="Travellers" onClose={onClose}>
      <ScrollView style={styles.body}>
        <Stepper label="Rooms" value={rooms} min={1} max={limits.rooms} onChange={(next) => update({ rooms: next })} />
        <Stepper
          label="Adults"
          value={adults}
          min={rooms}
          max={limits.adults(rooms)}
          onChange={(next) => update({ adults: next })}
        />
        <Stepper
          label="Children"
          hint="0 to 17 years"
          value={childAges.length}
          min={0}
          max={limits.children(rooms)}
          onChange={(next) =>
            update({ childAges: next > childAges.length ? [...childAges, null] : childAges.slice(0, next) })
          }
        />
        {childAges.map((age, index) => (
          <View key={index} style={styles.ages}>
            <Text style={[styles.hint, showErrors && age === null && styles.error]}>
              {showErrors && age === null ? `Select an age for child ${index + 1}` : `Child ${index + 1} age`}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ageRow}>
              {CHILD_AGES.map((option) => {
                const selected = option === age;
                return (
                  <Pressable
                    key={option}
                    style={[styles.round, selected && styles.selected]}
                    accessibilityRole="button"
                    accessibilityLabel={`Child ${index + 1}, age ${option}`}
                    accessibilityState={{ selected }}
                    onPress={() => update({ childAges: childAges.map((old, i) => (i === index ? option : old)) })}
                  >
                    <Text style={[styles.roundText, selected && styles.selectedText]}>{option}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ))}
      </ScrollView>
      <Button label="Done" onPress={onDone} />
    </BottomSheet>
  );
}

type StepperProps = {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

function Stepper({ label, hint, value, min, max, onChange }: StepperProps) {
  const step = (sign: "−" | "+", next: number, disabled: boolean) => (
    <Pressable
      style={[styles.round, disabled && styles.disabled]}
      disabled={disabled}
      onPress={() => onChange(next)}
      accessibilityRole="button"
      accessibilityLabel={`${sign === "+" ? "Increase" : "Decrease"} ${label.toLowerCase()}`}
      accessibilityState={{ disabled }}
    >
      <Text style={styles.roundText}>{sign}</Text>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      <View style={styles.stepperLabel}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {step("−", value - 1, value <= min)}
      <Text style={styles.value}>{value}</Text>
      {step("+", value + 1, value >= max)}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0, marginBottom: 16 },
  stepper: { flexDirection: "row", alignItems: "center", minHeight: 64 },
  stepperLabel: { flex: 1 },
  label: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  hint: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  value: { width: 44, textAlign: "center", fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  round: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    backgroundColor: colors.surface,
  },
  roundText: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  selected: { borderColor: colors.action, backgroundColor: colors.action },
  selectedText: { color: "#ffffff" },
  disabled: { opacity: 0.35 },
  ages: { marginBottom: 12, gap: 8 },
  ageRow: { gap: 8 },
  error: { color: colors.error },
});

import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform } from "react-native";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { colors } from "@/theme/colors";

import { formatDay } from "../dates";
import { SearchField } from "./SearchField";

type DateFieldProps = {
  label: string;
  value: Date;
  minimumDate: Date;
  onChange: (date: Date) => void;
};

/** Android opens the system date dialog; iOS shows its calendar in a sheet. */
export function DateField({ label, value, minimumDate, onChange }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const picker = {
    value,
    minimumDate,
    mode: "date" as const,
    onValueChange: (_event: unknown, date: Date) => {
      date.setHours(0, 0, 0, 0);
      onChange(date);
    },
  };
  return (
    <>
      <SearchField
        icon="calendar"
        label={label}
        value={formatDay(value)}
        showChevron={false}
        onPress={() => (Platform.OS === "android" ? DateTimePickerAndroid.open(picker) : setOpen(true))}
      />
      {open ? (
        <BottomSheet title={label} onClose={() => setOpen(false)}>
          <DateTimePicker {...picker} display="inline" themeVariant="light" accentColor={colors.action} />
          <Button label="Done" onPress={() => setOpen(false)} />
        </BottomSheet>
      ) : null}
    </>
  );
}

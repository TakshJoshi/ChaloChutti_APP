import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, type TextInputInstance } from "react-native";

import { TextField } from "@/components/TextField";
import { useSession } from "@/modules/auth/use-session";
import { OptionRow } from "@/modules/search/components/OptionRow";
import { getProfile } from "@/modules/profile/profile-api";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { BookingPage, bookingStyles, Box } from "../components/BookingPage";
import {
  blankGuest,
  confirmGuests,
  guestErrors,
  setGuestForm,
  titles,
  toMobile,
  useGuestDraft,
  withProfile,
  type Guest,
} from "../guests";
import { useAnyQuote, type AnyQuote } from "../use-quote";

export function GuestDetailsScreen() {
  const quote = useAnyQuote();
  const { isSignedIn, isPartner } = useSession();
  const { form, confirmedFor } = useGuestDraft();
  const [agreed, setAgreed] = useState(false);
  const [checked, setChecked] = useState(false);
  const inputs = useRef<Record<string, TextInputInstance | null>>({});

  // Travel partners book for other people, so their own name would be wrong.
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: ({ signal }) => getProfile(signal),
    enabled: isSignedIn && !isPartner,
  });
  const filled = useRef(false);
  useEffect(() => {
    // Other screens load the profile too, so a partner can have one here.
    if (!profile || isPartner || filled.current) return;
    // Once only, or clearing a field would fill it again.
    filled.current = true;
    // This screen stays open under payment, so signing in there also brings a
    // profile. Details that were already confirmed must not change.
    if (!confirmedFor) setGuestForm(withProfile(form, profile));
  }, [profile, isPartner, form, confirmedFor]);

  const travellers = quote.choice?.travellers;
  const maxGuests = travellers ? travellers.adults + travellers.childAges.length : 1;
  // An earlier booking may have been for a bigger group.
  useEffect(() => {
    if (form.guests.length > maxGuests) setGuestForm({ ...form, guests: form.guests.slice(0, maxGuests) });
  }, [form, maxGuests]);

  const { guests, gst } = form;
  const allErrors = guestErrors(form);
  const errors = checked ? allErrors : {};

  const changeGuest = (index: number, change: Partial<Guest>) =>
    setGuestForm({ ...form, guests: guests.map((guest, i) => (i === index ? { ...guest, ...change } : guest)) });
  const changeGst = (change: Partial<NonNullable<typeof gst>>) => gst && setGuestForm({ ...form, gst: { ...gst, ...change } });
  const input = (name: string) => ({
    ref: (instance: TextInputInstance | null) => {
      inputs.current[name] = instance;
    },
    error: errors[name],
  });

  const submit = () => {
    setChecked(true);
    const wrong = Object.keys(allErrors);
    if (wrong.length) {
      // Brings the first text field that needs attention into view.
      inputs.current[wrong.find((name) => inputs.current[name]) ?? ""]?.focus();
      return;
    }
    if (!agreed || !quote.params) return;
    confirmGuests(quote.params);
    router.push({ pathname: "/payment", params: quote.params });
  };

  return (
    <BookingPage<AnyQuote> quote={quote} action={{ label: "Continue to payment", onPress: submit }}>
      {() => (
        <>
          <Box title="Guest details">
            <Text style={bookingStyles.text}>Enter names as they appear on the ID shown at check-in.</Text>
            {guests.map((guest, index) => {
              const who = index === 0 ? "Lead guest" : `Guest ${index + 1}`;
              return (
                <View key={index} style={[styles.guest, index > 0 && styles.nextGuest]}>
                  <View style={styles.guestHeader}>
                    <Text style={bookingStyles.strong}>{who}</Text>
                    {index > 0 ? (
                      <Pressable
                        onPress={() => setGuestForm({ ...form, guests: guests.filter((_, i) => i !== index) })}
                        hitSlop={14}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove guest ${index + 1}`}
                      >
                        <Text style={styles.link}>Remove</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={styles.titles} accessibilityRole="radiogroup">
                    {titles.map((title) => {
                      const selected = guest.title === title;
                      return (
                        <Pressable
                          key={title}
                          style={[styles.title, selected && styles.titleSelected]}
                          onPress={() => changeGuest(index, { title })}
                          accessibilityRole="radio"
                          accessibilityLabel={`${who}: ${title}`}
                          accessibilityState={{ checked: selected }}
                        >
                          <Text style={[styles.titleText, selected && styles.titleTextSelected]}>{title}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {errors[`title${index}`] ? <Text style={styles.error}>{errors[`title${index}`]}</Text> : null}
                  <TextField
                    {...input(`first${index}`)}
                    label={`First name${index ? ` of guest ${index + 1}` : ""}`}
                    value={guest.firstName}
                    onChangeText={(firstName) => changeGuest(index, { firstName })}
                    autoCapitalize="words"
                    autoCorrect={false}
                    autoComplete={index ? "off" : "given-name"}
                  />
                  <TextField
                    {...input(`last${index}`)}
                    label={`Last name${index ? ` of guest ${index + 1}` : ""}`}
                    value={guest.lastName}
                    onChangeText={(lastName) => changeGuest(index, { lastName })}
                    autoCapitalize="words"
                    autoCorrect={false}
                    autoComplete={index ? "off" : "family-name"}
                  />
                  <TextField
                    {...input(`email${index}`)}
                    label={`Email address${index ? ` of guest ${index + 1}` : ""}`}
                    value={guest.email}
                    onChangeText={(email) => changeGuest(index, { email })}
                    placeholder="name@example.com"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={index ? "off" : "email"}
                    inputMode="email"
                  />
                  <TextField
                    {...input(`mobile${index}`)}
                    label={`Mobile number${index ? ` of guest ${index + 1}` : ""}`}
                    prefix="+91"
                    value={guest.mobile}
                    onChangeText={(text) => changeGuest(index, { mobile: toMobile(text) })}
                    autoComplete={index ? "off" : "tel-national"}
                    inputMode="tel"
                  />
                </View>
              );
            })}
            {guests.length < maxGuests ? (
              <Pressable
                style={styles.add}
                onPress={() => setGuestForm({ ...form, guests: [...guests, blankGuest] })}
                accessibilityRole="button"
              >
                <Text style={styles.link}>+ Add another guest</Text>
              </Pressable>
            ) : null}
          </Box>

          {isPartner ? null : (
            <Box title="GST invoice">
              <OptionRow
                role="checkbox"
                label="Add GST details (optional)"
                selected={!!gst}
                onPress={() => setGuestForm({ ...form, gst: gst ? null : { number: "", company: "", address: "" } })}
              />
              {gst ? (
                <>
                  <TextField
                    {...input("gstNumber")}
                    label="GSTIN"
                    value={gst.number}
                    onChangeText={(number) => changeGst({ number: number.toUpperCase() })}
                    placeholder="22AAAAA0000A1Z5"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={15}
                  />
                  <TextField
                    {...input("gstCompany")}
                    label="Company name"
                    value={gst.company}
                    onChangeText={(company) => changeGst({ company })}
                  />
                  <TextField
                    {...input("gstAddress")}
                    label="Company address"
                    value={gst.address}
                    onChangeText={(address) => changeGst({ address })}
                  />
                </>
              ) : null}
            </Box>
          )}

          <Box title="Before you pay">
            <OptionRow
              role="checkbox"
              label="I agree to ChaloChutti's terms of service and to this booking's cancellation terms."
              selected={agreed}
              onPress={() => setAgreed(!agreed)}
            />
            {checked && !agreed ? <Text style={styles.error}>Please agree to the terms to continue.</Text> : null}
          </Box>
          {checked && Object.keys(allErrors).length ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              Some details above are missing or need fixing.
            </Text>
          ) : null}
        </>
      )}
    </BookingPage>
  );
}

const styles = StyleSheet.create({
  guest: { gap: 12 },
  nextGuest: { marginTop: 6, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  guestHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  titles: { flexDirection: "row", gap: 8 },
  title: {
    flex: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
  },
  titleSelected: { borderColor: colors.navy, backgroundColor: colors.navy },
  titleText: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  titleTextSelected: { color: "#ffffff" },
  add: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  link: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.accent },
  error: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.error },
});

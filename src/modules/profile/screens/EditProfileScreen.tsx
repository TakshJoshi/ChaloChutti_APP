import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { launchImageLibraryAsync } from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { useSession } from "@/modules/auth/use-session";
import { bookingStyles, Box } from "@/modules/booking/components/BookingPage";
import { isMobile, toMobile } from "@/modules/booking/guests";
import { DateField } from "@/modules/search/components/DateField";
import { OptionRow } from "@/modules/search/components/OptionRow";
import { parseIsoDay, startOfToday, toIsoDay } from "@/modules/search/dates";
import { colors } from "@/theme/colors";

import { Avatar } from "../components/Avatar";
import { genders, getProfile, updateProfile, uploadPhoto, type UserProfile } from "../profile-api";

const HEADER_HEIGHT = 56;

export function EditProfileScreen() {
  const { isSignedIn } = useSession();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: ({ signal }) => getProfile(signal),
    enabled: isSignedIn,
  });
  if (!isSignedIn) return <SignInPrompt title="Edit profile" text="Sign in to change your details." />;
  if (data) return <ProfileForm profile={data} />;
  if (!error) return <ActivityIndicator style={styles.screen} size="large" color={colors.action} />;
  return (
    <View style={[styles.screen, styles.content]}>
      <Box title="Could not load your profile">
        <Text style={bookingStyles.text}>{error.message}</Text>
        <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} />
      </Box>
    </View>
  );
}

function ProfileForm({ profile }: { profile: UserProfile }) {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const reload = () => client.invalidateQueries({ queryKey: ["profile"] });
  const [firstName, setFirstName] = useState(profile.firstName?.trim() ?? "");
  const [lastName, setLastName] = useState(profile.lastName?.trim() ?? "");
  const [mobile, setMobile] = useState(toMobile(profile.mobile ?? ""));
  const [gender, setGender] = useState(profile.gender);
  const [birthday, setBirthday] = useState(parseIsoDay(profile.dob?.slice(0, 10)));
  const [checked, setChecked] = useState(false);

  const errors = {
    firstName: firstName.trim() ? "" : "Enter your first name.",
    lastName: lastName.trim() ? "" : "Enter your last name.",
    mobile: isMobile(mobile) ? "" : "Enter a 10-digit mobile number.",
  };
  const save = useMutation({
    mutationFn: () =>
      updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: mobile,
        ...(gender ? { gender } : {}),
        ...(birthday ? { dob: toIsoDay(birthday) } : {}),
      }),
    onSuccess: async () => {
      await reload();
      router.back();
    },
  });
  const photo = useMutation({
    mutationFn: async () => {
      const { assets } = await launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!assets) return;
      await uploadPhoto(assets[0].uri);
      await reload();
    },
  });

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={insets.top + HEADER_HEIGHT} style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}
      >
        <Box title="Photo">
          <View style={styles.photo}>
            <Avatar profile={profile} />
            <View style={styles.photoButton}>
              <Button label="Change photo" variant="outline" loading={photo.isPending} onPress={() => photo.mutate()} />
            </View>
          </View>
          <Problem error={photo.error} />
        </Box>
        <Box title="Personal details">
          <TextField
            label="First name"
            value={firstName}
            onChangeText={setFirstName}
            error={checked ? errors.firstName : ""}
            maxLength={60}
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="given-name"
          />
          <TextField
            label="Last name"
            value={lastName}
            onChangeText={setLastName}
            error={checked ? errors.lastName : ""}
            maxLength={60}
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="family-name"
          />
          <TextField
            label="Mobile number"
            prefix="+91"
            value={mobile}
            onChangeText={(text) => setMobile(toMobile(text))}
            error={checked ? errors.mobile : ""}
            autoComplete="tel-national"
            inputMode="tel"
          />
          <DateField
            label="Date of birth"
            value={birthday}
            startAt={new Date(1995, 0, 1)}
            maximumDate={startOfToday()}
            onChange={setBirthday}
          />
          <Text style={bookingStyles.strong}>Gender</Text>
          {genders.map(({ value, label }) => (
            <OptionRow
              key={value}
              role="radio"
              label={label}
              selected={value === gender}
              onPress={() => setGender(value)}
            />
          ))}
          {profile.email ? (
            <Text style={bookingStyles.text}>You sign in with {profile.email}, which can&apos;t be changed here.</Text>
          ) : null}
          <Problem error={save.error} />
          <Button
            label="Save changes"
            loading={save.isPending}
            onPress={() => {
              setChecked(true);
              if (!Object.values(errors).some(Boolean)) save.mutate();
            }}
          />
        </Box>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Problem({ error }: { error: Error | null }) {
  return error ? (
    <Text style={styles.error} accessibilityLiveRegion="polite">
      {error.message}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: 12, padding: 16 },
  photo: { flexDirection: "row", alignItems: "center", gap: 16 },
  photoButton: { flex: 1 },
  error: { ...bookingStyles.text, color: colors.error },
});

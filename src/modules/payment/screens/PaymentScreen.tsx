import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { SignInPrompt } from "@/modules/auth/SignInPrompt";
import { useSession } from "@/modules/auth/use-session";
import { BookingPage, bookingStyles, Box } from "@/modules/booking/components/BookingPage";
import { isConfirmedFor, useGuestDraft } from "@/modules/booking/guests";
import { useAnyQuote, type AnyQuote } from "@/modules/booking/use-quote";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

/** Payment always needs an account: there is no guest checkout in the app. */
export function PaymentScreen() {
  const { isSignedIn } = useSession();
  const { form } = useGuestDraft();
  return isSignedIn ? (
    <Payment />
  ) : (
    <SignInPrompt
      title="Sign in to pay"
      text="You need to sign in before payment, so your booking is saved to your account."
      email={form.guests[0].email.trim()}
    />
  );
}

function Payment() {
  const quote = useAnyQuote();
  const draft = useGuestDraft();
  const { choice, params } = quote;

  // A link can open this screen without going through the earlier steps.
  if (choice && params && !isConfirmedFor(draft, params)) {
    return (
      <Screen>
        <Text style={styles.title} accessibilityRole="header">
          Guest details needed
        </Text>
        <Text style={styles.text}>Tell us who is staying before you pay.</Text>
        <View style={styles.action}>
          <Button
            label="Add guest details"
            onPress={() => router.replace({ pathname: "/guest-details", params })}
          />
        </View>
      </Screen>
    );
  }

  const { guests } = draft.form;
  return (
    <BookingPage<AnyQuote> quote={quote}>
      {(quoted) => (
        <>
          <Box title="Booking summary">
            {quoted.summary.map((line, index) => (
              <Text key={line} style={index ? bookingStyles.text : bookingStyles.strong}>
                {line}
              </Text>
            ))}
            {guests.map(({ title, firstName, lastName, email }, index) => (
              <Text key={index} style={bookingStyles.text}>
                {title} {firstName.trim()} {lastName.trim()} · {email.trim()}
              </Text>
            ))}
          </Box>
          <Box title="Payment is coming soon">
            <Text style={bookingStyles.text}>Nothing has been booked or charged.</Text>
          </Box>
        </>
      )}
    </BookingPage>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 32, color: colors.text },
  text: { marginTop: 8, fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.muted },
  action: { marginTop: 20 },
});

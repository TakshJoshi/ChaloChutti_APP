import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";

import { queryClient } from "@/lib/query-client";
import { loadSession } from "@/modules/auth/session";
import { useSession } from "@/modules/auth/use-session";
import { loadSavedListings } from "@/modules/saved/saved-listings";
import { colors } from "@/theme/colors";
import { fontFiles } from "@/theme/fonts";
import { headerOptions } from "@/theme/header";

// Keep the splash screen up until we know whether the user is signed in.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 400 });

// Minimum time the logo stays up after the JS starts. With the native start-up
// before it, the splash shows for about 1.5s in total.
const SPLASH_MIN_MS = 1100;

export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  const [dataReady, setDataReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  // If a font fails to load, carry on with the system font.
  const ready = dataReady && (fontsLoaded || fontError !== null);
  const { isSignedIn } = useSession();

  useEffect(() => {
    const minimumTime = new Promise<void>((resolve) => setTimeout(resolve, SPLASH_MIN_MS));
    Promise.allSettled([loadSession(), loadSavedListings(), minimumTime]).then(() => setDataReady(true));
  }, []);

  // Runs after the first screen has rendered, so no blank frame shows in between.
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          ...headerOptions,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="hotels" options={{ headerShown: false }} />
        <Stack.Screen name="hotel-details" options={{ headerShown: false }} />
        <Stack.Screen name="packages" options={{ headerShown: false }} />
        <Stack.Screen name="package-details" options={{ headerShown: false }} />
        <Stack.Screen name="review-package" options={{ title: "Review your trip" }} />
        <Stack.Screen name="review-stay" options={{ title: "Review your stay" }} />
        <Stack.Screen name="guest-details" options={{ title: "Guest details" }} />
        <Stack.Screen name="payment" options={{ title: "Payment" }} />
        <Stack.Screen name="about-us" options={{ title: "About us" }} />
        <Stack.Screen name="contact-us" options={{ title: "Contact us" }} />
        <Stack.Screen name="privacy-policy" options={{ title: "Privacy policy" }} />
        <Stack.Screen name="terms-and-conditions" options={{ title: "Terms and conditions" }} />
        <Stack.Screen name="edit-profile" options={{ title: "Edit profile" }} />
        <Stack.Screen name="booking" options={{ title: "Your booking" }} />
        <Stack.Screen name="checkout" options={{ title: "Payment" }} />
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="login" options={{ title: "Sign in" }} />
          <Stack.Screen name="verify-otp" options={{ title: "Verify code" }} />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}

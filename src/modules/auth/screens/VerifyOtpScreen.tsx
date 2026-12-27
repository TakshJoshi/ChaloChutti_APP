import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { ApiError } from "@/lib/http/send";
import { colors } from "@/theme/colors";

import { resendOtp } from "../auth-api";
import { AuthFormLayout } from "../AuthFormLayout";
import { signIn } from "../session";

const OTP_LENGTH = 6;
const RESEND_WAIT_MS = 120_000;

/** Counts to a clock time, so it stays right while the user is in their mail app. */
function useResendTimer() {
  const [availableAt, setAvailableAt] = useState(() => Date.now() + RESEND_WAIT_MS);
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((availableAt - now) / 1000));
  const waiting = secondsLeft > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const restart = () => {
    setNow(Date.now());
    setAvailableAt(Date.now() + RESEND_WAIT_MS);
  };
  return { secondsLeft, restart };
}

export function VerifyOtpScreen() {
  const { tempToken, email } = useLocalSearchParams<{ tempToken?: string; email?: string }>();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const { secondsLeft, restart } = useResendTimer();

  if (!tempToken) return <Redirect href="/login" />;

  const verify = async () => {
    if (verifying || otp.length !== OTP_LENGTH) return;
    setError("");
    setVerifying(true);
    try {
      // The root layout closes the sign-in screens once a session exists.
      await signIn(tempToken, otp);
    } catch (cause) {
      const wrongCode = cause instanceof ApiError && cause.status === 401;
      setError(
        wrongCode
          ? "Invalid or expired code."
          : cause instanceof Error
            ? cause.message
            : "Something went wrong.",
      );
      setVerifying(false);
    }
  };

  const resend = async () => {
    if (resending) return;
    setError("");
    setResending(true);
    try {
      await resendOtp(tempToken);
      setOtp("");
      restart();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to resend code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthFormLayout
      title="Enter verification code"
      subtitle={`Type the 6-digit code sent to ${email || "your email"}.`}
      error={error}
    >
      <View>
        <View style={styles.boxes} importantForAccessibility="no-hide-descendants">
          {Array.from({ length: OTP_LENGTH }, (_, index) => (
            <View
              key={index}
              style={[
                styles.box,
                focused && index === Math.min(otp.length, OTP_LENGTH - 1) && styles.activeBox,
                !!error && styles.errorBox,
              ]}
            >
              <Text style={styles.digit}>{otp[index] ?? ""}</Text>
            </View>
          ))}
        </View>
        {/* One invisible field over the boxes, so paste and code autofill work. */}
        <TextInput
          accessibilityLabel="Verification code"
          value={otp}
          onChangeText={(text) => {
            setOtp(text.replace(/\D/g, "").slice(0, OTP_LENGTH));
            setError("");
          }}
          onSubmitEditing={verify}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoFocus
          autoComplete="one-time-code"
          inputMode="numeric"
          caretHidden
          style={styles.hiddenInput}
        />
      </View>
      <Button
        label="Verify code"
        onPress={verify}
        loading={verifying}
        disabled={otp.length !== OTP_LENGTH}
      />
      <View style={styles.resend}>
        <Text style={styles.resendText}>Didn’t receive the code?</Text>
        {secondsLeft > 0 ? (
          <Text style={styles.resendText}>Resend in {secondsLeft}s</Text>
        ) : (
          <Pressable accessibilityRole="button" disabled={resending} hitSlop={12} onPress={resend}>
            <Text style={styles.resendLink}>{resending ? "Sending…" : "Resend code"}</Text>
          </Pressable>
        )}
      </View>
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: "row", justifyContent: "center", gap: 8 },
  box: {
    flex: 1,
    maxWidth: 48,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  activeBox: { borderColor: colors.primary, borderWidth: 2 },
  errorBox: { borderColor: colors.error },
  digit: { fontSize: 22, fontWeight: "700", color: colors.text },
  hiddenInput: { position: "absolute", inset: 0, opacity: 0.02, color: "transparent" },
  resend: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingTop: 8 },
  resendText: { fontSize: 14, color: colors.muted },
  resendLink: { fontSize: 14, fontWeight: "600", color: colors.action },
});

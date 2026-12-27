import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { colors } from "@/theme/colors";

import { requestOtp } from "../auth-api";
import { AuthFormLayout } from "../AuthFormLayout";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (loading) return;
    const address = email.trim();
    if (!EMAIL_PATTERN.test(address)) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const tempToken = await requestOtp(address);
      router.push({ pathname: "/verify-otp", params: { tempToken, email: address } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFormLayout
      title="Sign in with your email"
      subtitle="Enter your email to get a one-time password (OTP). Customers and travel partners sign in here."
      error={error}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Email address</Text>
        <TextInput
          accessibilityLabel="Email address"
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={submit}
          placeholder="name@example.com"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          inputMode="email"
          returnKeyType="send"
          style={styles.input}
        />
      </View>
      <Button label="Get OTP" onPress={submit} loading={loading} />
    </AuthFormLayout>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
  },
});

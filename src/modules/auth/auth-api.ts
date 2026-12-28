import { send } from "@/lib/http/send";

export type TokenResponse = {
  accessToken: string;
  refreshToken?: string | null;
  accessTokenExpiry?: string | number | null;
  refreshTokenExpiry?: string | number | null;
};

// Tells the backend to return the refresh token in the body, not in a cookie.
const appHeaders = { "X-Client-Source": "APP" };

export async function requestOtp(email: string): Promise<string> {
  const data = await send<{ tempToken?: string } | null>("/auth/login/email", {
    method: "POST",
    body: { email },
  });
  if (!data?.tempToken) throw new Error("Failed to send OTP. Please try again.");
  return data.tempToken;
}

export async function resendOtp(tempToken: string): Promise<void> {
  await send("/auth/login/otp/resend", { method: "POST", body: { tempToken } });
}

export async function verifyOtp(tempToken: string, otp: string): Promise<TokenResponse> {
  return send<TokenResponse>("/auth/login/email/verify-otp", {
    method: "POST",
    body: { tempToken, otp },
    headers: appHeaders,
  });
}

export async function refreshTokens(refreshToken: string): Promise<TokenResponse> {
  return send<TokenResponse>("/auth/refreshToken", {
    method: "POST",
    headers: { ...appHeaders, Authorization: `Bearer ${refreshToken}` },
  });
}

export async function logout(accessToken: string): Promise<void> {
  await send("/auth/logout", {
    method: "POST",
    headers: { ...appHeaders, Authorization: `Bearer ${accessToken}` },
  });
}

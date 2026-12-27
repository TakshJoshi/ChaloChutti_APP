import { send, type ApiResponse } from "@/lib/http/send";

export type TokenResponse = {
  accessToken: string;
  refreshToken?: string | null;
  accessTokenExpiry?: string | number | null;
  refreshTokenExpiry?: string | number | null;
};

// Tells the backend to return the refresh token in the body, not in a cookie.
const appHeaders = { "X-Client-Source": "APP" };

export async function requestOtp(email: string): Promise<string> {
  const response = await send<ApiResponse<{ tempToken?: string } | null>>("/auth/login/email", {
    method: "POST",
    body: { email },
  });
  const tempToken = response?.data?.tempToken;
  if (!tempToken) throw new Error(response?.message || "Failed to send OTP. Please try again.");
  return tempToken;
}

export async function resendOtp(tempToken: string): Promise<void> {
  await send("/auth/login/otp/resend", { method: "POST", body: { tempToken } });
}

export async function verifyOtp(tempToken: string, otp: string): Promise<TokenResponse> {
  const response = await send<ApiResponse<TokenResponse>>("/auth/login/email/verify-otp", {
    method: "POST",
    body: { tempToken, otp },
    headers: appHeaders,
  });
  return response?.data;
}

export async function refreshTokens(refreshToken: string): Promise<TokenResponse> {
  const response = await send<ApiResponse<TokenResponse>>("/auth/refreshToken", {
    method: "POST",
    headers: { ...appHeaders, Authorization: `Bearer ${refreshToken}` },
  });
  return response?.data;
}

export async function logout(accessToken: string): Promise<void> {
  await send("/auth/logout", {
    method: "POST",
    headers: { ...appHeaders, Authorization: `Bearer ${accessToken}` },
  });
}

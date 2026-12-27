import { api } from "@/lib/http/api";
import type { ApiResponse } from "@/lib/http/send";

export type UserProfile = {
  userId: number;
  email: string | null;
  mobile: string | null;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
};

export async function getProfile(signal?: AbortSignal): Promise<UserProfile> {
  const response = await api<ApiResponse<UserProfile>>("/users/me/profile", {
    requireAuth: true,
    signal,
  });
  return response.data;
}

export function displayName(profile: UserProfile): string {
  const name = [profile.firstName, profile.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return name || profile.email?.split("@")[0] || "User";
}

import { api } from "@/lib/http/api";

export type UserProfile = {
  userId: number;
  email: string | null;
  mobile: string | null;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
};

export function getProfile(signal?: AbortSignal): Promise<UserProfile> {
  return api<UserProfile>("/users/me/profile", { requireAuth: true, signal });
}

export function displayName(profile: UserProfile): string {
  const name = [profile.firstName, profile.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return name || profile.email?.split("@")[0] || "User";
}

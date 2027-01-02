import { File } from "expo-file-system";

import { api } from "@/lib/http/api";

export type UserProfile = {
  userId: number;
  email: string | null;
  mobile: string | null;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  gender: string | null;
  /** YYYY-MM-DD */
  dob: string | null;
};

export const genders = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

type ProfileChanges = { firstName: string; lastName: string; phoneNumber: string; gender?: string; dob?: string };

export function getProfile(signal?: AbortSignal): Promise<UserProfile> {
  return api<UserProfile>("/users/me/profile", { requireAuth: true, signal });
}

export const updateProfile = (changes: ProfileChanges) =>
  api("/users/me/profile", { method: "PUT", requireAuth: true, body: changes });

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export async function uploadPhoto(uri: string): Promise<void> {
  const file = new File(uri);
  if (file.size > MAX_PHOTO_BYTES) throw new Error("This photo is too big. Please choose one under 5 MB.");
  const body = new FormData();
  // Expo's fetch reads the file itself, which React Native's types don't know.
  body.append("file", file as unknown as Blob);
  await api("/users/me/picture", { method: "POST", requireAuth: true, body, timeoutMs: 60_000 });
}

export function displayName(profile: UserProfile): string {
  const name = [profile.firstName, profile.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return name || profile.email?.split("@")[0] || "User";
}

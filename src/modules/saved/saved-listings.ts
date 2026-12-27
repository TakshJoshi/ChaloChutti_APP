import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { Listing } from "@/modules/home/listings";

// Saved on this phone only: the backend has no wishlist yet.
const STORAGE_KEY = "saved-listings";

let saved: Listing[] = [];
const listeners = new Set<() => void>();

function setSaved(next: Listing[]) {
  saved = next;
  listeners.forEach((listener) => listener());
}

/** Call once at start-up, before the first screen shows. */
export async function loadSavedListings(): Promise<void> {
  try {
    const stored: unknown = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? "[]");
    if (Array.isArray(stored)) setSaved(stored as Listing[]);
  } catch {
    // Unreadable data: start with an empty list.
  }
}

export function toggleSaved(listing: Listing) {
  const rest = saved.filter((item) => item.key !== listing.key);
  setSaved(rest.length < saved.length ? rest : [listing, ...saved]);
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => {
    // Still saved for this session.
  });
}

export function useSavedListings(): Listing[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => saved,
  );
}

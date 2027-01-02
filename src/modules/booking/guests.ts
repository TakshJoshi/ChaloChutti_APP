import { useSyncExternalStore } from "react";

import type { UserProfile } from "@/modules/profile/profile-api";

export const titles = ["Mr", "Ms", "Mrs"] as const;
export type Title = (typeof titles)[number];

export type Guest = { title: Title | null; firstName: string; lastName: string; email: string; /** Ten digits, without +91. */ mobile: string };

export type GuestForm = {
  /** The lead guest first. */
  guests: Guest[];
  /** Null when no GST invoice is wanted. */
  gst: { number: string; company: string; address: string } | null;
};

export const blankGuest: Guest = { title: null, firstName: "", lastName: "", email: "", mobile: "" };
const blankForm: GuestForm = { guests: [blankGuest], gst: null };

// Kept in memory only: names and email addresses don't belong in a route or on disk.
type Draft = { form: GuestForm; /** The booking these details were confirmed for. */ confirmedFor: string | null };
let draft: Draft = { form: blankForm, confirmedFor: null };
const listeners = new Set<() => void>();

function setDraft(next: Draft) {
  draft = next;
  listeners.forEach((listener) => listener());
}

/** Any edit has to be confirmed again. */
export const setGuestForm = (form: GuestForm) => setDraft({ form, confirmedFor: null });
export const confirmGuests = (booking: object) => setDraft({ ...draft, confirmedFor: JSON.stringify(booking) });
export const clearGuests = () => setDraft({ form: blankForm, confirmedFor: null });
export const isConfirmedFor = ({ confirmedFor }: Draft, booking: object | null) =>
  !!booking && confirmedFor === JSON.stringify(booking);

export function useGuestDraft(): Draft {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => draft,
  );
}

/** Fills an untouched lead guest from the signed-in user's profile. */
export function withProfile(form: GuestForm, profile: UserProfile): GuestForm {
  const [lead, ...others] = form.guests;
  // Anything already typed may be about someone else.
  if (lead.firstName || lead.lastName || lead.email || lead.mobile) return form;
  const { firstName, lastName, email } = profile;
  const mobile = toMobile(profile.mobile ?? "");
  return {
    ...form,
    guests: [
      {
        ...lead,
        firstName: firstName?.trim() ?? "",
        lastName: lastName?.trim() ?? "",
        email: email?.trim() ?? "",
        mobile: isMobile(mobile) ? mobile : "",
      },
      ...others,
    ],
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The ten digits of an Indian number. A pasted one can start with +91 or 0. */
export const toMobile = (text: string) => text.replace(/\D/g, "").slice(-10);
export const isMobile = (mobile: string) => /^[6-9]\d{9}$/.test(mobile);
const GST_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[\dA-Z]$/;

/** Messages by field, in the order the fields appear. Empty when all is well. */
export function guestErrors({ guests, gst }: GuestForm): Record<string, string> {
  const errors: Record<string, string> = {};
  guests.forEach(({ title, firstName, lastName, email, mobile }, index) => {
    if (!title) errors[`title${index}`] = "Choose a title.";
    if (!firstName.trim()) errors[`first${index}`] = "Enter the first name.";
    if (!lastName.trim()) errors[`last${index}`] = "Enter the last name.";
    if (!EMAIL_PATTERN.test(email.trim())) errors[`email${index}`] = "Enter a valid email address.";
    if (!isMobile(mobile)) errors[`mobile${index}`] = "Enter a 10-digit mobile number.";
  });
  if (gst) {
    if (!GST_PATTERN.test(gst.number.trim())) errors.gstNumber = "Enter a valid 15-character GSTIN.";
    if (!gst.company.trim()) errors.gstCompany = "Enter the company name.";
    if (!gst.address.trim()) errors.gstAddress = "Enter the company address.";
  }
  return errors;
}

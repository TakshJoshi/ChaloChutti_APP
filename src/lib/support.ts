import { Alert, Linking } from "react-native";

// From the website's contact page.
export const SUPPORT_PHONE = "+91 98883 25023";
export const SUPPORT_EMAIL = "info@chalochutti.com";
export const OTHER_EMAIL = "chalochutti@gmail.com";
export const ADDRESS = "Chalochutti Private Limited\n#292, Bharat Apartment, Sector 16-B, Dwarka\nNew Delhi – 110078, India";

/** Opens the phone's dialler with the number filled in. */
export function callPhone(phone = SUPPORT_PHONE) {
  Linking.openURL(`tel:${phone.replace(/\s/g, "")}`).catch(() => Alert.alert("Call us", phone));
}

export function sendEmail(email = SUPPORT_EMAIL) {
  Linking.openURL(`mailto:${email}`).catch(() => Alert.alert("Email us", email));
}

import { File, Paths } from "expo-file-system";
import { startActivityAsync } from "expo-intent-launcher";
import { shareAsync } from "expo-sharing";
import { Platform } from "react-native";

const PDF = "application/pdf";
const GRANT_READ_PERMISSION = 1;

/** Opens a PDF in the phone's own viewer. */
export async function openPdf(bytes: ArrayBuffer, fileName: string): Promise<void> {
  const file = new File(Paths.cache, fileName.replace(/[^\w.-]/g, "_"));
  await file.write(new Uint8Array(bytes));
  if (Platform.OS === "android") {
    try {
      await startActivityAsync("android.intent.action.VIEW", {
        data: file.contentUri,
        type: PDF,
        flags: GRANT_READ_PERMISSION,
      });
      return;
    } catch {
      // No PDF viewer on this phone: offer to send the file somewhere instead.
    }
  }
  await shareAsync(file.uri, { mimeType: PDF, UTI: "com.adobe.pdf" });
}

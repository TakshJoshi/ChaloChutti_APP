import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

// Android never gives up on a download whose connection has dropped, and reports
// no error, so the photo would stay blank. Start again when nothing arrives.
const STALL_MS = 12_000;
const MAX_TRIES = 4;

type PhotoProps = { uri: string; style?: StyleProp<ViewStyle>; accessibilityLabel?: string };

/** A photo from the internet: shows a spinner, and retries if the download stalls or fails. */
export function Photo({ uri, style, accessibilityLabel }: PhotoProps) {
  return (
    <View
      style={[styles.box, style]}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? "image" : undefined}
      accessibilityLabel={accessibilityLabel}
    >
      <Download key={uri} uri={uri} />
    </View>
  );
}

function Download({ uri }: { uri: string }) {
  const [attempt, setAttempt] = useState(1);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  const retry = useCallback(() => {
    if (attempt >= MAX_TRIES) return setStatus("failed");
    setProgress(0);
    setAttempt(attempt + 1);
  }, [attempt]);

  // Starts over whenever more of the photo arrives.
  useEffect(() => {
    if (status !== "loading") return;
    const timer = setTimeout(retry, STALL_MS);
    return () => clearTimeout(timer);
  }, [status, retry, progress]);

  return (
    <>
      {status === "loading" ? <ActivityIndicator testID="photo-loading" color="#ffffff" /> : null}
      {status === "failed" ? null : (
        <Image
          // A new key drops the stuck download and starts a fresh one.
          key={attempt}
          testID={`photo-try-${attempt}`}
          source={{ uri }}
          style={styles.image}
          resizeMode="cover"
          resizeMethod="resize"
          onProgress={({ nativeEvent }) => setProgress(nativeEvent.loaded)}
          onLoad={() => setStatus("loaded")}
          onError={retry}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center", overflow: "hidden", backgroundColor: "#17466b" },
  image: { position: "absolute", width: "100%", height: "100%" },
});

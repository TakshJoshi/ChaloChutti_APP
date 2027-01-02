import { router, useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Listing } from "@/modules/home/listings";
import { toggleSaved, useSavedListings } from "@/modules/saved/saved-listings";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { Button } from "./Button";
import { Icon } from "./Icon";
import { Photo } from "./Photo";

const PHOTO_HEIGHT = 290;

type DetailsFrameProps = {
  /** e.g. "this hotel" */
  what: string;
  query: { data: unknown; error: Error | null; isFetching: boolean; refetch: () => void };
  /** False when the link doesn't say what to show. */
  known: boolean;
  children: ReactNode;
};

/** A page with a dark strip behind the clock, while loading, after a failure and once loaded. */
export function DetailsFrame({ what, query, known, children }: DetailsFrameProps) {
  const insets = useSafeAreaInsets();
  const { data, error, isFetching, refetch } = query;

  // White clock and battery on the dark strip, only while this screen is on top.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.page}>
        {data ? (
          children
        ) : (
          <>
            <View style={styles.plainHeader}>
              <BackButton />
            </View>
            {known && !error ? (
              <ActivityIndicator style={styles.loading} size="large" color={colors.action} />
            ) : (
              <View style={[styles.box, styles.message]}>
                <Text style={styles.heading}>Could not load {what}</Text>
                <Text style={styles.text}>{error?.message ?? `We can't find ${what}.`}</Text>
                {known ? (
                  <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} />
                ) : null}
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}

function BackButton() {
  return (
    <Pressable
      style={styles.back}
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <View style={styles.flipped}>
        <Icon name="arrow" size={20} color="#ffffff" />
      </View>
    </Pressable>
  );
}

type PhotoHeaderProps = { images: string[]; listing: Listing; onOpen: () => void };

export function PhotoHeader({ images, listing, onOpen }: PhotoHeaderProps) {
  return (
    <View>
      <Photos images={images} onOpen={onOpen} />
      <PhotoButtons listing={listing} />
    </View>
  );
}

/** Back and save, on top of a photo. */
export const PhotoButtons = ({ listing }: { listing: Listing }) => (
  <View style={styles.photoBar} pointerEvents="box-none">
    <BackButton />
    <SaveButton listing={listing} />
  </View>
);

function Photos({ images, onOpen }: { images: string[]; onOpen: () => void }) {
  const { width } = useWindowDimensions();
  if (!images.length) {
    return (
      <View style={[styles.photo, styles.noPhoto]}>
        <Icon name="pin" size={28} color="#ffffff" />
      </View>
    );
  }
  return (
    <View style={styles.photo}>
      <FlatList
        horizontal
        pagingEnabled
        data={images}
        keyExtractor={(url) => url}
        initialNumToRender={1}
        windowSize={3}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => <Photo uri={item} style={{ width, height: PHOTO_HEIGHT }} />}
      />
      <Pressable style={styles.viewPhotos} onPress={onOpen} accessibilityRole="button">
        <Text style={styles.onPhotoText}>View {count(images.length, "photo")}</Text>
      </Pressable>
    </View>
  );
}

function SaveButton({ listing }: { listing: Listing }) {
  const isSaved = useSavedListings().some((item) => item.key === listing.key);
  return (
    <Pressable
      style={styles.save}
      onPress={() => toggleSaved(listing)}
      accessibilityRole="button"
      accessibilityLabel={`${isSaved ? "Remove" : "Save"} ${listing.title}`}
      accessibilityState={{ selected: isSaved }}
    >
      <Icon name="heart" size={17} color="#ffffff" filled={isSaved} />
      <Text style={styles.onPhotoText}>{isSaved ? "Saved" : "Save"}</Text>
    </Pressable>
  );
}

type BoxProps = { title: string; onLayout?: (event: LayoutChangeEvent) => void; children: ReactNode };

export function Box({ title, onLayout, children }: BoxProps) {
  return (
    <View style={styles.box} onLayout={onLayout}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Shared by the hotel and package pages. */
export const detailsStyles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 24 },
  box: {
    marginHorizontal: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  summary: { marginTop: -44, borderRadius: 24, padding: 20 },
  name: { fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6, color: colors.text },
  stay: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#b6d0e9",
    borderRadius: 12,
  },
  stayText: { flex: 1 },
  stayValue: { fontFamily: fonts.extrabold, fontSize: 14, lineHeight: 21, color: colors.navy },
  link: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.accent },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  tab: { flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center" },
  tabText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.navy },
  heading: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 25, color: colors.text },
  subheading: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 22, color: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  more: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  from: { flexShrink: 1 },
  fromPrice: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  page: { flex: 1, backgroundColor: colors.canvas },
  plainHeader: { padding: 12, backgroundColor: colors.navy },
  loading: { marginTop: 80 },
  message: { marginTop: 16 },
  photo: { height: PHOTO_HEIGHT, backgroundColor: "#17466b" },
  noPhoto: { alignItems: "center", justifyContent: "center" },
  photoBar: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  flipped: { transform: [{ rotate: "180deg" }] },
  save: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  viewPhotos: {
    position: "absolute",
    right: 12,
    bottom: 40,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  onPhotoText: { fontFamily: fonts.extrabold, fontSize: 14, color: "#ffffff" },
  box: {
    marginHorizontal: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  heading: { fontFamily: fonts.extrabold, fontSize: 18, lineHeight: 25, color: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
});

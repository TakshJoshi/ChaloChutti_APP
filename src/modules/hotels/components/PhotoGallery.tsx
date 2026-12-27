import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { fonts } from "@/theme/fonts";

type PhotoGalleryProps = { title: string; images: string[]; onClose: () => void };

/** Every photo in one scrolling list. Mount it to open it. */
export function PhotoGallery({ title, images, onClose }: PhotoGalleryProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          <Pressable style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close photos">
            <Icon name="close" size={22} color="#ffffff" />
          </Pressable>
        </View>
        <FlatList
          data={images}
          keyExtractor={(url) => url}
          initialNumToRender={3}
          windowSize={5}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 16 }]}
          renderItem={({ item, index }) => (
            <Photo uri={item} style={styles.photo} accessibilityLabel={`Photo ${index + 1} of ${images.length}`} />
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b1626" },
  header: { flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 4 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 17, color: "#ffffff" },
  close: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  list: { gap: 8 },
  photo: { width: "100%", aspectRatio: 4 / 3 },
});

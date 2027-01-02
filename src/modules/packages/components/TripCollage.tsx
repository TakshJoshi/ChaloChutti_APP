import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Photo } from "@/components/Photo";
import { fonts } from "@/theme/fonts";

export type Tile = { uri: string; label?: string };
type TripCollageProps = { tiles: Tile[]; total: number; onOpen: () => void };

/** One big photo with up to three smaller ones around it. */
export function TripCollage({ tiles, total, onOpen }: TripCollageProps) {
  const [main, second, third, tall] = tiles;
  if (!main) {
    return (
      <View style={[styles.frame, styles.empty]}>
        <Icon name="pin" size={28} color="#ffffff" />
      </View>
    );
  }
  return (
    <Pressable style={styles.frame} onPress={onOpen} accessibilityRole="button" accessibilityLabel={`View all ${total} photos`}>
      <View style={styles.left}>
        <TileView tile={main} style={styles.big} />
        {second ? (
          <View style={styles.pair}>
            <TileView tile={second} style={styles.fill} />
            {third ? <TileView tile={third} style={styles.fill} /> : null}
          </View>
        ) : null}
      </View>
      {tall ? <TileView tile={tall} style={styles.tall} /> : null}
      {total > 1 ? (
        <View style={styles.total}>
          <Text style={styles.totalText}>All {total} photos</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const TileView = ({ tile, style }: { tile: Tile; style: object }) => (
  <View style={[styles.tile, style]}>
    <Photo uri={tile.uri} style={styles.photo} />
    {tile.label ? <Text style={styles.label}>{tile.label}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  frame: { height: 300, flexDirection: "row", gap: 4, backgroundColor: "#ffffff" },
  empty: { alignItems: "center", justifyContent: "center", backgroundColor: "#17466b" },
  left: { flex: 2, gap: 4 },
  big: { flex: 1.35 },
  pair: { flex: 1, flexDirection: "row", gap: 4 },
  fill: { flex: 1 },
  tall: { flex: 1 },
  tile: { overflow: "hidden", borderRadius: 6 },
  photo: { width: "100%", height: "100%" },
  label: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 10,
    paddingTop: 18,
    paddingBottom: 8,
    backgroundImage: "linear-gradient(to top, rgba(0,0,0,0.7), rgba(0,0,0,0))",
    fontFamily: fonts.bold,
    fontSize: 13,
    color: "#ffffff",
  },
  total: {
    position: "absolute",
    right: 10,
    top: 66,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  totalText: { fontFamily: fonts.bold, fontSize: 12, color: "#ffffff" },
});

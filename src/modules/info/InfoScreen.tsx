import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MenuRow } from "@/components/MenuRow";
import { callPhone, sendEmail } from "@/lib/support";
import { Box, Row } from "@/modules/booking/components/BookingPage";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { infoPages, type Block, type PageName } from "./pages";

/** About us, Contact us and the legal pages. */
export function InfoScreen({ page }: { page: PageName }) {
  const insets = useSafeAreaInsets();
  const { title, intro, sections, footer } = infoPages[page];
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.text}>{intro}</Text>
      {sections.map((section) => (
        <Box key={section.title} title={section.title}>
          {section.blocks.map((block, index) => (
            <BlockView key={index} block={block} />
          ))}
        </Box>
      ))}
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </ScrollView>
  );
}

function BlockView({ block }: { block: Block }) {
  if (typeof block === "string") return <Text style={styles.text}>{block}</Text>;
  if ("heading" in block) {
    return (
      <View style={styles.part}>
        <Text style={styles.heading}>{block.heading}</Text>
        {block.text ? <Text style={styles.text}>{block.text}</Text> : null}
      </View>
    );
  }
  if ("bullets" in block) {
    return block.bullets.map((text) => (
      <View key={text} style={styles.bullet}>
        <Text style={styles.text}>•</Text>
        <Text style={[styles.text, styles.bulletText]}>{text}</Text>
      </View>
    ));
  }
  if ("note" in block) return <Text style={styles.note}>{block.note}</Text>;
  if ("rows" in block) return block.rows.map((row) => <Row key={row.label} {...row} />);
  if ("phone" in block) {
    return <MenuRow icon="phone" label={block.phone} detail={block.label} onPress={() => callPhone(block.phone)} />;
  }
  return <MenuRow icon="mail" label={block.email} detail={block.label} onPress={() => sendEmail(block.email)} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: 12, padding: 16 },
  title: { fontFamily: fonts.extrabold, fontSize: 26, lineHeight: 34, color: colors.navy },
  text: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 23, color: colors.muted },
  part: { gap: 4 },
  heading: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.text },
  bullet: { flexDirection: "row", gap: 8 },
  bulletText: { flex: 1 },
  note: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#fffbeb",
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 21,
    color: "#78350f",
  },
  footer: { textAlign: "center", fontFamily: fonts.medium, fontSize: 13, lineHeight: 19, color: colors.muted },
});

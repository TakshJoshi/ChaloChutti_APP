import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/Screen";
import { useSession } from "@/modules/auth/use-session";
import { colors } from "@/theme/colors";

const tools = [
  { label: "Reports", detail: "Dashboard, balances and commission" },
  { label: "Markup", detail: "Set your markup" },
  { label: "GST invoice", detail: "Download, submit and track GST" },
  { label: "My team", detail: "Manage your travel agents", adminOnly: true },
  { label: "Personal details", detail: "Your business details", adminOnly: true },
];

export function PartnerScreen() {
  const { isPartnerAdmin } = useSession();
  return (
    <Screen>
      <Text style={styles.intro}>Travel partner tools are coming soon.</Text>
      <View style={styles.list}>
        {tools
          .filter((tool) => isPartnerAdmin || !tool.adminOnly)
          .map((tool) => (
            <View key={tool.label} style={styles.card}>
              <Text style={styles.label}>{tool.label}</Text>
              <Text style={styles.detail}>{tool.detail}</Text>
            </View>
          ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 16, lineHeight: 22, color: colors.muted },
  list: { marginTop: 16, gap: 12 },
  card: {
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  label: { fontSize: 16, fontWeight: "600", color: colors.text },
  detail: { marginTop: 4, fontSize: 14, color: colors.muted },
});

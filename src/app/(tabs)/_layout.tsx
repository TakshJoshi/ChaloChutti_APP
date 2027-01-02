import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { useSession } from "@/modules/auth/use-session";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";
import { headerOptions } from "@/theme/header";

function tab(title: string, icon: IconName) {
  return {
    title,
    tabBarIcon: ({ color }: { color: ColorValue }) => <Icon name={icon} size={20} color={color} />,
  };
}

export default function TabLayout() {
  const { isPartner } = useSession();
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
      }}
    >
      <Tabs.Screen name="index" options={{ ...tab("Home", "home"), headerShown: false }} />
      <Tabs.Screen name="bookings" options={tab("My trips", "bag")} />
      <Tabs.Screen name="saved" options={tab("Saved", "heart")} />
      <Tabs.Protected guard={isPartner}>
        <Tabs.Screen name="partner" options={tab("Business", "briefcase")} />
      </Tabs.Protected>
      <Tabs.Screen name="profile" options={tab("My account", "user")} />
    </Tabs>
  );
}

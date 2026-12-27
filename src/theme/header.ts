import { colors } from "./colors";
import { fonts } from "./fonts";

/** Title bar look shared by the stack and the tabs. */
export const headerOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18 },
};

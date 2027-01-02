import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";

// 24×24 line icons from the Figma design; the last ones are drawn to match.
const paths = {
  bed: "M3 18v-7m18 7v-7M3 15h18M5 11V6h14v5M3 12h18M8 9h2m4 0h2",
  bag: "M5 7h14v14H5zM9 7V3h6v4M9 11v6m6-6v6",
  pin: "M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0ZM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z",
  calendar: "M4 6h16v14H4zM8 3v6m8-6v6M4 11h16",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-2-3M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-3a4 4 0 0 1 0 7",
  search: "M15 15l5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  home: "m3 10 9-7 9 7v10h-6v-6H9v6H3z",
  heart: "M12 21 4 13C-1 8 6 2 12 8c6-6 13 0 8 5z",
  user: "M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  support: "M4 14v-3a8 8 0 1 1 16 0v6a4 4 0 0 1-4 4h-4M4 11h3v6H4zm13 0h3v6h-3z",
  close: "m6 6 12 12M18 6 6 18",
  shield: "m12 3 8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6zm-4 9 3 3 5-6",
  next: "m9 6 6 6-6 6",
  chevron: "m6 9 6 6 6-6",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z",
  building: "M5 21V4h14v17M3 21h18M9 8h2m2 0h2M9 12h2m2 0h2M10 21v-5h4v5",
  check: "m5 12 5 5 9-10",
  briefcase: "M4 8h16v12H4zM9 8V4h6v4M4 13h16",
  mail: "M3 6h18v12H3zm0 1 9 6 9-6",
  phone:
    "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z",
  file: "M6 3h8l4 4v14H6zm8 0v4h4M9 12h6m-6 4h6",
  car: "M4 17v-5l2-5h12l2 5v5zm0-5h16M4 17v2m16-2v2M7.5 14.5h.1m8.8 0h.1",
  edit: "M4 20h4L19 9l-4-4L4 16zm9-13 4 4",
  sort: "M4 7h16M7 12h10m-7 5h4",
  meal: "M7 3v8m-3-8v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 7 0 2 1 3 3 3zm0 10v8",
  plus: "M12 5v14m-7-7h14",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5m0-8.5v.1",
};

export type IconName = keyof typeof paths;

type IconProps = { name: IconName; size?: number; color: ColorValue; filled?: boolean };

export function Icon({ name, size = 20, color, filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        fill={filled ? color : "none"}
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

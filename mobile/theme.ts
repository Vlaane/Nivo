import React from "react";
import { Platform, StyleSheet, ViewStyle } from "react-native";

export const font = {
  regular: "Onest_400Regular",
  medium: "Onest_500Medium",
  bold: "Onest_600SemiBold",
  heavy: "Onest_700Bold",
};
export const serif = "Lora_600SemiBold";
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, section: 24 };
export const radius = { photo: 12, input: 17, card: 22, sheet: 28, pill: 999 };
export const size = { target: 44, control: 50, blur: 24 };
export const timing = {
  press: 120,
  slide: 265,
  theme: 205,
  reveal: 245,
  sheet: 295,
  reaction: 210,
  drift: 24000,
  entry: 890,
};
export const glow = { blue: "#C9DDFB", lavender: "#DCD6F7", peach: "#F8E2DF" };
export const postcardCream = "#FFF8EC";

const pastel = {
  paper: "#F5F4FA",
  backgroundAlt: "#E9EAF7",
  solid: "#FCFBFF",
  surface: "rgba(255,255,255,0.62)",
  strong: "rgba(255,255,255,0.84)",
  inset: "rgba(255,255,255,0.36)",
  edge: "rgba(255,255,255,0.92)",
  line: "rgba(52,55,83,0.12)",
  outline: "#77798E",
  ink: "#151827",
  muted: "#53556B",
  placeholder: "#5C6073",
  icon: "#41455B",
  accent: "#514BB5",
  tint: "#DCE5FC",
  lavender: "#E5DFFA",
  focusRing: "#514BB5",
  glassEdge: "rgba(52,55,83,0.12)",
  primaryStart: "#92BCFF",
  primaryEnd: "#9D92EB",
  onAccent: "#151827",
  onCompose: "#FFFFFF",
  reactionTint: "#F8E0E2",
  reaction: "#A33053",
  success: "#24734D",
  warning: "#895000",
  danger: "#B42336",
  badge: "#BB243F",
  scrim: "rgba(40,39,75,0.30)",
  shadow: "#3E3B6F",
};
const night: typeof pastel = {
  paper: "#0B101D",
  backgroundAlt: "#11182A",
  solid: "#171D2E",
  surface: "rgba(27,34,53,0.74)",
  strong: "rgba(23,30,48,0.90)",
  inset: "rgba(27,34,52,0.64)",
  edge: "rgba(222,235,255,0.42)",
  line: "rgba(166,187,236,0.14)",
  glassEdge: "rgba(166,192,246,0.28)",
  outline: "#899CC8",
  ink: "#F5F6FC",
  muted: "#C2C8DA",
  placeholder: "#B1BCD5",
  icon: "#C2CBE1",
  accent: "#91C4FF",
  focusRing: "#9AC8FF",
  tint: "#2C4268",
  lavender: "#393A62",
  primaryStart: "#306BBE",
  primaryEnd: "#6052BC",
  onAccent: "#FFFFFF",
  onCompose: "#FFFFFF",
  reactionTint: "#493349",
  reaction: "#F2C2D2",
  success: "#8CDDB3",
  warning: "#F5C77C",
  danger: "#FF9B9F",
  badge: "#BB243F",
  scrim: "rgba(4,7,15,0.58)",
  shadow: "#000000",
};

// Stops are shared by controls of the same role across all screens.
type Stops = readonly [string, string, ...string[]];
function materials(light: boolean, c: typeof pastel) {
  const primary: Stops = light
    ? [c.primaryStart, c.primaryEnd]
    : [c.primaryStart, "#3D62C4", c.primaryEnd];
  const secondary: Stops = light
    ? [c.strong, c.inset]
    : ["#303B56E8", "#202941F2", "#282C45EF"];
  const raised: Stops = light
    ? [c.strong, c.lavender]
    : ["#344465ED", "#272F4BEF", "#3D3C66F0"];
  const reaction: Stops = light
    ? [c.strong, c.reactionTint]
    : ["#3B344F", "#282333", c.reactionTint];
  const selected: Stops = light
    ? [c.strong, c.tint, c.lavender]
    : ["#355F96", "#2D436D", "#323451"];
  const tabBar: Stops = light
    ? [c.strong, c.surface]
    : ["#29334EDB", c.strong, "#1E2941DB"];
  const highlight: Stops = light
    ? ["#FFFFFF44", "#FFFFFF00"]
    : ["#A2F0FFBA", "#9CE3FF00", "#A6A1FF00", "#CCABFFAC"];
  const reflections: Stops = light
    ? ["transparent", "transparent"]
    : ["#A2B9FF21", "#8CACFF00", "#AD98FC0C"];
  return {
    primary,
    compose: light ? (["#3370BF", "#6752C6"] as const) : primary,
    secondary,
    raised,
    reaction,
    selected,
    tabBar,
    highlight,
    reflection: ["#D4EBFF48", "#A6D0FF00", "#A6D0FF00", "#91A9FF42"] as const,
    reflections,
    primaryEdge: light ? "transparent" : "#ADC9FFB0",
    activeEdge: light ? c.strong : "#8BB9FFA8",
    avatarTop: light ? c.solid : "#495582",
    switchTrack: light ? c.muted : "#647192",
    switchThumb: light ? "white" : "#E3EDFF",
    halo: light ? c.shadow : "#618DFF",
    selectedHalo: light ? c.shadow : "#578CFF",
  };
}

export const nightSky = {
  blue: "#4384EA",
  violet: "#8A6CDE",
  rose: "#D79FEF",
  ice: "#BDE7FF",
  lilac: "#EED4FF",
};

function makeTheme(light: boolean) {
  const c = light ? pastel : night;
  const material = materials(light, c);
  const elevation = (
    y: number,
    blur: number,
    opacity: number,
    color = c.shadow,
  ): ViewStyle =>
    Platform.OS === "android"
      ? { elevation: y > 5 ? 4 : 2, shadowColor: color }
      : Platform.OS === "web"
        ? {
            boxShadow: `0 ${y}px ${blur}px ${color}${Math.round(opacity * 255)
              .toString(16)
              .padStart(2, "0")}`,
          }
        : {
            shadowColor: color,
            shadowOpacity: opacity,
            shadowOffset: { width: 0, height: y },
            shadowRadius: blur / 2,
          };
  const edge = { borderWidth: 1, borderColor: c.line, borderTopColor: c.edge };
  const common = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: space.sm },
    between: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm,
    },
    grow: { flex: 1, minWidth: 0 },
    center: { alignItems: "center", justifyContent: "center" },
    panel: {
      ...edge,
      ...elevation(6, 20, light ? 0.085 : 0.24),
      backgroundColor: c.surface,
      padding: space.lg,
      borderRadius: radius.card,
      gap: space.md,
    },
    sheet: {
      ...edge,
      ...elevation(8, 24, light ? 0.14 : 0.34),
      backgroundColor: c.solid,
      padding: space.xl,
      borderRadius: radius.sheet,
      gap: space.lg,
    },
    floating: {
      ...elevation(8, 24, light ? 0.14 : 0.34),
      borderRadius: radius.pill,
    },
    lifted: { ...elevation(4, 11, light ? 0.12 : 0.26) },
    action: {
      ...elevation(6, light ? 16 : 21, light ? 0.16 : 0.36, material.halo),
    },
    active: {
      ...elevation(
        4,
        light ? 11 : 14,
        light ? 0.12 : 0.28,
        material.selectedHalo,
      ),
    },
    heading: {
      fontFamily: font.bold,
      fontSize: 29,
      lineHeight: 35,
      letterSpacing: -0.55,
      color: c.ink,
      flexShrink: 1,
    },
    section: {
      fontFamily: font.bold,
      fontSize: 19,
      lineHeight: 25,
      letterSpacing: -0.25,
      color: c.ink,
      flexShrink: 1,
    },
    label: {
      fontFamily: font.bold,
      color: c.ink,
      fontSize: 15,
      lineHeight: 20,
    },
    body: {
      fontFamily: font.regular,
      color: c.ink,
      fontSize: 16,
      lineHeight: 24,
    },
    hint: {
      fontFamily: font.regular,
      color: c.muted,
      fontSize: 14,
      lineHeight: 21,
    },
    meta: {
      fontFamily: font.regular,
      color: c.muted,
      fontSize: 13,
      lineHeight: 17,
    },
    link: { fontFamily: font.bold, color: c.accent, fontSize: 15 },
    error: {
      fontFamily: font.medium,
      color: c.danger,
      fontSize: 14,
      lineHeight: 20,
    },
    focus: { outlineColor: c.focusRing, outlineWidth: 2, outlineOffset: 2 },
  });
  return { ...c, light, common, material };
}
export const themes = { dark: makeTheme(false), light: makeTheme(true) };
export const ThemeContext = React.createContext(themes.light);
export function useTheme() {
  return React.useContext(ThemeContext);
}

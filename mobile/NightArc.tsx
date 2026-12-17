import React from "react";
import { useWindowDimensions } from "react-native";
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { nightSky, useTheme } from "./theme";

// Localised reflections on either side of one curved edge. The drawing never
// includes UI or content, and is rendered only in the exposed corners.
export const NightArc = React.memo(function NightArc({
  position,
}: {
  position: "top" | "bottom" | "friends";
}) {
  const { width, height } = useWindowDimensions();
  const { paper } = useTheme();
  const top = position === "top",
    friends = position === "friends";
  const span = Math.min(width, Math.max(390, height * 0.72), 740);
  const id = React.useId().replace(/[^a-z0-9]/gi, "");
  const paint = (name: string) => "url(#" + id + name + ")";
  const { blue, violet, rose, ice, lilac } = nightSky;
  const curve = top
    ? "M 173 229 C 192 127 286 56 409 44"
    : friends
      ? "M -15 233 C 79 81 264 -34 405 112"
      : "M 52 231 C 113 89 258 39 415 48";
  const [x, y, angle] = top
    ? [254, 104, -39]
    : friends
      ? [126, 95, -34]
      : [132, 125, -42];
  const color = top ? blue : violet;
  const gleam = top ? ice : lilac;
  return (
    <Svg
      width={span}
      height={(span * 440) / 390}
      viewBox="0 -140 390 440"
      pointerEvents="none"
      style={{
        position: "absolute",
        ...(top
          ? { top: (-span * 140) / 390, right: 0 }
          : friends
            ? { left: 0, bottom: 0 }
            : { left: 0, bottom: -span * 0.33 }),
      }}
    >
      <Defs>
        <RadialGradient id={id + "bloom"}>
          <Stop offset="0" stopColor={color} stopOpacity={0.72} />
          <Stop offset="0.38" stopColor={color} stopOpacity={0.31} />
          <Stop offset="0.74" stopColor={color} stopOpacity={0.058} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={id + "light"}>
          <Stop offset="0" stopColor={gleam} stopOpacity={0.84} />
          <Stop offset="0.32" stopColor={top ? ice : rose} stopOpacity={0.33} />
          <Stop offset="0.72" stopColor={color} stopOpacity={0.06} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={id + "sky"}>
          <Stop offset="0" stopColor={blue} stopOpacity={0.48} />
          <Stop offset="1" stopColor={blue} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={id + "depth"} x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop offset="0" stopColor={paper} stopOpacity={0.38} />
          <Stop offset="0.32" stopColor={paper} stopOpacity={0.59} />
          <Stop offset="0.68" stopColor={paper} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={id + "rim"} x1="0%" x2="100%" y1="0%" y2="0%">
          <Stop offset="0" stopColor={gleam} stopOpacity={0} />
          <Stop offset={top ? "0.33" : "0.28"} stopColor={gleam} />
          <Stop
            offset="0.74"
            stopColor={top ? ice : blue}
            stopOpacity={friends ? 0.69 : 0.17}
          />
          <Stop offset="1" stopColor={blue} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Ellipse
        cx={x}
        cy={y}
        rx={top ? 166 : 208}
        ry={104}
        rotation={angle}
        originX={x}
        originY={y}
        fill={paint("bloom")}
      />
      {!top && (
        <Ellipse
          cx={friends ? 270 : 202}
          cy={friends ? 57 : 91}
          rx={152}
          ry={76}
          fill={paint("sky")}
        />
      )}
      <Ellipse
        cx={x}
        cy={y}
        rx={124}
        ry={44}
        rotation={angle}
        originX={x}
        originY={y}
        fill={paint("light")}
      />
      <Path d={curve + " L 430 320 L 0 320 Z"} fill={paint("depth")} />
      <Path d={curve} stroke={paint("rim")} fill="none" strokeWidth={1.3} />
    </Svg>
  );
});

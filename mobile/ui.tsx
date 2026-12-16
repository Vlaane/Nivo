import {
  GlassView,
  isLiquidGlassAvailable,
  isGlassEffectAPIAvailable,
} from "expo-glass-effect";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  Animated,
  AccessibilityInfo,
  Image,
  StyleSheet,
  Platform,
  Text,
  Pressable,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
export type Preferences = { light_theme: boolean; public_profile: boolean };
export type Session = { id: number; token: string; settings: Preferences };
const base =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "web" ? "" : "http://localhost:8000");
export async function api(
  path: string,
  s?: Session,
  body?: object,
  method = body ? "POST" : "GET",
) {
  const r = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(s ? { Authorization: "Bearer " + s.token } : {}),
    },
    body: JSON.stringify(body),
  }).catch(() => {
    throw Error("Нет связи с сервером. Попробуйте ещё раз.");
  });
  if (r.status === 204) return;
  const data = await r.json();
  if (!r.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Проверьте заполнение полей",
    );
  return data;
}

export const serif = "Lora_700Bold";
export const font = {
  regular: "Manrope_400Regular",
  medium: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
  heavy: "Manrope_800ExtraBold",
};
function makeTheme(light: boolean) {
  const ink = light ? "#151c36" : "#f6f7ff",
    accent = light ? "#315dc7" : "#a9ccff",
    muted = light ? "#4c5975" : "#afb6d0",
    paper = light ? "#f1f5fd" : "#0b0e1a",
    line = light ? "#263d7025" : "#ffffff21",
    tint = light ? "#e1e9fa" : "#293254";
  const common = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    between: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    panel: {
      backgroundColor: light ? "#ffffff" : "#171c30",
      borderWidth: 1,
      borderColor: line,
      padding: 18,
      borderRadius: 20,
      gap: 14,
    },
    label: { fontFamily: font.bold, color: ink, fontSize: 15 },
    body: {
      fontFamily: font.regular,
      color: ink,
      fontSize: 16,
      lineHeight: 24,
    },
    hint: {
      fontFamily: font.medium,
      color: muted,
      fontSize: 14,
      lineHeight: 21,
    },
    link: { fontFamily: font.bold, color: accent, fontSize: 15 },
    error: {
      fontFamily: font.medium,
      color: light ? "#a11b32" : "#ffadb6",
      fontSize: 14,
      lineHeight: 20,
    },
  });

  return { light, ink, accent, muted, paper, line, tint, common };
}
export const themes = { dark: makeTheme(false), light: makeTheme(true) };
export const ThemeContext = React.createContext(themes.dark);
export function useTheme() {
  return React.useContext(ThemeContext);
}

type IconName = React.ComponentProps<typeof Ionicons>["name"];
export function Brand() {
  const { common, ink } = useTheme();
  return (
    <View style={[common.row, { gap: 7 }]}>
      <Image
        source={require("./assets/mark.png")}
        style={{ width: 36, height: 36 }}
      />
      <Text
        style={{
          fontFamily: font.heavy,
          fontSize: 28,
          letterSpacing: -1.3,
          color: ink,
        }}
      >
        Nivo
      </Text>
    </View>
  );
}
export function Landscape({ height }: { height?: number }) {
  return (
    <View
      style={{
        width: "100%",
        ...(height ? { height } : { aspectRatio: 800 / 386 }),
        borderRadius: 18,
        overflow: "hidden",
      }}
    >
      <Image
        accessible={false}
        source={require("./assets/orbit.png")}
        style={{ width: "100%", height: "100%" }}
        resizeMode="cover"
      />
    </View>
  );
}
export function Avatar({
  name,
  photo,
  size = 40,
}: {
  name: string;
  photo?: string | null;
  size?: number;
}) {
  if (photo)
    return (
      <Image
        source={{ uri: "data:image/jpeg;base64," + photo }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  const colors = [
    ["#313161", "#d9d4ff"],
    ["#ffd7d9", "#9E4821"],
    ["#d6e5ca", "#196963"],
    ["#ecddf4", "#733ABC"],
  ];
  const [backgroundColor, color] =
    colors[(name.charCodeAt(0) || 0) % colors.length];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        numberOfLines={1}
        style={{ fontFamily: font.heavy, color, fontSize: size * 0.38 }}
      >
        {letters || "?"}
      </Text>
    </View>
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  const { ink } = useTheme();
  return (
    <Text
      style={{
        fontFamily: font.heavy,
        fontSize: 33,
        color: ink,
        letterSpacing: -1,
      }}
    >
      {children}
    </Text>
  );
}

export function Glass({ radius = 28 }: { radius?: number }) {
  const { light } = useTheme();
  const style = [
    StyleSheet.absoluteFill,
    { borderRadius: radius, overflow: "hidden" as const },
  ];
  return (
    <View style={style} pointerEvents="none">
      <BlurView
        experimentalBlurMethod="dimezisBlurView"
        intensity={Platform.OS === "web" ? 60 : 36}
        tint={
          light ? "systemUltraThinMaterialLight" : "systemUltraThinMaterialDark"
        }
        style={StyleSheet.absoluteFill}
      />
      {Platform.OS === "ios" &&
        isGlassEffectAPIAvailable() &&
        isLiquidGlassAvailable() && (
          <GlassView
            style={StyleSheet.absoluteFill}
            glassEffectStyle="clear"
            colorScheme={light ? "light" : "dark"}
          />
        )}
      <LinearGradient
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            borderWidth: 1,
            borderColor: "#ffffff2a",
            borderTopColor: "#ffffff59",
            ...(Platform.OS === "web"
              ? {
                  boxShadow:
                    "inset 1.8px 3px 0 -2px #ffffff45, inset -2px -2px 0 -2px #ffffff3d, inset -3px -8px 1px -6px #ffffff2e, inset 0 3px 4px -2px #0005",
                }
              : {}),
          },
        ]}
        colors={["#e6f4ff20", "#12172b25", "#b2cbff12"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
    </View>
  );
}
export function Box({ children }: { children: React.ReactNode }) {
  const { common } = useTheme();
  return <View style={common.panel}>{children}</View>;
}

export function Field({
  label,
  icon,
  style,
  secureTextEntry,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { label?: string; icon?: IconName }) {
  const { common, accent, line, ink, muted, light } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      {label && <Text style={common.label}>{label}</Text>}
      <View
        style={[
          common.row,
          {
            paddingHorizontal: 14,
            minHeight: 52,
            borderRadius: 14,
            borderWidth: 1,
            backgroundColor: light
              ? focused
                ? "#eef3ff"
                : "#f7f9ff"
              : focused
                ? "#242d47"
                : "#101525",
            borderColor: focused ? accent : line,
          },
        ]}
      >
        {icon && (
          <Ionicons name={icon} color={focused ? accent : muted} size={20} />
        )}
        <TextInput
          accessibilityLabel={label ?? props.placeholder}
          autoCapitalize="none"
          keyboardAppearance={light ? "light" : "dark"}
          placeholderTextColor={light ? "#586682" : "#939bb8"}
          selectionColor={accent}
          secureTextEntry={secureTextEntry && !revealed}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            {
              flex: 1,
              fontFamily: font.medium,
              minWidth: 0,
              minHeight: 50,
              color: ink,
              fontSize: 16,
              paddingVertical: 12,
              paddingHorizontal: 0,
              textAlignVertical: props.multiline ? "top" : "center",
            },
            Platform.OS === "web" && { outlineWidth: 0 },
            style,
          ]}
          {...props}
        />
        {secureTextEntry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Скрыть пароль" : "Показать пароль"}
            onPress={() => setRevealed(!revealed)}
            hitSlop={10}
          >
            <Ionicons
              name={revealed ? "eye-off-outline" : "eye-outline"}
              size={21}
              color={muted}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Btn({
  label,
  run,
  soft = false,
  icon,
  compact = false,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  run: () => unknown;
  soft?: boolean;
  compact?: boolean;
  icon?: IconName;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { common, accent, paper, ink, tint, light } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const color = soft ? ink : light ? "#ffffff" : paper;
  async function press() {
    setBusy(true);
    fail("");
    try {
      await run();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Повторите попытку");
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ flexShrink: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ busy, disabled: busy || disabled }}
        disabled={busy || disabled}
        onPress={press}
        style={({ pressed }) => [
          common.row,
          {
            minHeight: compact ? 44 : 52,
            paddingHorizontal: compact ? 12 : 16,
            paddingVertical: 9,
            justifyContent: "center",
            gap: 7,
            borderRadius: 32,
            opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
            backgroundColor: soft ? tint : accent,
          },
        ]}
      >
        {busy ? (
          <ActivityIndicator color={color} />
        ) : (
          <>
            {icon && (
              <Ionicons name={icon} size={compact ? 19 : 21} color={color} />
            )}
            {!!label && (
              <Text
                style={{
                  textAlign: "center",
                  color,
                  flexShrink: 1,
                  fontFamily: font.heavy,
                  fontSize: compact ? 14 : 16,
                }}
              >
                {label}
              </Text>
            )}
          </>
        )}
      </Pressable>
      {!!error && (
        <Text
          accessibilityRole="alert"
          style={[common.error, { marginTop: 8 }]}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

export function Slider({
  index,
  count,
  inset = 5,
}: {
  index: number;
  count: number;
  inset?: number;
}) {
  const { light } = useTheme();
  const [width, measure] = useState(0);
  const progress = React.useRef(new Animated.Value(index)).current;
  React.useEffect(() => {
    let alive = true;
    const motion = Animated.spring(progress, {
      toValue: index,
      mass: 1,
      damping: 21,
      stiffness: 220,
      useNativeDriver: Platform.OS !== "web",
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (alive) {
          if (reduce) progress.setValue(index);
          else motion.start();
        }
      })
      .catch(() => progress.setValue(index));
    return () => {
      alive = false;
      motion.stop();
    };
  }, [index, progress]);
  return (
    <View
      style={[StyleSheet.absoluteFill, { margin: inset }]}
      pointerEvents="none"
      onLayout={(e) => measure(e.nativeEvent.layout.width / count)}
    >
      {width > 0 && (
        <Animated.View
          style={{
            width,
            height: "100%",
            borderRadius: 32,
            backgroundColor: light ? "#587ee529" : "#c6ddff23",
            borderWidth: 1,
            borderColor: "#ffffff26",
            borderTopColor: "#ffffff6b",
            transform: [{ translateX: Animated.multiply(progress, width) }],
            ...(Platform.OS === "web"
              ? {
                  boxShadow:
                    "inset 2px 1px 0 -1px #ffffff45, inset -1.5px -1px 0 -1px #ffffff3d, inset -2px -6px 1px -5px #ffffff2e, 0 3px 6px #00000029",
                }
              : {}),
          }}
        />
      )}
    </View>
  );
}

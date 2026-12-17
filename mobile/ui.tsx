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
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Platform,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { font, radius, size, space, timing, useTheme } from "./theme";
import {
  Appear,
  Press,
  Reaction,
  useReducedMotion,
  soften,
  native,
} from "./Motion";

export type Preferences = { light_theme: boolean; public_profile: boolean };
export type Session = { id: number; token: string; settings: Preferences };
const base =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "web"
    ? ""
    : __DEV__
      ? "http://localhost:8000"
      : "https://nivoapp.space");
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

export { useTheme, ThemeContext, themes, font, serif } from "./theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];
export function Brand({ large = false }: { large?: boolean } = {}) {
  const { common, ink } = useTheme();
  return (
    <View style={[common.row, { gap: 7 }]}>
      <Image
        source={require("./assets/mark.png")}
        style={{ width: large ? 48 : 36, height: large ? 48 : 36 }}
      />
      <Text
        style={{
          fontFamily: font.heavy,
          fontSize: large ? 31 : 27,
          lineHeight: large ? 38 : 32,
          letterSpacing: -0.7,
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
  const theme = useTheme();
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
  const { common, tint, lavender, ink, material, edge } = theme;
  return (
    <LinearGradient
      colors={[
        material.avatarTop,
        (name.charCodeAt(0) || 0) % 2 ? tint : lavender,
      ]}
      start={{ x: 0.35, y: 0 }}
      end={{ x: 0.6, y: 0.85 }}
      style={[
        common.center,
        common.lifted,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: edge,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={{ fontFamily: font.bold, color: ink, fontSize: size * 0.37 }}
      >
        {letters || "?"}
      </Text>
    </LinearGradient>
  );
}
export function Title({ children }: { children: React.ReactNode }) {
  return (
    <Text accessibilityRole="header" style={useTheme().common.heading}>
      {children}
    </Text>
  );
}

// The tab bar is the only persistent live blur. Solid fallback keeps the feed legible.
export function Glass({ radius: round = radius.sheet }: { radius?: number }) {
  const { light, edge, material, solid, inset, glassEdge } = useTheme();
  const glass =
    Platform.OS === "ios" &&
    isGlassEffectAPIAvailable() &&
    isLiquidGlassAvailable();
  const blur =
    Platform.OS === "ios" ||
    (Platform.OS === "web" &&
      typeof CSS !== "undefined" &&
      CSS.supports("backdrop-filter", "blur(1px)"));
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: round,
          overflow: "hidden",
          backgroundColor: blur ? inset : solid,
        },
      ]}
    >
      {glass ? (
        <GlassView
          style={StyleSheet.absoluteFill}
          glassEffectStyle="clear"
          colorScheme={light ? "light" : "dark"}
        />
      ) : blur ? (
        <BlurView
          intensity={size.blur}
          tint={light ? "light" : "dark"}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <LinearGradient
        colors={material.tabBar}
        style={[
          StyleSheet.absoluteFill,
          {
            borderWidth: 1,
            borderRadius: round,
            borderColor: glassEdge,
            borderTopColor: edge,
          },
        ]}
      />
    </View>
  );
}
export function Box({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID?: string;
}) {
  const { common, material, light } = useTheme();
  return (
    <View style={common.panel} testID={testID}>
      {!light && (
        <LinearGradient
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: radius.card }]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.68, y: 1 }}
          colors={material.reflections}
          locations={[0, 0.42, 1]}
        />
      )}
      {children}
    </View>
  );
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
  const {
    common,
    accent,
    focusRing,
    glassEdge,
    ink,
    muted,
    light,
    inset,
    strong,
    edge,
    placeholder,
  } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <Text style={[common.label, { fontFamily: font.medium, fontSize: 14 }]}>
          {label}
        </Text>
      )}
      <View
        style={[
          common.row,
          {
            paddingHorizontal: 14,
            minHeight: size.control,
            borderRadius: radius.input,
            borderWidth: 1,
            paddingRight: secureTextEntry ? 4 : 14,
            backgroundColor: focused ? strong : inset,
            borderColor: focused ? focusRing : glassEdge,
            borderTopColor: focused ? focusRing : edge,
          },
        ]}
      >
        {icon && (
          <Ionicons
            aria-hidden
            name={icon}
            color={focused ? accent : muted}
            size={20}
          />
        )}
        <TextInput
          accessibilityLabel={label ?? props.placeholder}
          autoCapitalize="none"
          keyboardAppearance={light ? "light" : "dark"}
          placeholderTextColor={placeholder}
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
              fontFamily: font.regular,
              minWidth: 0,
              minHeight: size.control - 2,
              color: ink,
              fontSize: 16,
              paddingVertical: 12,
              paddingHorizontal: 0,
              textAlignVertical: props.multiline ? "top" : "center",
            },
            Platform.OS === "web" && {
              outlineWidth: 0,
              outlineColor: "transparent",
              outlineStyle: "solid",
            },
            style,
          ]}
          {...props}
        />
        {secureTextEntry && (
          <Press
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Скрыть пароль" : "Показать пароль"}
            onPress={() => setRevealed(!revealed)}
            style={[
              common.center,
              {
                width: size.target,
                height: size.target,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Ionicons
              name={revealed ? "eye-off-outline" : "eye-outline"}
              size={21}
              color={muted}
            />
          </Press>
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
  composeAction = false,
  lavender = false,
  destructive = false,
  liked,
  arrow = false,
}: {
  label: string;
  run: () => unknown;
  soft?: boolean;
  compact?: boolean;
  icon?: IconName;
  disabled?: boolean;
  accessibilityLabel?: string;
  composeAction?: boolean;
  lavender?: boolean;
  destructive?: boolean;
  liked?: boolean;
  arrow?: boolean;
}) {
  const t = useTheme();
  const { common } = t;
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const color = destructive
    ? t.danger
    : liked
      ? t.reaction
      : soft
        ? t.ink
        : composeAction
          ? t.onCompose
          : t.onAccent;
  const { material } = t;
  const colors = !soft
    ? composeAction
      ? material.compose
      : material.primary
    : liked
      ? material.reaction
      : lavender
        ? material.raised
        : material.secondary;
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
      <Press
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        aria-pressed={liked}
        accessibilityState={{
          busy,
          disabled: busy || disabled,
          selected: liked,
        }}
        disabled={busy || disabled}
        onPress={press}
        style={[
          soft ? common.lifted : common.action,
          { borderRadius: radius.pill },
        ]}
      >
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: soft ? (t.light ? 0.08 : 0.36) : 1, y: soft ? 1 : 0.45 }}
          style={[
            common.row,
            {
              borderRadius: radius.pill,
              minWidth: size.target,
              minHeight: compact ? size.target : size.control,
              paddingHorizontal: arrow
                ? 40
                : !label
                  ? 0
                  : compact
                    ? space.md
                    : space.lg,
              paddingVertical: 8,
              gap: 6,
              justifyContent: "center",
              borderWidth: 1,
              borderColor: soft ? t.glassEdge : material.primaryEdge,
              borderTopColor: soft || t.light ? t.edge : t.focusRing,
              backgroundColor: soft ? t.inset : t.primaryStart,
            },
          ]}
        >
          {(!soft || !t.light) && (
            <LinearGradient
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]}
              start={{ x: 0, y: 0 }}
              end={{ x: t.light ? 0 : soft ? 0.13 : 0.26, y: 1 }}
              colors={soft ? material.reflection : material.highlight}
              locations={t.light ? [0, 0.42] : [0, 0.34, 0.67, 1]}
            />
          )}
          {busy && (
            <ActivityIndicator style={StyleSheet.absoluteFill} color={color} />
          )}
          <View
            style={[
              common.row,
              {
                justifyContent: "center",
                flexShrink: 1,
                opacity: busy ? 0 : 1,
              },
            ]}
          >
            {icon && (
              <Reaction active={!!liked}>
                <Ionicons name={icon} size={compact ? 19 : 21} color={color} />
              </Reaction>
            )}
            {!!label && (
              <Text
                style={{
                  textAlign: "center",
                  color,
                  flexShrink: 1,
                  fontFamily: font.bold,
                  fontSize: compact ? 14 : 15,
                  lineHeight: 20,
                }}
              >
                {label}
              </Text>
            )}
          </View>
          {arrow && !busy && (
            <Ionicons
              style={{ position: "absolute", right: 16 }}
              name="arrow-forward"
              size={20}
              color={color}
            />
          )}
        </LinearGradient>
      </Press>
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
  const { common, material, edge, light } = useTheme();
  const [width, measure] = useState(0);
  const progress = React.useRef(new Animated.Value(index)).current;
  const reduce = useReducedMotion();
  React.useEffect(() => {
    if (reduce) {
      progress.setValue(index);
      return;
    }
    const anim = Animated.timing(progress, {
      toValue: index,
      duration: timing.slide,
      easing: soften,
      useNativeDriver: native,
    });
    anim.start();
    return () => anim.stop();
  }, [index, progress, reduce]);
  return (
    <View
      style={[StyleSheet.absoluteFill, { margin: inset }]}
      pointerEvents="none"
      onLayout={(e) => measure(e.nativeEvent.layout.width / count)}
    >
      {width > 0 && (
        <Animated.View
          style={[
            common.active,
            {
              height: "100%",
              width,
              borderRadius: radius.pill,
              transform: [{ translateX: Animated.multiply(progress, width) }],
            },
          ]}
        >
          <LinearGradient
            colors={material.selected}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0.8 }}
            style={{
              flex: 1,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: material.activeEdge,
              borderTopColor: edge,
            }}
          >
            {!light && (
              <LinearGradient
                colors={material.highlight}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.24, y: 1 }}
                locations={[0, 0.32, 0.68, 1]}
                style={[
                  StyleSheet.absoluteFill,
                  { borderRadius: radius.pill, opacity: 0.57 },
                ]}
              />
            )}
          </LinearGradient>
        </Animated.View>
      )}
    </View>
  );
}
export function Segmented({
  items,
  index,
  select,
  disabled = false,
}: {
  items: string[];
  index: number;
  select: (i: number) => void;
  disabled?: boolean;
}) {
  const { ink, common, muted, inset, line, edge } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        padding: 3,
        borderRadius: radius.pill,
        backgroundColor: inset,
        borderWidth: 1,
        borderColor: line,
        borderTopColor: edge,
      }}
    >
      <Slider index={index} count={items.length} inset={3} />
      {items.map((item, i) => (
        <Press
          key={item}
          accessibilityRole="tab"
          accessibilityState={{ selected: index === i }}
          disabled={disabled}
          onPress={() => select(i)}
          style={[
            common.grow,
            common.center,
            {
              minHeight: size.target,
              borderRadius: radius.pill,
              paddingVertical: 6,
            },
          ]}
        >
          <Text
            style={[
              common.label,
              {
                textAlign: "center",
                fontSize: items.length > 2 ? 14 : 15,
                fontFamily: index === i ? font.bold : font.medium,
                color: index === i ? ink : muted,
              },
            ]}
          >
            {item}
          </Text>
        </Press>
      ))}
    </View>
  );
}

export function Dialog({
  children,
  close,
}: {
  children: React.ReactNode;
  close: () => void;
}) {
  const { common, scrim } = useTheme();
  const reduce = useReducedMotion();
  return (
    <Modal
      transparent
      animationType={reduce ? "none" : "fade"}
      onRequestClose={close}
    >
      <View
        style={[
          common.center,
          { flex: 1, padding: 20, backgroundColor: scrim },
        ]}
      >
        <View
          accessibilityViewIsModal
          style={{ width: "100%", maxWidth: 400, maxHeight: "90%" }}
        >
          <Appear sheet>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={common.sheet}
            >
              {children}
            </ScrollView>
          </Appear>
        </View>
      </View>
    </Modal>
  );
}

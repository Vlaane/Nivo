import React, { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  StyleSheet,
  Platform,
  Text,
  Pressable,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
export type Session = { id: number; token: string };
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

export const ink = "#161D38",
  blue = "#304FE8",
  muted = "#606D89",
  paper = "#F3F5FC",
  line = "#E1E5F0";
export const font = {
  regular: "Manrope_400Regular",
  medium: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
  heavy: "Manrope_800ExtraBold",
};
export const common = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  panel: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: line,
    padding: 18,
    borderRadius: 22,
    gap: 14,
  },
  label: { fontFamily: font.bold, color: ink, fontSize: 15 },
  body: { fontFamily: font.regular, color: ink, fontSize: 16, lineHeight: 24 },
  hint: { fontFamily: font.medium, color: muted, fontSize: 14, lineHeight: 21 },
  link: { fontFamily: font.bold, color: blue, fontSize: 15 },
  error: {
    fontFamily: font.medium,
    color: "#AE2443",
    fontSize: 14,
    lineHeight: 20,
  },
});

type IconName = React.ComponentProps<typeof Ionicons>["name"];
export function Brand({ light = false }: { light?: boolean }) {
  const color = light ? "white" : blue;
  return (
    <View style={[common.row, { gap: 9 }]}>
      <View
        style={{
          width: 34,
          height: 34,
          alignItems: "center",
          justifyContent: "center",
          transform: [{ rotate: "-32deg" }],
        }}
      >
        <View
          style={{
            width: 23,
            height: 23,
            borderRadius: 12,
            borderWidth: 3,
            borderColor: color,
          }}
        />
        <View
          style={{
            position: "absolute",
            width: 37,
            height: 14,
            borderRadius: 18,
            borderWidth: 2,
            borderColor: color,
          }}
        />
        <View
          style={{
            position: "absolute",
            right: 1,
            top: 7,
            width: 8,
            height: 8,
            backgroundColor: "#FFB644",
            borderRadius: 4,
          }}
        />
      </View>
      <Text
        style={{
          fontFamily: font.heavy,
          fontSize: 23,
          letterSpacing: -1,
          color,
        }}
      >
        SocialApp
      </Text>
    </View>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  const colors = [
    ["#E0E7FF", blue],
    ["#FFE7D7", "#9E4821"],
    ["#D6F1EF", "#196963"],
    ["#F0E2FF", "#733ABC"],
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
  return (
    <Text
      style={{
        fontFamily: font.heavy,
        fontSize: 30,
        color: ink,
        letterSpacing: -1,
      }}
    >
      {children}
    </Text>
  );
}

export function Box({ children }: { children: React.ReactNode }) {
  return <View style={common.panel}>{children}</View>;
}

export function Field({
  label,
  icon,
  style,
  secureTextEntry,
  ...props
}: TextInputProps & { label?: string; icon?: IconName }) {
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
            backgroundColor: focused ? "#FFF" : "#F8F9FD",
            borderColor: focused ? blue : line,
          },
        ]}
      >
        {icon && (
          <Ionicons name={icon} color={focused ? blue : muted} size={20} />
        )}
        <TextInput
          accessibilityLabel={label ?? props.placeholder}
          autoCapitalize="none"
          placeholderTextColor="#747F98"
          selectionColor={blue}
          secureTextEntry={secureTextEntry && !revealed}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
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
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const color = soft ? blue : "white";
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
            minHeight: compact ? 42 : 52,
            paddingHorizontal: compact ? 12 : 16,
            paddingVertical: 9,
            justifyContent: "center",
            gap: 7,
            borderRadius: compact ? 12 : 15,
            opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
            backgroundColor: soft ? "#EBEFFF" : blue,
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

import React from "react";
import {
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
  });
  const data = await r.json();
  if (!r.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Проверьте заполнение полей",
    );
  return data;
}
export const ink = "#182749",
  blue = "#305be8";
export function Title({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{ fontWeight: "800", fontSize: 29, color: ink, letterSpacing: -1 }}
    >
      {children}
    </Text>
  );
}
export function Box({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: "white",
        padding: 19,
        borderRadius: 22,
        gap: 13,
      }}
    >
      {children}
    </View>
  );
}
export function Field(props: TextInputProps) {
  return (
    <TextInput
      autoCapitalize="none"
      placeholderTextColor="#64738c"
      style={{
        backgroundColor: "#f2f5fc",
        color: ink,
        fontSize: 16,
        borderRadius: 13,
        padding: 14,
        minHeight: 49,
      }}
      {...props}
    />
  );
}
export function Btn({
  label,
  run,
  soft = false,
}: {
  label: string;
  run: () => unknown;
  soft?: boolean;
}) {
  const [busy, set] = React.useState(false),
    [error, fail] = React.useState("");
  return (
    <View>
      <Pressable
        disabled={busy}
        onPress={async () => {
          set(true);
          fail("");
          try {
            await run();
          } catch (e) {
            fail(e instanceof Error ? e.message : "Повторите попытку");
          } finally {
            set(false);
          }
        }}
        style={({ pressed }) => ({
          padding: 13,
          borderRadius: 14,
          opacity: pressed ? 0.7 : 1,
          backgroundColor: soft ? "#e7edff" : blue,
        })}
      >
        <Text
          style={{
            textAlign: "center",
            color: soft ? blue : "white",
            fontWeight: "700",
            fontSize: 16,
          }}
        >
          {busy ? "…" : label}
        </Text>
      </Pressable>
      {error && (
        <Text
          accessibilityRole="alert"
          style={{ color: "#a22240", marginTop: 8 }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

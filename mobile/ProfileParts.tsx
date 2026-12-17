import { Press, Appear } from "./Motion";
import React, { useState } from "react";
import { Image, Platform, Text, View, Switch } from "react-native";
import {
  api,
  Avatar,
  Btn,
  Box,
  font,
  Landscape,
  Preferences,
  Session,
  useTheme,
} from "./ui";

export const OpenProfile = React.createContext<((id: number) => void) | null>(
  null,
);
export function ProfileLink({
  id,
  name,
  children,
}: {
  id: number;
  name: string;
  children: React.ReactNode;
}) {
  const open = React.useContext(OpenProfile);
  const { common } = useTheme();
  const style = [
    common.row,
    { flex: 1, minWidth: 0, minHeight: 44, borderRadius: 12 },
  ];
  return open ? (
    <Press
      style={style}
      accessibilityRole="button"
      accessibilityLabel={"Профиль · " + name}
      onPress={() => open(id)}
    >
      {children}
    </Press>
  ) : (
    <View style={style}>{children}</View>
  );
}

export type Info = {
  cover: string | null;
  bio: string;
  city: string;
  occupation: string;
  interests: string;
};
export function ProfileHeader({
  displayName,
  avatar,
  info,
  editing = false,
}: {
  displayName: string;
  avatar: string | null;
  info: Info | null;
  editing?: boolean;
}) {
  const { common, paper } = useTheme();
  return (
    <>
      <View style={{ alignItems: "center", gap: 6 }}>
        {info?.cover ? (
          <Image
            source={{ uri: "data:image/jpeg;base64," + info.cover }}
            style={{ width: "100%", height: 112, borderRadius: 18 }}
          />
        ) : (
          <Landscape height={112} />
        )}
        <View
          style={{
            marginTop: -44,
            borderRadius: 48,
            borderWidth: 5,
            borderColor: paper,
          }}
        >
          <Avatar photo={avatar} name={displayName} size={76} />
        </View>
        <Text
          style={[
            common.label,
            {
              fontFamily: font.bold,
              fontSize: 23,
              lineHeight: 29,
              textAlign: "center",
            },
          ]}
        >
          {displayName}
        </Text>
      </View>
      {!editing && info && (
        <>
          {!!info.bio && <Text style={common.body}>{info.bio}</Text>}
          {!!info.interests && (
            <Text style={common.hint}>{info.interests}</Text>
          )}
          {(!!info.city || !!info.occupation) && (
            <Text style={common.hint}>
              {[info.city, info.occupation].filter(Boolean).join(" · ")}
            </Text>
          )}
        </>
      )}
    </>
  );
}

export function ProfileSettings({
  s,
  saved,
}: {
  s: Session;
  saved: (prefs: Preferences) => void;
}) {
  const { common, accent, material } = useTheme();
  const [open, toggle] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function update(key: keyof Preferences, value: boolean) {
    setBusy(true);
    setError("");
    try {
      saved(await api("/settings", s, { [key]: value }, "PATCH"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Btn
        compact
        soft
        icon="settings-outline"
        label={open ? "Свернуть настройки" : "Настройки"}
        run={() => toggle(!open)}
      />
      {open && (
        <Appear sheet>
          <Box>
            {(
              [
                ["light_theme", "Светлая тема"],
                ["public_profile", "Открытый профиль"],
              ] as const
            ).map(([key, title]) => (
              <View key={key} style={[common.between, { minHeight: 44 }]}>
                <Text style={[common.label, { flex: 1 }]}>{title}</Text>
                <Switch
                  accessibilityLabel={title}
                  value={s.settings[key]}
                  disabled={busy}
                  trackColor={{ true: accent, false: material.switchTrack }}
                  thumbColor={material.switchThumb}
                  {...(Platform.OS === "web"
                    ? { activeThumbColor: material.switchThumb }
                    : {})}
                  onValueChange={(value) => update(key, value)}
                />
              </View>
            ))}
            <Text style={common.hint}>
              {s.settings.public_profile
                ? "Профиль и стену видят все, кто вошёл в Nivo. Истории доступны только друзьям."
                : "Сведения и стену видят только друзья. Остальным доступны имя, аватар и кнопка заявки."}
            </Text>
            {!!error && <Text style={common.error}>{error}</Text>}
          </Box>
        </Appear>
      )}
    </>
  );
}

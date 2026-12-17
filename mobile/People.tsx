import { ProfileLink } from "./ProfileParts";
import React, { useState, useEffect } from "react";
import { Text, View, ActivityIndicator } from "react-native";
import { useTheme, api, Session, Avatar, Btn, Field } from "./ui";
type Person = {
  id: number;
  name: string;
  avatar?: string | null;
  relation: "friends" | "sent" | "incoming" | null;
};
export function People({
  s,
  reload,
  revision,
  autoFocus,
}: {
  s: Session;
  reload: () => Promise<void>;
  revision: number;
  autoFocus: boolean;
}) {
  const { common, accent } = useTheme();
  const [term, type] = useState(""),
    [matches, set] = useState<Person[]>(),
    [error, fail] = useState("");
  const q = term.trim();
  useEffect(() => {
    let active = true;
    set(undefined);
    fail("");
    if (!q) return;
    const timer = setTimeout(
      () =>
        api("/people?q=" + encodeURIComponent(q), s)
          .then((data) => {
            if (active) set(data);
          })
          .catch((e) => {
            if (active) fail(e.message);
          }),
      190,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, s, revision]);
  return (
    <>
      <Field
        autoFocus={autoFocus}
        icon="search-outline"
        placeholder="Имя или фамилия"
        maxLength={125}
        value={term}
        autoCorrect={false}
        onChangeText={type}
      />
      {!!q &&
        (error ? (
          <Text style={common.error}>{error}</Text>
        ) : !matches ? (
          <ActivityIndicator color={accent} />
        ) : matches.length === 0 ? (
          <Text style={common.hint}>Никого не нашли</Text>
        ) : (
          matches.map((p) => (
            <View key={p.id} style={common.row}>
              <ProfileLink id={p.id} name={p.name}>
                <Avatar photo={p.avatar} name={p.name} />
                <Text style={[common.label, { flex: 1 }]}>{p.name}</Text>
              </ProfileLink>
              {p.relation ? (
                <Text style={common.hint}>
                  {
                    {
                      friends: "В друзьях",
                      sent: "Отправлено",
                      incoming: "Входящая",
                    }[p.relation]
                  }
                </Text>
              ) : (
                <Btn
                  compact
                  label="Добавить"
                  run={async () => {
                    await api("/people/" + p.id + "/invite", s, {});
                    await reload();
                  }}
                />
              )}
            </View>
          ))
        ))}
    </>
  );
}

import { Card, Machine } from "./Moments";
import { Feed, Friends } from "./Social";
import React, { useState, useEffect } from "react";
import {
  ScrollView,
  Text,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { api, Session, Title, Box, Field, Btn, blue, ink } from "./ui";

function Auth({ enter }: { enter: (s: Session) => void }) {
  const [email, E] = useState(""),
    [password, P] = useState(""),
    [signup, S] = useState(true);
  return (
    <>
      <View style={{ marginVertical: 32, gap: 9 }}>
        <Title>Свои люди</Title>
        <Text style={{ color: ink, fontSize: 17 }}>
          Делитесь моментами с друзьями
        </Text>
      </View>
      <Box>
        <Title>{signup ? "Регистрация" : "Вход"}</Title>
        <Field
          placeholder="Email"
          keyboardType="email-address"
          value={email}
          onChangeText={E}
        />
        <Field
          placeholder="Пароль · от 8 символов"
          secureTextEntry
          value={password}
          onChangeText={P}
        />
        <Btn
          key={String(signup)}
          label={signup ? "Создать аккаунт" : "Войти"}
          run={async () =>
            enter(
              await api(signup ? "/register" : "/login", undefined, {
                email: email.trim(),
                password,
              }),
            )
          }
        />
        <Btn
          soft
          label={signup ? "Уже есть аккаунт" : "Зарегистрироваться"}
          run={() => S(!signup)}
        />
      </Box>
    </>
  );
}
function Profile({ s, exit }: { s: Session; exit: () => void }) {
  const path = "/profiles/" + s.id;
  const [name, N] = useState(""),
    [bio, B] = useState(""),
    [status, T] = useState("");
  function fill(p: { name: string; bio: string }) {
    N(p.name);
    B(p.bio);
  }
  useEffect(() => {
    api(path, s)
      .then(fill)
      .catch((e) => T(e.message));
  }, []);
  return (
    <Box>
      <Title>Профиль</Title>
      <Field
        value={name}
        onChangeText={(v) => {
          N(v);
          T("");
        }}
        placeholder="Имя"
        maxLength={60}
      />
      <Field
        multiline
        value={bio}
        onChangeText={(v) => {
          B(v);
          T("");
        }}
        placeholder="О себе"
        maxLength={400}
      />
      <Btn
        label="Сохранить"
        run={async () => {
          fill(await api(path, s, { name, bio }, "PUT"));
          T("Сохранено");
        }}
      />
      <Text>{status}</Text>
      <Btn
        soft
        label="Выйти"
        run={async () => {
          await api("/logout", s, undefined, "POST");
          exit();
        }}
      />
    </Box>
  );
}
export default function App() {
  const [playing, animate] = useState(false);
  const done = React.useCallback(() => animate(false), []);
  const [tab, V] = useState("Лента");
  const [s, set] = useState<Session>();
  if (playing) return <Machine done={done} />;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#eff3fb" }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              width: "100%",
              maxWidth: 540,
              alignSelf: "center",
              padding: 18,
              gap: 16,
            }}
          >
            <Text
              style={{
                fontSize: 21,
                fontWeight: "900",
                color: blue,
                marginVertical: 12,
              }}
            >
              ◉ SocialApp
            </Text>
            {s ? (
              <>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  {["Лента", "Друзья", "Карточка", "Профиль"].map((t) => (
                    <Text
                      key={t}
                      accessibilityRole="button"
                      onPress={() => V(t)}
                      style={{
                        paddingVertical: 12,
                        fontWeight: "700",
                        color: t === tab ? blue : ink,
                        borderBottomWidth: t === tab ? 3 : 0,
                        borderBottomColor: blue,
                      }}
                    >
                      {t}
                    </Text>
                  ))}
                </View>
                {tab === "Лента" ? (
                  <Feed s={s} />
                ) : tab === "Друзья" ? (
                  <Friends s={s} />
                ) : tab === "Карточка" ? (
                  <Card />
                ) : (
                  <Profile
                    s={s}
                    exit={() => {
                      V("Лента");
                      set(undefined);
                    }}
                  />
                )}
              </>
            ) : (
              <Auth
                enter={(session) => {
                  set(session);
                  animate(true);
                }}
              />
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

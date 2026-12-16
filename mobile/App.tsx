import {
  OpenProfile,
  ProfileHeader,
  ProfileSettings,
  Info,
} from "./ProfileParts";
import { Visitor } from "./Visitor";
import { TabInset } from "./Page";
import { pickPhoto } from "./media";
import { Groups } from "./Groups";

import { Lora_700Bold } from "@expo-google-fonts/lora/700Bold";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Keyboard,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFonts } from "expo-font";
import { Manrope_400Regular } from "@expo-google-fonts/manrope/400Regular";
import { Manrope_600SemiBold } from "@expo-google-fonts/manrope/600SemiBold";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { Machine } from "./Moments";
import { Feed, Friends, emptyDraft } from "./Social";
import {
  useTheme,
  themes,
  ThemeContext,
  api,
  Avatar,
  Brand,
  Session,
  Title,
  Box,
  Field,
  Btn,
  Preferences,
  Glass,
  Slider,
  font,
} from "./ui";

function Auth({ enter }: { enter: (session: Session) => void }) {
  const { common, paper, ink, muted } = useTheme();
  const { width, height } = useWindowDimensions();
  const wide = width >= 850;
  const phone = width < 540;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [signup, setSignup] = useState(true);
  const [sending, setSending] = useState(false);

  async function submit() {
    if (!email.trim().includes("@"))
      throw Error("Введите адрес электронной почты");
    if (password.length < 8)
      throw Error("В пароле должно быть хотя бы 8 символов");
    setSending(true);
    try {
      const next = await api(signup ? "/register" : "/login", undefined, {
        email: email.trim(),
        password,
      });
      if (next.challenge) {
        setChallenge(next.challenge);
        setCode("");
      } else enter(next);
    } finally {
      setSending(false);
    }
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        flexGrow: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: phone ? 20 : 32,
        backgroundColor: paper,
      }}
    >
      <View
        style={{
          maxWidth: wide ? 1060 : 470,
          width: "100%",
          flexDirection: wide ? "row" : "column",
          alignItems: "center",
          gap: wide ? 50 : 20,
        }}
      >
        <View
          style={{ width: wide ? "51%" : "100%", gap: width < 360 ? 10 : 17 }}
        >
          <Brand />

          <Text
            style={{
              fontFamily: font.heavy,
              color: ink,
              fontSize: wide ? 44 : 30,
              lineHeight: wide ? 51 : 36,
              letterSpacing: -1,
            }}
          >
            {challenge ? "Почти готово" : "Ближе к своим"}
          </Text>
          {!challenge && (wide || height > 770) && (
            <Text style={[common.body, { marginTop: -10, color: muted }]}>
              Делитесь историями и открытками в кругу друзей.
            </Text>
          )}
        </View>
        <View
          style={{
            width: wide ? "43%" : "100%",
            padding: wide ? 30 : 0,
            gap: 16,
            ...(wide ? common.panel : {}),
          }}
        >
          {challenge ? (
            <>
              <Title>Проверьте почту</Title>
              <Text style={common.hint}>
                Введите код из письма для {email.trim()}. Код действует 10
                минут.
              </Text>
              <Field
                label="Код из письма"
                placeholder="6 цифр"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChangeText={(v) => setCode(v.replace(/[^0-9]/g, ""))}
              />
              <Btn
                key={challenge}
                label="Подтвердить"
                disabled={code.length !== 6 || sending}
                run={async () =>
                  enter(await api("/verify", undefined, { challenge, code }))
                }
              />
              <Btn soft label="Отправить код ещё раз" run={submit} />
              <Btn
                soft
                label="Изменить адрес"
                disabled={sending}
                run={() => setChallenge("")}
              />
            </>
          ) : (
            <>
              <View
                style={[
                  common.row,
                  {
                    padding: 4,
                    borderRadius: 28,
                    gap: 3,
                  },
                ]}
              >
                <Glass />
                <Slider index={signup ? 0 : 1} count={2} inset={4} />
                {["Регистрация", "Войти"].map((item, i) => {
                  const selected = signup === (i === 0);
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="tab"
                      accessibilityState={{ selected }}
                      disabled={sending}
                      onPress={() => setSignup(i === 0)}
                      style={{
                        flex: 1,
                        borderRadius: 24,

                        paddingVertical: 12,
                      }}
                    >
                      <Text
                        style={[
                          common.label,
                          {
                            textAlign: "center",
                            color: selected ? ink : muted,
                          },
                        ]}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Field
                label="Электронная почта"
                placeholder="Email"
                icon="mail-outline"
                autoComplete="email"
                autoCorrect={false}
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <Field
                label="Пароль"
                placeholder={signup ? "От 8 символов" : "Введите пароль"}
                icon="lock-closed-outline"
                secureTextEntry
                autoComplete={signup ? "new-password" : "current-password"}
                maxLength={128}
                value={password}
                onChangeText={setPassword}
              />
              <View style={{ marginTop: 6 }}>
                <Btn
                  key={String(signup)}
                  label={signup ? "Создать аккаунт" : "Войти"}
                  run={submit}
                />
              </View>
            </>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

type Details = Info & { name: string; surname: string; avatar: string | null };
function Profile({
  draft,
  setDraft,
  s,
  exit,
  profile,
  settingsSaved,
  saved,
  reload,
  error,
}: {
  s: Session;
  exit: () => void;
  draft: ReturnType<typeof emptyDraft>;
  setDraft: React.Dispatch<React.SetStateAction<ReturnType<typeof emptyDraft>>>;
  profile?: Details;
  settingsSaved: (prefs: Preferences) => void;
  saved: (p: Details) => void;
  reload: () => Promise<void>;
  error: string;
}) {
  const { common, accent } = useTheme();
  const [editing, show] = useState(false);
  const [changes, setChanges] = useState<Details>();
  const [success, setSuccess] = useState(false);
  const value = changes ?? profile;
  function edit(update: Partial<Details>) {
    if (value) setChanges({ ...value, ...update });
    setSuccess(false);
  }
  async function save() {
    if (!value?.name.trim()) throw Error("Укажите имя");
    const result = await api(
      "/profiles/" + s.id,
      s,
      {
        ...value,
        avatar: value.avatar === profile?.avatar ? undefined : value.avatar,
        cover: value.cover === profile?.cover ? undefined : value.cover,
      },
      "PUT",
    );
    saved(result);
    setChanges((current) => (current === value ? undefined : current));
    setSuccess(true);
  }
  const displayName = [value?.name, value?.surname].filter(Boolean).join(" ");
  return (
    <Feed
      s={s}
      mine
      avatar={value?.avatar}
      name={displayName}
      draft={draft}
      setDraft={setDraft}
      title="Профиль"
      header={
        <>
          {value ? (
            <Box>
              <ProfileHeader
                displayName={displayName}
                avatar={value.avatar}
                info={value}
                editing={editing}
              />
              <Btn
                compact
                soft
                label={editing ? "Свернуть профиль" : "Редактировать профиль"}
                run={() => show(!editing)}
              />
              {editing && (
                <>
                  {(["avatar", "cover"] as const).map((key) => (
                    <View key={key} style={common.between}>
                      <Btn
                        compact
                        soft
                        icon="image-outline"
                        label={
                          key === "avatar"
                            ? "Изменить аватар"
                            : "Изменить обложку"
                        }
                        run={async () => {
                          const photo = await pickPhoto();
                          if (photo) edit({ [key]: photo });
                        }}
                      />
                      {value[key] && (
                        <Btn
                          compact
                          soft
                          icon="trash-outline"
                          label=""
                          accessibilityLabel={
                            key === "avatar"
                              ? "Убрать аватар"
                              : "Убрать обложку"
                          }
                          run={() => edit({ [key]: null })}
                        />
                      )}
                    </View>
                  ))}
                  <Field
                    label="Имя"
                    value={value.name}
                    onChangeText={(name) => edit({ name })}
                    placeholder="Имя"
                    maxLength={60}
                    autoCapitalize="words"
                  />
                  <Field
                    label="Фамилия"
                    placeholder="Фамилия"
                    value={value.surname}
                    maxLength={60}
                    autoCapitalize="words"
                    onChangeText={(surname) => edit({ surname })}
                  />
                  <Field
                    label="О себе"
                    multiline
                    value={value.bio}
                    onChangeText={(bio) => edit({ bio })}
                    placeholder="О себе"
                    style={{ minHeight: 96 }}
                    maxLength={400}
                    autoCapitalize="sentences"
                  />
                  <Field
                    label="Город"
                    placeholder="Город"
                    icon="location-outline"
                    value={value.city}
                    maxLength={80}
                    onChangeText={(city) => edit({ city })}
                    autoCapitalize="words"
                  />
                  <Field
                    label="Чем занимаюсь"
                    placeholder="Профессия или занятие"
                    icon="briefcase-outline"
                    value={value.occupation}
                    maxLength={100}
                    onChangeText={(occupation) => edit({ occupation })}
                    autoCapitalize="sentences"
                  />
                  <Field
                    label="Интересы"
                    placeholder="Музыка, книги, путешествия"
                    multiline
                    value={value.interests}
                    maxLength={200}
                    onChangeText={(interests) => edit({ interests })}
                    autoCapitalize="sentences"
                  />
                  <Btn label="Сохранить" run={save} />
                  {success && !changes && (
                    <Text accessibilityLiveRegion="polite" style={common.hint}>
                      Сохранено
                    </Text>
                  )}
                </>
              )}
            </Box>
          ) : error ? (
            <Box>
              <Text style={common.error}>{error}</Text>
              <Btn label="Попробовать снова" run={reload} />
            </Box>
          ) : (
            <ActivityIndicator color={accent} />
          )}
          <ProfileSettings s={s} saved={settingsSaved} />
          <Btn
            soft
            icon="log-out-outline"
            label="Выйти"
            run={async () => {
              await api("/logout", s, undefined, "POST");
              exit();
            }}
          />
          <Text style={[common.label, { fontSize: 21 }]}>Моя стена</Text>
        </>
      }
    />
  );
}

const tabs = [
  { title: "Лента", icon: "home-outline", active: "home" },
  { title: "Друзья", icon: "people-outline", active: "people" },

  { title: "Группы", icon: "planet-outline", active: "planet" },
  { title: "Профиль", icon: "person-circle-outline", active: "person-circle" },
] as const;
type Tab = (typeof tabs)[number]["title"];

function Home({
  s,
  exit,
  settingsSaved,
}: {
  s: Session;
  exit: () => void;
  settingsSaved: (prefs: Preferences) => void;
}) {
  const [visitor, visit] = useState<number>();
  const [friendRevision, refreshFriends] = useState(0);
  function openProfile(uid: number) {
    Keyboard.dismiss();
    if (uid === s.id) setTab("Профиль");
    else visit(uid);
  }
  const { common, paper, line, ink, muted } = useTheme();
  const bottom = Math.max(6, useSafeAreaInsets().bottom);
  const [barHeight, setBarHeight] = useState(70);
  const wide = useWindowDimensions().width >= 790;
  const [pending, setPending] = useState(0);
  const pollId = React.useRef(0);
  const updateCount = React.useCallback((count: number) => {
    pollId.current++;
    setPending(count);
  }, []);
  useEffect(() => {
    async function refresh() {
      if (AppState.currentState === "background") return;
      const id = ++pollId.current;
      try {
        const data = await api("/friends/incoming-count", s);
        if (id === pollId.current) setPending(data.pending);
      } catch {
        /* Keep the last known count while offline. */
      }
    }
    void refresh();
    const interval = setInterval(refresh, 20000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      pollId.current++;
      clearInterval(interval);
      listener.remove();
    };
  }, [s, friendRevision]);
  const [invite, setInvite] = useState(false);
  const [tab, setTab] = useState<Tab>("Лента");
  const [profile, setProfile] = useState<Details>();
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(emptyDraft);
  const loadProfile = React.useCallback(async () => {
    setError("");
    try {
      setProfile(await api("/profiles/" + s.id, s));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [s]);
  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);
  const name =
    [profile?.name, profile?.surname].filter(Boolean).join(" ") || "Участник";
  const navigation = (
    <View
      onLayout={
        wide ? undefined : (e) => setBarHeight(e.nativeEvent.layout.height)
      }
      style={
        wide
          ? [common.row, { padding: 6, width: 550, gap: 0 }]
          : [styles.bottom, { bottom }]
      }
    >
      <Glass radius={34} />
      <Slider
        count={tabs.length}
        index={tabs.findIndex((x) => x.title === tab)}
        inset={6}
      />
      {tabs.map(({ title, icon, active }) => {
        const selected = tab === title;
        const color = selected ? ink : muted;
        return (
          <Pressable
            key={title}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={title}
            accessibilityHint={
              title === "Друзья" && pending
                ? "Входящих заявок: " + pending
                : undefined
            }
            onPress={() => {
              setInvite(false);
              setTab(title);
            }}
            style={({ pressed }) => [
              styles.tab,
              { flex: 1 },
              wide && styles.desktopTab,

              pressed && { opacity: 0.6 },
            ]}
          >
            <View>
              <Ionicons
                name={selected ? active : icon}
                size={wide ? 21 : 24}
                color={color}
              />
              {title === "Друзья" && pending > 0 && (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: -5,
                    left: 14,
                    minWidth: 17,
                    height: 17,
                    paddingHorizontal: 4,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#e52945",
                    borderRadius: 10,
                  }}
                >
                  <Text
                    style={{
                      color: "white",
                      fontSize: 11,
                      lineHeight: 14,
                      fontFamily: font.heavy,
                    }}
                  >
                    {pending > 99 ? "99+" : pending}
                  </Text>
                </View>
              )}
            </View>
            <Text
              style={{ fontFamily: font.bold, fontSize: wide ? 14 : 11, color }}
            >
              {title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  return (
    <>
      {wide ? (
        <View
          style={[
            styles.top,
            { backgroundColor: paper, borderBottomColor: line },
          ]}
        >
          <View style={[common.between, { width: "100%", maxWidth: 1040 }]}>
            <Brand />
            {navigation}
          </View>
        </View>
      ) : (
        <View
          style={[
            common.between,
            { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 4 },
          ]}
        >
          <Brand />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Открыть профиль"
            onPress={() => setTab("Профиль")}
          >
            <Avatar photo={profile?.avatar} name={name} size={44} />
          </Pressable>
        </View>
      )}
      <OpenProfile.Provider value={openProfile}>
        <TabInset.Provider value={wide ? 0 : barHeight + bottom}>
          {tab === "Лента" && (
            <Feed
              s={s}
              draft={draft}
              setDraft={setDraft}
              name={name}
              avatar={profile?.avatar}
              openFriends={() => {
                setInvite(true);
                setTab("Друзья");
              }}
            />
          )}
          {tab === "Друзья" && (
            <Friends
              s={s}
              initialInvite={invite}
              friendRevision={friendRevision}
              onCount={updateCount}
              pending={pending}
            />
          )}

          {tab === "Группы" && (
            <Groups s={s} name={name} avatar={profile?.avatar} />
          )}
          {tab === "Профиль" && (
            <Profile
              draft={draft}
              setDraft={setDraft}
              s={s}
              exit={exit}
              profile={profile}
              settingsSaved={settingsSaved}
              saved={setProfile}
              reload={loadProfile}
              error={error}
            />
          )}
        </TabInset.Provider>
      </OpenProfile.Provider>
      {visitor !== undefined && (
        <Visitor
          uid={visitor}
          s={s}
          close={() => visit(undefined)}
          changed={() => refreshFriends((n) => n + 1)}
        />
      )}
      {!wide && navigation}
    </>
  );
}

export default function App() {
  const [loaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    Lora_700Bold,
    ...Ionicons.font,
  });
  const [playing, setPlaying] = useState(false);
  const done = React.useCallback(() => setPlaying(false), []);
  const [session, setSession] = useState<Session>();
  const theme = session?.settings.light_theme ? themes.light : themes.dark;
  const { accent, paper } = theme;
  if (!loaded && !fontError)
    return <ActivityIndicator style={{ flex: 1 }} color={accent} />;
  if (playing) return <Machine done={done} />;
  return (
    <ThemeContext.Provider value={theme}>
      <SafeAreaProvider>
        <StatusBar barStyle={theme.light ? "dark-content" : "light-content"} />
        <SafeAreaView
          edges={session ? ["top", "left", "right"] : undefined}
          style={{ flex: 1, backgroundColor: paper }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{ flex: 1, backgroundColor: paper }}
          >
            {session ? (
              <View style={{ flex: 1 }}>
                <Home
                  s={session}
                  settingsSaved={(settings) =>
                    setSession((current) =>
                      current?.token === session.token
                        ? { ...current, settings }
                        : current,
                    )
                  }
                  exit={() => setSession(undefined)}
                />
              </View>
            ) : (
              <Auth
                enter={(next) => {
                  setSession(next);
                  setPlaying(true);
                }}
              />
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  bottom: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 5,
    flexDirection: "row",
    padding: 6,
    borderRadius: 34,
    backgroundColor: "transparent",
  },
  tab: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 6,
  },
  desktopTab: {
    flexDirection: "row",
    paddingHorizontal: 4,
    paddingVertical: 12,
    borderRadius: 14,
    gap: 7,
  },
  top: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    alignItems: "center",

    borderBottomWidth: 1,
  },
});

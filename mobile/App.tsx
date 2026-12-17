import {
  OpenProfile,
  ProfileHeader,
  ProfileSettings,
  Info,
} from "./ProfileParts";
import { Visitor } from "./Visitor";
import { TabInset, TabRefresh } from "./Page";
import { pickPhoto } from "./media";
import { Groups } from "./Groups";

import { Lora_600SemiBold } from "@expo-google-fonts/lora/600SemiBold";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Appearance,
  AppState,
  Keyboard,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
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
import { Onest_400Regular } from "@expo-google-fonts/onest/400Regular";
import { Onest_600SemiBold } from "@expo-google-fonts/onest/600SemiBold";
import { Onest_700Bold } from "@expo-google-fonts/onest/700Bold";
import { Onest_500Medium } from "@expo-google-fonts/onest/500Medium";
import { Machine } from "./Moments";
import { Feed, Friends, emptyDraft } from "./Social";
import {
  useTheme,
  themes,
  ThemeContext,
  api,
  Brand,
  Session,
  Title,
  Box,
  Field,
  Btn,
  Preferences,
  Glass,
  Slider,
  Segmented,
  font,
} from "./ui";

import { MotionProvider, Press } from "./Motion";
import { AmbientBackdrop } from "./AmbientBackdrop";
import { NightArc } from "./NightArc";
import * as SystemUI from "expo-system-ui";

function Auth({ enter }: { enter: (session: Session) => void }) {
  const { common, ink, muted } = useTheme();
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
        paddingHorizontal: phone ? (width < 360 ? 20 : 28) : 32,
        paddingVertical: 24,
      }}
    >
      <View
        style={{
          maxWidth: wide ? 1060 : 470,
          width: "100%",
          flexDirection: wide ? "row" : "column",
          alignItems: "center",
          gap: wide ? 50 : 26,
        }}
      >
        <View
          style={{ width: wide ? "51%" : "100%", gap: width < 360 ? 10 : 17 }}
        >
          <View style={{ marginBottom: height > 650 ? 10 : 0 }}>
            <Brand large />
          </View>

          <Text
            style={{
              fontFamily: font.bold,
              color: ink,
              fontSize: wide ? 44 : 30,
              lineHeight: wide ? 51 : 36,
              letterSpacing: -0.55,
            }}
          >
            {challenge ? "Почти готово" : "Ближе к своим"}
          </Text>
          {!challenge && (wide || height > 550) && (
            <Text
              style={[
                common.body,
                {
                  marginTop: width < 360 ? -4 : -8,
                  color: muted,
                  maxWidth: wide ? 420 : 292,
                },
              ]}
            >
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
              <Segmented
                items={["Регистрация", "Войти"]}
                disabled={sending}
                index={signup ? 0 : 1}
                select={(i) => setSignup(i === 0)}
              />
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
                  arrow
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
      refreshHeader={reload}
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
          <Text style={common.section}>Моя стена</Text>
        </>
      }
    />
  );
}

const tabs = [
  { title: "Лента", icon: "home-outline", active: "home" },
  { title: "Друзья", icon: "people-outline", active: "people" },

  { title: "Группы", icon: "share-social-outline", active: "share-social" },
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
  const {
    common,
    surface,
    line,
    ink,
    accent,
    badge,
    icon: inactive,
    light,
  } = useTheme();
  const bottom = Math.max(14, useSafeAreaInsets().bottom);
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
  const [refreshVersion, refreshTab] = useState(0);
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
  }, [s.id, s.token]);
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
          ? [common.row, common.floating, { padding: 6, width: 550, gap: 0 }]
          : [common.floating, styles.bottom, { bottom }]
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
        const color = selected ? accent : inactive;
        return (
          <Press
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
              if (selected) refreshTab((v) => v + 1);
              else setTab(title);
            }}
            style={[
              styles.tab,
              { flex: 1, borderRadius: 30 },
              wide && styles.desktopTab,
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
                    backgroundColor: badge,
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
              style={{
                fontFamily: selected ? font.bold : font.medium,
                fontSize: wide ? 14 : 11.5,
                lineHeight: wide ? 18 : 15,
                color: selected ? ink : inactive,
                textAlign: "center",
              }}
            >
              {title}
            </Text>
          </Press>
        );
      })}
    </View>
  );
  return (
    <>
      {!light && tab === "Друзья" && <NightArc position="friends" />}
      {wide ? (
        <View
          style={[
            styles.top,
            { backgroundColor: surface, borderBottomColor: line },
          ]}
        >
          <View style={[common.between, { width: "100%", maxWidth: 1040 }]}>
            <Brand />
            {navigation}
          </View>
        </View>
      ) : (
        tab === "Профиль" && (
          <View
            style={[
              common.between,
              { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4 },
            ]}
          >
            <Brand />
          </View>
        )
      )}
      <OpenProfile.Provider value={openProfile}>
        <TabRefresh.Provider value={refreshVersion}>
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
        </TabRefresh.Provider>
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

// Mobile browsers can shrink only the visual viewport when the keyboard opens.
function useWebKeyboard() {
  const [maxHeight, setHeight] = useState<number>();
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const viewport = window.visualViewport;
    let frame: number;
    function resize() {
      if (viewport && viewport.scale !== 1) return;
      const height = viewport?.height ?? window.innerHeight;
      setHeight(height < window.innerHeight ? height : undefined);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!(
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement
        ))
          return;
        const { top, bottom } = field.getBoundingClientRect();
        if (top < 72 || bottom > height - 100)
          field.scrollIntoView({ block: "center" });
      });
    }
    window.addEventListener("resize", resize);
    viewport?.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      viewport?.removeEventListener("resize", resize);
    };
  }, []);
  return maxHeight;
}

export default function App() {
  const maxHeight = useWebKeyboard();
  const [loaded, fontError] = useFonts({
    Onest_400Regular,
    Onest_600SemiBold,
    Onest_700Bold,
    Onest_500Medium,
    Lora_600SemiBold,
    ...Ionicons.font,
  });
  const [playing, setPlaying] = useState(false);
  const done = React.useCallback(() => setPlaying(false), []);
  const [session, setSession] = useState<Session>();
  const light = session?.settings.light_theme ?? true;
  const theme = light ? themes.light : themes.dark;
  React.useLayoutEffect(() => {
    const scheme = light ? "light" : "dark";
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = scheme;
      document.body.style.backgroundColor = theme.paper;
      const meta =
        document.querySelector<HTMLMetaElement>('meta[name="theme-color"]') ??
        document.createElement("meta");
      meta.name = "theme-color";
      meta.content = theme.paper;
      if (!meta.isConnected) document.head.appendChild(meta);
    } else {
      Appearance.setColorScheme(scheme);
      void SystemUI.setBackgroundColorAsync(theme.paper).catch(() => {
        /* Root view already uses the theme colour. */
      });
    }
  }, [light, theme.paper]);
  const { accent, paper } = theme;
  if (!loaded && !fontError)
    return (
      <ActivityIndicator
        style={{ flex: 1, backgroundColor: paper }}
        color={accent}
      />
    );

  return (
    <ThemeContext.Provider value={theme}>
      <MotionProvider>
        <SafeAreaProvider style={{ backgroundColor: paper, maxHeight }}>
          <AmbientBackdrop auth={!session} />
          <StatusBar
            barStyle={theme.light ? "dark-content" : "light-content"}
          />
          <SafeAreaView
            edges={session ? ["top", "left", "right"] : undefined}
            style={{ flex: 1 }}
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : undefined}
              style={{ flex: 1 }}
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
              {playing && <Machine done={done} />}
            </KeyboardAvoidingView>
          </SafeAreaView>
        </SafeAreaProvider>
      </MotionProvider>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  bottom: {
    position: "absolute",
    left: 14,
    right: 14,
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
    paddingVertical: 7,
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

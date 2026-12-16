import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useFonts } from "expo-font";
import { Manrope_400Regular } from "@expo-google-fonts/manrope/400Regular";
import { Manrope_600SemiBold } from "@expo-google-fonts/manrope/600SemiBold";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { Card, Machine } from "./Moments";
import { Feed, Friends, emptyDraft } from "./Social";
import {
  api,
  Avatar,
  Brand,
  Session,
  Title,
  Box,
  Field,
  Btn,
  blue,
  common,
  font,
  ink,
  line,
  muted,
  paper,
} from "./ui";

function Auth({ enter }: { enter: (session: Session) => void }) {
  const { width, height } = useWindowDimensions();
  const wide = width >= 850;
  const phone = width < 540;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signup, setSignup] = useState(true);
  const [sending, setSending] = useState(false);

  async function submit() {
    if (!email.trim().includes("@"))
      throw Error("Введите адрес электронной почты");
    if (password.length < 8)
      throw Error("В пароле должно быть хотя бы 8 символов");
    setSending(true);
    try {
      enter(
        await api(signup ? "/register" : "/login", undefined, {
          email: email.trim(),
          password,
        }),
      );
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
        padding: phone ? 0 : 28,
        backgroundColor: phone ? "white" : paper,
      }}
    >
      <View
        style={{
          maxWidth: wide ? 1090 : 500,
          width: "100%",
          backgroundColor: "white",
          flexDirection: wide ? "row" : "column",
          borderRadius: phone ? 0 : 32,
          overflow: "hidden",
          ...(phone
            ? { flexGrow: 1 }
            : { boxShadow: "0 16px 55px rgba(34, 52, 124, 0.10)" }),
        }}
      >
        <View
          style={[
            styles.poster,
            wide
              ? { width: "51%", minHeight: 610, padding: 40 }
              : {
                  height: Math.max(310, Math.min(width, height * 0.48, 430)),
                  paddingHorizontal: 24,
                  paddingTop: 20,
                  paddingBottom: 38,
                },
          ]}
        >
          <Image
            source={require("./assets/coast.png")}
            resizeMode="cover"
            style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
          />
          <Brand light />
          <View style={{ gap: 3 }}>
            <Text
              style={{
                fontFamily: font.heavy,
                color: "white",
                fontSize: wide ? 50 : 34,
                letterSpacing: -1.6,
              }}
            >
              Свои люди<Text style={{ color: "#FFBF55" }}>.</Text>
            </Text>
            <Text
              style={{
                fontFamily: font.medium,
                color: "#EFF2FF",
                fontSize: wide ? 18 : 15,
              }}
            >
              Делитесь моментами с друзьями
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.form,
            wide
              ? { flex: 1, paddingHorizontal: width > 1040 ? 62 : 34 }
              : {
                  marginTop: -22,
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  paddingHorizontal: 24,
                  ...(height < 740 && { gap: 14, paddingVertical: 20 }),
                },
          ]}
        >
          <Text
            style={{
              fontFamily: font.heavy,
              color: ink,
              fontSize: wide ? 34 : 28,
              letterSpacing: -1,
            }}
          >
            {signup ? "Регистрация" : "Вход"}
          </Text>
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
          <View
            style={[
              common.row,
              { justifyContent: "center", gap: 6, flexWrap: "wrap" },
            ]}
          >
            <Text style={common.hint}>
              {signup ? "Уже есть аккаунт?" : "Нет аккаунта?"}
            </Text>
            <Pressable
              hitSlop={10}
              accessibilityRole="button"
              disabled={sending}
              onPress={() => setSignup(!signup)}
            >
              <Text style={common.link}>
                {signup ? "Войти" : "Зарегистрироваться"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

type Details = { name: string; bio: string };

function Profile({
  s,
  exit,
  profile,
  saved,
  reload,
  error,
}: {
  s: Session;
  exit: () => void;
  profile?: Details;
  saved: (p: Details) => void;
  reload: () => Promise<void>;
  error: string;
}) {
  const [changes, setChanges] = useState<Details>();
  const [success, setSuccess] = useState(false);
  const value = changes ?? profile;
  function edit(update: Partial<Details>) {
    if (value) setChanges({ ...value, ...update });
    setSuccess(false);
  }
  async function save() {
    if (!value?.name.trim()) throw Error("Укажите имя");
    const result = await api("/profiles/" + s.id, s, value, "PUT");
    saved(result);
    setChanges((current) => (current === value ? undefined : current));
    setSuccess(true);
  }
  return (
    <>
      <Title>Профиль</Title>
      {value ? (
        <Box>
          <View style={common.row}>
            <Avatar name={value.name} size={56} />
            <Text style={[common.label, { fontSize: 19, flex: 1 }]}>
              {value.name}
            </Text>
          </View>
          <Field
            label="Имя"
            value={value.name}
            onChangeText={(name) => edit({ name })}
            placeholder="Имя"
            maxLength={60}
            autoCapitalize="words"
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
          <Btn label="Сохранить" run={save} />
          {success && !changes && (
            <Text accessibilityLiveRegion="polite" style={common.hint}>
              Сохранено
            </Text>
          )}
        </Box>
      ) : error ? (
        <Box>
          <Text style={common.error}>{error}</Text>
          <Btn label="Попробовать снова" run={reload} />
        </Box>
      ) : (
        <ActivityIndicator color={blue} />
      )}
      <Btn
        soft
        icon="log-out-outline"
        label="Выйти"
        run={async () => {
          await api("/logout", s, undefined, "POST");
          exit();
        }}
      />
    </>
  );
}

const tabs = [
  { title: "Лента", icon: "home-outline", active: "home" },
  { title: "Друзья", icon: "people-outline", active: "people" },
  { title: "Карточка", icon: "albums-outline", active: "albums" },
  { title: "Профиль", icon: "person-circle-outline", active: "person-circle" },
] as const;
type Tab = (typeof tabs)[number]["title"];

function Home({ s, exit }: { s: Session; exit: () => void }) {
  const wide = useWindowDimensions().width >= 790;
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
  const navigation = (
    <View style={wide ? common.row : styles.bottom}>
      {tabs.map(({ title, icon, active }) => {
        const selected = tab === title;
        const color = selected ? blue : muted;
        return (
          <Pressable
            key={title}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={title}
            onPress={() => setTab(title)}
            style={({ pressed }) => [
              styles.tab,
              wide ? styles.desktopTab : { flex: 1 },
              wide && selected && { backgroundColor: "#EBEFFF" },
              pressed && { opacity: 0.6 },
            ]}
          >
            <Ionicons
              name={selected ? active : icon}
              size={wide ? 21 : 24}
              color={color}
            />
            <Text
              style={{ fontFamily: font.bold, fontSize: wide ? 15 : 12, color }}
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
      {wide && (
        <View style={styles.top}>
          <View style={[common.between, { width: "100%", maxWidth: 1040 }]}>
            <Brand />
            {navigation}
          </View>
        </View>
      )}
      <ScrollView
        key={tab}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 630,
          alignSelf: "center",
          paddingHorizontal: 16,
          paddingTop: wide ? 28 : 14,
          paddingBottom: 32,
          gap: 16,
        }}
      >
        {tab === "Лента" && (
          <Feed
            s={s}
            draft={draft}
            setDraft={setDraft}
            name={profile?.name ?? "Участник"}
            openFriends={() => setTab("Друзья")}
          />
        )}
        {tab === "Друзья" && <Friends s={s} />}
        {tab === "Карточка" && <Card initialName={profile?.name} />}
        {tab === "Профиль" && (
          <Profile
            s={s}
            exit={exit}
            profile={profile}
            saved={setProfile}
            reload={loadProfile}
            error={error}
          />
        )}
      </ScrollView>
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
    ...Ionicons.font,
  });
  const [playing, setPlaying] = useState(false);
  const done = React.useCallback(() => setPlaying(false), []);
  const [session, setSession] = useState<Session>();
  if (!loaded && !fontError)
    return <ActivityIndicator style={{ flex: 1 }} color={blue} />;
  if (playing) return <Machine done={done} />;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1, backgroundColor: paper }}
        >
          {session ? (
            <Home s={session} exit={() => setSession(undefined)} />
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
  );
}

const styles = StyleSheet.create({
  poster: { backgroundColor: "#122784", justifyContent: "space-between" },
  form: {
    backgroundColor: "white",
    justifyContent: "center",
    paddingVertical: 28,
    gap: 20,
  },
  bottom: {
    flexDirection: "row",
    backgroundColor: "white",
    borderTopColor: line,
    borderTopWidth: 1,
    paddingVertical: 6,
  },
  tab: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 6,
  },
  desktopTab: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    gap: 7,
  },
  top: {
    backgroundColor: "white",
    paddingHorizontal: 28,
    paddingVertical: 14,
    alignItems: "center",
    borderBottomColor: line,
    borderBottomWidth: 1,
  },
});

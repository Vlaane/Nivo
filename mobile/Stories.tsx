import Ionicons from "@expo/vector-icons/Ionicons";
import { Press, useReducedMotion } from "./Motion";
import React, { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Text,
  View,
  Image,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme, api, Session, Avatar, Btn, Box, font } from "./ui";
import { pickPhoto } from "./media";

type Story = {
  id: number;
  name: string;
  avatar?: string | null;
  expires: string;
  owned: boolean;
};
export function Stories({ s, revision }: { s: Session; revision: number }) {
  const { common, accent, paper, ink, primaryStart, primaryEnd, lavender } =
    useTheme();
  const [rows, set] = useState<Story[]>([]),
    [error, fail] = useState(""),
    [edit, editing] = useState(false);
  const [photo, setPhoto] = useState<string>(),
    [id, open] = useState<number>();
  const story = rows.find((x) => x.id === id);

  const [version, refresh] = useState(0);
  useEffect(() => {
    let alive = true;
    api("/stories", s)
      .then((data) => {
        if (alive) {
          set(data);
          fail("");
        }
      })
      .catch((e) => {
        if (alive) fail(e.message);
      });
    return () => {
      alive = false;
    };
  }, [s, revision, version]);
  useEffect(() => {
    if (!rows.length) return;
    const timer = setTimeout(
      () => set((old) => old.filter((r) => Date.parse(r.expires) > Date.now())),
      Math.max(
        1,
        Math.min(...rows.map((r) => Date.parse(r.expires))) - Date.now() + 10,
      ),
    );
    return () => clearTimeout(timer);
  }, [rows]);
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          gap: 12,
          paddingHorizontal: 4,
          paddingVertical: 2,
        }}
      >
        <Press
          accessibilityRole="button"
          accessibilityLabel="Добавить историю"
          style={{ alignItems: "center", gap: 6 }}
          onPress={() => editing(!edit)}
        >
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: accent,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Ionicons color={accent} size={28} name={edit ? "close" : "add"} />
          </View>
          <Text style={{ color: ink, fontSize: 12, fontFamily: font.medium }}>
            История
          </Text>
        </Press>
        {rows.map((x) => (
          <Press
            accessibilityRole="button"
            accessibilityLabel={"История · " + x.name}
            onPress={() => open(x.id)}
            key={x.id}
            style={{ alignItems: "center", gap: 6, width: 66 }}
          >
            <LinearGradient
              colors={[primaryStart, primaryEnd, lavender]}
              style={{ padding: 3, borderRadius: 30 }}
            >
              <View
                style={{ padding: 2, backgroundColor: paper, borderRadius: 28 }}
              >
                <Avatar photo={x.avatar} name={x.name} size={50} />
              </View>
            </LinearGradient>
            <Text
              style={{ color: ink, fontSize: 12, fontFamily: font.medium }}
              numberOfLines={1}
            >
              {x.name.split(" ")[0]}
            </Text>
          </Press>
        ))}
      </ScrollView>
      {!!error && <Text style={common.error}>{error}</Text>}
      {edit && (
        <Box>
          <Text style={common.hint}>
            Друзья увидят историю в течение 24 часов.
          </Text>
          {photo && (
            <Image
              source={{ uri: "data:image/jpeg;base64," + photo }}
              style={{ height: 160, borderRadius: 14 }}
            />
          )}
          <Btn
            label={photo ? "Убрать фото" : "Фото для истории"}
            soft
            run={async () => setPhoto(photo ? undefined : await pickPhoto())}
          />
          <Btn
            label="Опубликовать историю"
            disabled={!photo}
            run={async () => {
              await api("/stories", s, { photo });
              setPhoto(undefined);
              editing(false);
              refresh((v) => v + 1);
            }}
          />
        </Box>
      )}
      {story && (
        <StoryViewer
          key={story.id}
          story={story}
          s={s}
          onClose={() => open(undefined)}
          onError={fail}
          onDeleted={() => set((old) => old.filter((x) => x.id !== story.id))}
        />
      )}
    </>
  );
}

function StoryViewer({
  story,
  s,
  onClose,
  onError,
  onDeleted,
}: {
  story: Story;
  s: Session;
  onClose: () => void;
  onError: (message: string) => void;
  onDeleted: () => void;
}) {
  const { common } = useTheme();
  const reduce = useReducedMotion();
  const [photo, setPhoto] = useState<string>();
  const [loaded, setLoaded] = useState(false);
  const progress = React.useRef(new Animated.Value(0)).current;
  const url = "/stories/" + story.id;
  const close = React.useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    let active = true;
    api(url + "/photo", s)
      .then((data) => {
        if (active) setPhoto(data);
      })
      .catch((e) => {
        if (active) {
          onError(e.message);
          close.current();
        }
      });
    return () => {
      active = false;
    };
  }, [url, s, onError]);
  useEffect(() => {
    if (!loaded) return;
    if (reduce) {
      const timer = setTimeout(() => close.current(), 6500);
      return () => clearTimeout(timer);
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 6500,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) close.current();
    });
    return () => animation.stop();
  }, [loaded, progress, reduce]);
  return (
    <Modal
      visible
      animationType={reduce ? "none" : "fade"}
      onRequestClose={onClose}
    >
      <SafeAreaProvider style={{ backgroundColor: "#000" }}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flex: 1 }}>
            <Pressable
              style={{ flex: 1, justifyContent: "center" }}
              accessibilityRole="button"
              accessibilityLabel="Завершить просмотр"
              onPress={onClose}
            >
              {!loaded && <ActivityIndicator color="white" />}
              {photo && (
                <Image
                  accessibilityLabel="Фото истории"
                  resizeMode="contain"
                  onLoad={() => setLoaded(true)}
                  onError={() => {
                    onError("Не удалось открыть фото");
                    onClose();
                  }}
                  source={{ uri: "data:image/jpeg;base64," + photo }}
                  style={{
                    position: "absolute",
                    width: "100%",
                    height: "100%",
                  }}
                />
              )}
            </Pressable>
            <View
              style={{
                position: "absolute",
                top: 10,
                left: 14,
                right: 14,
                gap: 12,
              }}
              pointerEvents="box-none"
            >
              <View
                style={{
                  height: 3,
                  backgroundColor: "#ffffff55",
                  borderRadius: 2,
                  overflow: "hidden",
                }}
              >
                <Animated.View
                  style={{
                    height: 3,
                    backgroundColor: "white",
                    width: reduce
                      ? "100%"
                      : progress.interpolate({
                          inputRange: [0, 1],
                          outputRange: ["0%", "100%"],
                        }),
                  }}
                />
              </View>
              <View style={common.row}>
                <View
                  style={[
                    common.row,
                    {
                      flex: 1,
                      borderRadius: 24,
                      padding: 5,
                      paddingRight: 12,
                      backgroundColor: "#090c19a8",
                    },
                  ]}
                >
                  <Avatar photo={story.avatar} name={story.name} size={34} />
                  <Text
                    style={[common.label, { flex: 1, color: "white" }]}
                    numberOfLines={2}
                  >
                    {story.name}
                  </Text>
                </View>
                {story.owned && (
                  <Btn
                    compact
                    soft
                    label=""
                    accessibilityLabel="Удалить историю"
                    icon="trash-outline"
                    run={async () => {
                      await api(url, s, undefined, "DELETE");
                      onDeleted();
                      onClose();
                    }}
                  />
                )}
                <Btn
                  compact
                  soft
                  label=""
                  accessibilityLabel="Закрыть историю"
                  icon="close"
                  run={onClose}
                />
              </View>
            </View>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

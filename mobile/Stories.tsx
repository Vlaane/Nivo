import React, { useEffect, useState } from "react";
import {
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
import {
  api,
  Session,
  Avatar,
  Btn,
  Box,
  Field,
  common,
  ink,
  paper,
  accent,
  serif,
  font,
} from "./ui";
import { pickPhoto } from "./media";

type Story = {
  id: number;
  name: string;
  text: string;
  expires: string;
  owned: boolean;
  has_photo: boolean;
};
export function Stories({ s, revision }: { s: Session; revision: number }) {
  const [rows, set] = useState<Story[]>([]),
    [error, fail] = useState(""),
    [edit, editing] = useState(false);
  const [text, T] = useState(""),
    [photo, P] = useState<string>(),
    [id, open] = useState<number>();
  const current = rows.findIndex((x) => x.id === id);
  const story = rows[current];
  const [src, image] = useState<{ id: number; data: string }>();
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
  useEffect(() => {
    if (!story?.has_photo) return;
    let alive = true;
    api("/stories/" + story.id + "/photo", s)
      .then((data) => {
        if (alive) image({ id: story.id, data });
      })
      .catch((e) => {
        if (alive) {
          open(undefined);
          fail(e.message);
        }
      });
    return () => {
      alive = false;
    };
  }, [story, s]);
  const ready = story && (!story.has_photo || src?.id === id);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => open(rows[current + 1]?.id), 6500);
    return () => clearTimeout(timer);
  }, [current, rows, ready]);
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
      >
        <Pressable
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
            <Text style={{ color: accent, fontSize: 32 }}>
              {edit ? "×" : "+"}
            </Text>
          </View>
          <Text style={{ color: ink, fontSize: 12, fontFamily: font.medium }}>
            История
          </Text>
        </Pressable>
        {rows.map((x) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"История · " + x.name}
            onPress={() => open(x.id)}
            key={x.id}
            style={{ alignItems: "center", gap: 6, width: 66 }}
          >
            <LinearGradient
              colors={["#66efff", "#9171ff", "#ed92c8"]}
              style={{ padding: 3, borderRadius: 30 }}
            >
              <View
                style={{ padding: 2, backgroundColor: paper, borderRadius: 28 }}
              >
                <Avatar name={x.name} size={50} />
              </View>
            </LinearGradient>
            <Text
              style={{ color: ink, fontSize: 12, fontFamily: font.medium }}
              numberOfLines={1}
            >
              {x.name.split(" ")[0]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {!!error && <Text style={common.error}>{error}</Text>}
      {edit && (
        <Box>
          <Text style={common.hint}>
            Друзья увидят историю в течение 24 часов.
          </Text>
          <Field
            placeholder="Текст истории"
            value={text}
            onChangeText={T}
            multiline
            maxLength={280}
          />
          {photo && (
            <Image
              source={{ uri: "data:image/jpeg;base64," + photo }}
              style={{ height: 160, borderRadius: 14 }}
            />
          )}
          <Btn
            label={photo ? "Убрать фото" : "Фото для истории"}
            soft
            run={async () => P(photo ? undefined : await pickPhoto())}
          />
          <Btn
            label="Опубликовать историю"
            disabled={!photo && !text.trim()}
            run={async () => {
              await api("/stories", s, { text, photo });
              T("");
              P(undefined);
              editing(false);
              refresh((v) => v + 1);
            }}
          />
        </Box>
      )}
      {story && (
        <Modal
          visible
          animationType="fade"
          onRequestClose={() => open(undefined)}
        >
          <SafeAreaProvider>
            <SafeAreaView style={{ flex: 1, backgroundColor: paper }}>
              <View
                style={{
                  flex: 1,
                  width: "100%",
                  maxWidth: 550,
                  alignSelf: "center",
                  padding: 14,
                  gap: 12,
                }}
              >
                <View style={common.row}>
                  {rows.map((r, i) => (
                    <View
                      key={r.id}
                      style={{
                        height: 3,
                        flex: 1,
                        backgroundColor: i <= current ? ink : "#383b58",
                      }}
                    />
                  ))}
                </View>
                <View style={common.row}>
                  <Avatar name={story.name} />
                  <Text style={[common.label, { flex: 1 }]}>{story.name}</Text>
                  {story.owned && (
                    <Btn
                      compact
                      soft
                      label=""
                      accessibilityLabel="Удалить историю"
                      icon="trash-outline"
                      run={async () => {
                        await api("/stories/" + id, s, undefined, "DELETE");
                        open(undefined);
                        set((old) => old.filter((r) => r.id !== id));
                      }}
                    />
                  )}
                  <Btn
                    compact
                    soft
                    label=""
                    icon="close"
                    accessibilityLabel="Закрыть историю"
                    run={() => open(undefined)}
                  />
                </View>
                <Pressable
                  style={{ flex: 1 }}
                  onPress={(e) =>
                    open(
                      rows[current + (e.nativeEvent.locationX < 100 ? -1 : 1)]
                        ?.id,
                    )
                  }
                >
                  <LinearGradient
                    pointerEvents="none"
                    colors={["#4d409c", "#163460", "#17182d"]}
                    style={{
                      flex: 1,
                      borderRadius: 24,
                      overflow: "hidden",
                      justifyContent: story.has_photo ? "flex-end" : "center",
                    }}
                  >
                    {story.has_photo &&
                      (ready ? (
                        <Image
                          source={{
                            uri: "data:image/jpeg;base64," + src?.data,
                          }}
                          resizeMode="contain"
                          style={{
                            position: "absolute",
                            width: "100%",
                            height: "100%",
                          }}
                        />
                      ) : (
                        <ActivityIndicator />
                      ))}
                    {!!story.text && (
                      <Text
                        adjustsFontSizeToFit
                        numberOfLines={14}
                        style={{
                          fontFamily: serif,
                          fontSize: story.text.length > 95 ? 20 : 30,
                          color: "white",
                          padding: 22,
                          textAlign: "center",
                          backgroundColor: story.has_photo
                            ? "#080914aa"
                            : "transparent",
                        }}
                      >
                        {story.text}
                      </Text>
                    )}
                  </LinearGradient>
                </Pressable>
              </View>
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      )}
    </>
  );
}

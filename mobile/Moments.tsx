import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  View,
  Image,
  Text,
  Platform,
  Pressable,
  StyleSheet,
  AccessibilityInfo,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { pickPhoto } from "./media";
import { share, snapshot } from "./share";
import { useTheme, Btn, Field, Glass, Slider, font, serif } from "./ui";

export function Machine({ done }: { done: () => void }) {
  const { accent, paper, ink } = useTheme();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let alive = true;
    const motion = Animated.timing(t, {
      toValue: 1,
      duration: 2100,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: Platform.OS !== "web",
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (alive && reduce) done();
      })
      .catch(() => {});
    motion.start(({ finished }) => {
      if (finished && alive) done();
    });
    return () => {
      alive = false;
      motion.stop();
    };
  }, [done, t]);
  return (
    <Animated.View
      testID="entry-rings"
      style={{
        opacity: t.interpolate({
          inputRange: [0, 0.12, 0.87, 1],
          outputRange: [0, 1, 1, 0],
        }),
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: paper,
        overflow: "hidden",
      }}
    >
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const d = 174 + 84 * i;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              width: d,
              height: d,
              borderRadius: d / 2,
              borderWidth: 1,
              borderColor: i % 2 ? "#a5eaff99" : "#baafff80",
              alignItems: "center",
              justifyContent: "center",
              transform: [
                {
                  rotate: t.interpolate({
                    inputRange: [0, 1],
                    outputRange: [
                      i * 26 + "deg",
                      (i % 2 ? -1 : 1) * (120 + i * 24) + "deg",
                    ],
                  }),
                },
                {
                  scale: t.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.65, 1.55],
                  }),
                },
              ],
            }}
          >
            {Array.from({ length: i === 0 ? 60 : 12 }, (_, k) => (
              <View
                key={k}
                style={{
                  position: "absolute",
                  width: 2,
                  height: d,
                  transform: [{ rotate: k * (i === 0 ? 6 : 30) + "deg" }],
                }}
              >
                <View
                  style={{
                    height: k % 5 === 0 ? 12 : 5,
                    width: 2,
                    backgroundColor: k % 5 === 0 ? ink : "#adcfff70",
                  }}
                />
              </View>
            ))}
            <View
              style={{
                position: "absolute",
                top: -5,
                height: 10,
                width: 10,
                borderRadius: 6,
                backgroundColor: accent,
              }}
            />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

const formats = ["Рамка", "Обложка", "Плёнка"];
const papers = ["#fff8e9", "#c2e0fa", "#ffcebd", "#201d2b"];
export function Card({
  name,
  text,
  close,
  attach,
}: {
  name: string;
  text: string;
  close: () => void;
  attach: (photo: string, caption: string) => void;
}) {
  const { common, accent, ink, muted } = useTheme();
  const ref = useRef<View>(null);
  const [format, setFormat] = useState(0),
    [paperIndex, setPaper] = useState(0);
  const [photos, setPhotos] = useState<string[]>([]);
  const [caption, setCaption] = useState(text.trim().slice(0, 70));
  const [place, setPlace] = useState("");
  const [date, setDate] = useState(() =>
    new Date().toLocaleDateString("ru-RU"),
  );
  const [author, setAuthor] = useState(name.slice(0, 40));
  const cover = format === 1,
    film = format === 2;
  const bg = papers[paperIndex],
    fg = paperIndex === 3 ? "#fff8e9" : "#201d2b";
  const [loaded, setLoaded] = useState<string[]>([]);
  async function choose(index: number) {
    const data = await pickPhoto();
    if (data)
      setPhotos((old) => {
        const next = [...old];
        next[index] = data;
        return next;
      });
  }
  const activePhotos = photos.slice(0, film ? 3 : 1);
  const ready =
    !!photos.length && activePhotos.every((x) => loaded.includes(x));
  const title = caption.trim() || place.trim() || "Фотокарточка";
  function picture(index: number) {
    const data = photos[index] ?? photos[0];
    return (
      <Image
        accessible={false}
        source={
          data
            ? { uri: "data:image/jpeg;base64," + data }
            : require("./assets/orbit.png")
        }
        onLoad={() => {
          if (data)
            setLoaded((old) => (old.includes(data) ? old : [...old, data]));
        }}
        style={{ width: "100%", height: "100%" }}
        resizeMode="cover"
      />
    );
  }
  return (
    <View style={{ gap: 14 }}>
      <View style={common.between}>
        <Text style={[common.label, { fontSize: 19 }]}>Фотокарточка</Text>
        <Btn
          label=""
          compact
          soft
          icon="close"
          accessibilityLabel="Закрыть студию"
          run={close}
        />
      </View>
      <View style={{ flexDirection: "row", padding: 4 }}>
        <Glass />
        <Slider index={format} count={formats.length} inset={4} />
        {formats.map((f, i) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: format === i }}
            onPress={() => setFormat(i)}
            key={f}
            style={{ flex: 1, paddingVertical: 13, alignItems: "center" }}
          >
            <Text
              style={{
                fontFamily: font.bold,
                fontSize: 13,
                color: i === format ? ink : muted,
              }}
            >
              {f}
            </Text>
          </Pressable>
        ))}
      </View>
      <View
        ref={ref}
        collapsable={false}
        style={{
          backgroundColor: bg,
          width: "100%",
          maxWidth: 420,
          alignSelf: "center",
          padding: cover ? 0 : 14,
          gap: 12,
          overflow: "hidden",
        }}
      >
        {cover ? (
          <View
            style={{
              minHeight: 340,
              justifyContent: "space-between",
              padding: 20,
              gap: 90,
            }}
          >
            <View style={StyleSheet.absoluteFill}>{picture(0)}</View>
            <LinearGradient
              style={StyleSheet.absoluteFill}
              colors={["#07081766", "transparent", "#06081ae6"]}
            />
            <Text
              style={{
                color: "white",
                letterSpacing: 2,
                fontFamily: font.bold,
              }}
            >
              {date}
            </Text>
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  color: bg,
                  fontFamily: font.heavy,
                  fontSize: 32,
                  letterSpacing: -1,
                  textShadowColor: "#ffffff55",
                  textShadowRadius: 2,
                }}
              >
                {title}
              </Text>
              <Text style={{ color: "white", fontFamily: font.medium }}>
                {[author, place].filter(Boolean).join("  /  ")}
              </Text>
            </View>
          </View>
        ) : (
          <>
            {film ? (
              <View style={{ backgroundColor: "#151421", padding: 10, gap: 6 }}>
                {[0, 1, 2].map((i) => (
                  <View
                    key={i}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text style={{ fontSize: 10, color: "#f3d9a9" }}>
                      0{i + 1}
                    </Text>
                    <View style={{ flex: 1, height: 95 }}>{picture(i)}</View>
                    <View style={{ gap: 8 }}>
                      {[1, 2, 3, 4, 5].map((k) => (
                        <View
                          key={k}
                          style={{
                            width: 7,
                            height: 8,
                            backgroundColor: bg,
                            borderRadius: 1,
                          }}
                        />
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ width: "100%", aspectRatio: 1.28 }}>
                {picture(0)}
              </View>
            )}
            <View style={{ gap: 7, paddingBottom: 6, paddingHorizontal: 3 }}>
              <Text style={{ color: fg, fontSize: 23, fontFamily: serif }}>
                {title}
              </Text>
              <View style={common.between}>
                <Text
                  style={{
                    flex: 1,
                    color: fg,
                    fontFamily: font.medium,
                    fontSize: 12,
                  }}
                >
                  {[author, place].filter(Boolean).join("  ·  ")}
                </Text>
                <Text
                  style={{ fontFamily: font.bold, fontSize: 12, color: fg }}
                >
                  {date}
                </Text>
              </View>
            </View>
          </>
        )}
      </View>
      <View style={{ ...common.row, justifyContent: "center" }}>
        {papers.map((color, i) => (
          <Pressable
            key={color}
            accessibilityLabel={
              ["Кремовый", "Голубой", "Персиковый", "Графит"][i]
            }
            accessibilityRole="radio"
            accessibilityState={{ checked: paperIndex === i }}
            onPress={() => setPaper(i)}
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              padding: 4,
              borderWidth: 2,
              borderColor: i === paperIndex ? accent : "transparent",
            }}
          >
            <View
              style={{
                flex: 1,
                backgroundColor: color,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "#fff4",
              }}
            />
          </Pressable>
        ))}
      </View>
      <Btn
        label={photos.length ? "Заменить фото" : "Выбрать фото"}
        icon="image-outline"
        soft
        run={() => choose(0)}
      />
      {film && photos.length > 0 && (
        <View style={common.between}>
          {[1, 2].map((i) => (
            <Btn
              compact
              soft
              key={i}
              disabled={i > photos.length}
              label={"Кадр " + (i + 1)}
              run={() => choose(i)}
            />
          ))}
        </View>
      )}
      <Field
        placeholder="Подпись к фото"
        value={caption}
        onChangeText={setCaption}
        maxLength={70}
        autoCapitalize="sentences"
      />
      <Field
        placeholder="Место"
        value={place}
        onChangeText={setPlace}
        maxLength={40}
        autoCapitalize="words"
      />
      <Field
        placeholder="Дата"
        value={date}
        onChangeText={setDate}
        maxLength={16}
      />
      <Field
        placeholder="Автор"
        value={author}
        onChangeText={setAuthor}
        maxLength={40}
      />
      <Btn
        disabled={!ready}
        label="Вставить в запись"
        icon="add-circle-outline"
        run={async () => {
          if (ref.current) attach(await snapshot(ref.current), title);
        }}
      />
      <Btn
        disabled={!ready}
        soft
        label={Platform.OS === "web" ? "Скачать PNG" : "Поделиться"}
        icon="share-outline"
        run={() => ref.current && share(ref.current)}
      />
    </View>
  );
}

import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  View,
  Image,
  Text,
  Platform,
  StyleSheet,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { pickPhoto } from "./media";
import { share, snapshot } from "./share";
import { useTheme, Btn, Field, Segmented, font, serif } from "./ui";

import { Press, native, useReducedMotion } from "./Motion";
import { glow, postcardCream, radius, space, timing } from "./theme";

export function Machine({ done }: { done: () => void }) {
  const { light, paper, edge, accent, tint, lavender } = useTheme();
  const reduce = useReducedMotion();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) {
      done();
      return;
    }
    const effect = Animated.timing(t, {
      toValue: 1,
      duration: timing.entry,
      easing: Easing.inOut(Easing.sin),
      useNativeDriver: native,
    });
    effect.start(({ finished }) => {
      if (finished) done();
    });
    return () => effect.stop();
  }, [done, t, reduce]);
  if (reduce) return null;
  return (
    <Animated.View
      testID="entry-rings"
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: paper,
          zIndex: 10,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          opacity: t.interpolate({
            inputRange: [0, 0.65, 1],
            outputRange: [1, 1, 0],
          }),
        },
      ]}
    >
      <LinearGradient
        colors={[
          light ? glow.blue : tint,
          paper,
          light ? glow.peach : lavender,
        ]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {[5, 4, 3, 2, 1, 0].map((i) => {
        const d = 112 + i * 81;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              width: d,
              height: d,
              borderRadius: d / 2,
              borderWidth: 1.5,
              borderColor: edge,
              borderBottomColor: accent + "52",
              alignItems: "center",
              justifyContent: "center",
              transform: [
                {
                  rotate: t.interpolate({
                    inputRange: [0, 1],
                    outputRange: [
                      i * 62 + "deg",
                      i * 62 + (i % 2 ? -95 : 125) + "deg",
                    ],
                  }),
                },
                {
                  scale: t.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.48 + i * 0.08, 1.65 + i * 0.1],
                  }),
                },
              ],
            }}
          >
            <LinearGradient
              colors={[i % 2 ? lavender : tint, paper + "00", edge]}
              style={[
                StyleSheet.absoluteFill,
                { borderRadius: d / 2, opacity: 0.55 },
              ]}
            />
            {i === 0 &&
              Array.from({ length: 12 }, (_, k) => (
                <View
                  key={k}
                  style={{
                    position: "absolute",
                    height: d - 12,
                    width: 2,
                    transform: [{ rotate: k * 30 + "deg" }],
                  }}
                >
                  <View
                    style={{
                      height: k % 3 ? 4 : 8,
                      borderRadius: 2,
                      backgroundColor: accent + "9C",
                    }}
                  />
                </View>
              ))}
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                position: "absolute",
                top: -5,
                borderWidth: 2,
                borderColor: edge,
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
const papers = [postcardCream, "#c2e0fa", "#ffcebd", "#201d2b"];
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
  const { common, accent, line } = useTheme();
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
    fg = paperIndex === 3 ? papers[0] : papers[3];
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
    <View style={{ gap: space.sm }}>
      <View style={common.between}>
        <Text style={[common.section, { fontSize: 20, lineHeight: 26 }]}>
          Фотокарточка
        </Text>
        <Btn
          label=""
          compact
          soft
          icon="close"
          accessibilityLabel="Закрыть студию"
          run={close}
        />
      </View>
      <Segmented items={formats} index={format} select={setFormat} />
      <View
        style={[
          common.lifted,
          {
            width: "100%",
            maxWidth: 420,
            alignSelf: "center",
            borderRadius: radius.photo,
          },
        ]}
      >
        <View style={{ overflow: "hidden", borderRadius: radius.photo }}>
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
                      fontFamily: serif,
                      fontSize: 30,
                      lineHeight: 38,
                      letterSpacing: -0.35,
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
                  <View
                    style={{ backgroundColor: "#151421", padding: 10, gap: 6 }}
                  >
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
                        <View style={{ flex: 1, height: 95 }}>
                          {picture(i)}
                        </View>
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
                  <View
                    style={{
                      width: "100%",
                      aspectRatio: 1.28,
                      borderRadius: radius.photo,
                      overflow: "hidden",
                    }}
                  >
                    {picture(0)}
                  </View>
                )}
                <View
                  style={{ gap: 7, paddingBottom: 6, paddingHorizontal: 3 }}
                >
                  <Text
                    style={{
                      color: fg,
                      fontSize: 23,
                      lineHeight: 29,
                      fontFamily: serif,
                    }}
                  >
                    {title}
                  </Text>
                  <View style={common.between}>
                    <Text
                      style={{
                        flex: 1,
                        color: fg,
                        fontFamily: font.regular,
                        fontSize: 12,
                      }}
                    >
                      {[author, place].filter(Boolean).join("  ·  ")}
                    </Text>
                    <Text
                      style={{
                        fontFamily: font.regular,
                        fontSize: 12,
                        color: fg,
                        maxWidth: "43%",
                      }}
                    >
                      {date}
                    </Text>
                  </View>
                </View>
              </>
            )}
          </View>
        </View>
      </View>
      <View style={{ ...common.row, justifyContent: "center" }}>
        {papers.map((color, i) => (
          <Press
            key={color}
            accessibilityLabel={
              ["Кремовый", "Голубой", "Персиковый", "Графит"][i]
            }
            accessibilityRole="radio"
            accessibilityState={{ checked: paperIndex === i }}
            onPress={() => setPaper(i)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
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
                borderColor: line,
              }}
            />
          </Press>
        ))}
      </View>
      <Btn
        label={photos.length ? "Заменить фото" : "Выбрать фото"}
        icon="image-outline"
        soft
        lavender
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

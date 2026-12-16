import React, { useEffect, useRef, useState } from "react";
import { Animated, View, Text, Platform, Pressable } from "react-native";
import { share } from "./share";
import { Field, Title, Box, Btn, blue, common, font, ink, line } from "./ui";

function Orbit({ size, color }: { size: number; color: string }) {
  return (
    <View
      style={{
        position: "absolute",
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor: color,
      }}
    >
      <View
        style={{
          position: "absolute",
          top: size / 2 - 6,
          left: -6,
          width: 11,
          height: 11,
          borderRadius: 6,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
export function Machine({ done }: { done: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const motion = Animated.timing(t, {
      toValue: 1,
      duration: 1650,
      useNativeDriver: Platform.OS !== "web",
    });
    motion.start(({ finished }) => {
      if (finished) done();
    });
    return () => motion.stop();
  }, [t, done]);
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#091840",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            alignItems: "center",
            justifyContent: "center",
            transform: [
              {
                rotate: t.interpolate({
                  inputRange: [0, 1],
                  outputRange: [
                    i * 55 + "deg",
                    i * 55 + (i % 2 ? 360 : -360) + "deg",
                  ],
                }),
              },
              {
                scale: t.interpolate({
                  inputRange: [0, 0.8, 1],
                  outputRange: [0.3, 1, 3],
                }),
              },
            ],
          }}
        >
          <Orbit size={120 + i * 60} color={i % 2 ? "#8de4fa" : "#527afa"} />
        </Animated.View>
      ))}
      <Text style={{ color: "white", fontSize: 21, fontFamily: font.heavy }}>
        Машина времени
      </Text>
    </View>
  );
}
const themes = [
  { title: "Орбита", background: "#2549D6", orbit: "#709DFF", sun: "#FFBF55" },
  { title: "Сумерки", background: "#522C86", orbit: "#A075D3", sun: "#FFA88C" },
  { title: "Лагуна", background: "#075C69", orbit: "#3BAEA8", sun: "#BEF6BA" },
];

export function Card({ initialName }: { initialName?: string }) {
  const [signature, setSignature] = useState<string>();
  const [text, setText] = useState("Моя первая прогулка");
  const [theme, setTheme] = useState(themes[0]);
  const name = signature ?? initialName?.slice(0, 32) ?? "";
  const ref = useRef<View>(null);
  return (
    <>
      <Title>Карточка</Title>
      <View style={{ borderRadius: 24, overflow: "hidden" }}>
        <View
          ref={ref}
          collapsable={false}
          style={{
            padding: 24,
            minHeight: 245,
            backgroundColor: theme.background,
            justifyContent: "space-between",
            overflow: "hidden",
            gap: 28,
          }}
        >
          <View
            style={{
              position: "absolute",
              right: 25,
              top: 21,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ rotate: "-35deg" }],
            }}
          >
            {theme === themes[0] &&
              [103, 155, 207, 259].map((size) => (
                <Orbit key={size} size={size} color={theme.orbit} />
              ))}
            <View
              style={{
                width: 50,
                height: 50,
                borderRadius: 25,
                backgroundColor: theme.sun,
              }}
            />
            {theme === themes[1] && (
              <>
                <View
                  style={{
                    position: "absolute",
                    top: -5,
                    right: -9,
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    backgroundColor: theme.background,
                  }}
                />
                {[
                  [66, 26],
                  [90, -5],
                  [12, 74],
                  [104, -56],
                  [84, 71],
                ].map(([right, top]) => (
                  <View
                    key={right}
                    style={{
                      position: "absolute",
                      right,
                      top,
                      width: 5,
                      height: 5,
                      borderRadius: 3,
                      backgroundColor: theme.sun,
                    }}
                  />
                ))}
              </>
            )}
          </View>
          {theme === themes[2] &&
            [0, 1, 2, 3, 4, 5].map((index) => (
              <View
                key={index}
                style={{
                  position: "absolute",
                  right: -130,
                  bottom: -208 + index * 15,
                  width: 310,
                  height: 310,
                  borderRadius: 155,
                  borderColor: theme.orbit,
                  borderWidth: 1,
                  opacity: 0.65,
                }}
              />
            ))}
          <Text
            style={{
              color: "#F3F4FF",
              fontFamily: font.heavy,
              letterSpacing: 3,
              fontSize: 12,
            }}
          >
            МОМЕНТ
          </Text>
          <Text
            style={{
              fontFamily: font.heavy,
              fontSize: text.length > 48 ? 25 : 32,
              color: "white",
              letterSpacing: -1,
              maxWidth: "90%",
              marginTop: 16,
            }}
          >
            {text.trim()}
          </Text>
          <Text
            style={{ fontFamily: font.medium, fontSize: 17, color: "white" }}
          >
            {name.trim() && "— " + name.trim()}
          </Text>
        </View>
      </View>
      <View style={[common.row, { gap: 6 }]}>
        {themes.map((option) => {
          const selected = theme === option;
          return (
            <Pressable
              key={option.title}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setTheme(option)}
              style={[
                common.row,
                {
                  flex: 1,
                  justifyContent: "center",
                  gap: 6,
                  paddingHorizontal: 3,
                  minHeight: 44,
                  backgroundColor: selected ? "#EBEFFF" : "white",
                  borderWidth: 1,
                  borderColor: selected ? blue : line,
                  borderRadius: 14,
                },
              ]}
            >
              <View
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: option.background,
                  alignItems: "flex-end",
                }}
              >
                <View
                  style={{
                    height: 7,
                    width: 7,
                    borderRadius: 4,
                    backgroundColor: option.sun,
                  }}
                />
              </View>
              <Text
                style={{
                  color: selected ? blue : ink,
                  fontFamily: font.bold,
                  fontSize: 13,
                }}
              >
                {option.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Box>
        <Field
          label="Подпись"
          placeholder="Имя"
          maxLength={32}
          value={name}
          onChangeText={setSignature}
          autoCapitalize="words"
        />
        <Field
          label="Фраза"
          placeholder="Фраза"
          multiline
          maxLength={90}
          value={text}
          onChangeText={setText}
          autoCapitalize="sentences"
        />
        <Btn
          label={Platform.OS === "web" ? "Скачать PNG" : "Поделиться"}
          icon={Platform.OS === "web" ? "download-outline" : "share-outline"}
          run={() => {
            if (!name.trim() || !text.trim() || !ref.current)
              throw Error("Заполните оба поля");
            return share(ref.current);
          }}
        />
      </Box>
    </>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { Animated, View, Text, Platform } from "react-native";
import { share } from "./share";
import { Field, Title, Box, Btn, blue } from "./ui";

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
      <Text style={{ color: "white", fontSize: 21, fontWeight: "800" }}>
        Машина времени
      </Text>
    </View>
  );
}
export function Card() {
  const [name, N] = useState("Анна"),
    [text, T] = useState("Моя первая прогулка");
  const ref = useRef<View>(null);
  return (
    <>
      <Title>Карточка</Title>
      <View
        ref={ref}
        collapsable={false}
        style={{
          padding: 26,
          minHeight: 262,
          backgroundColor: "#244ee4",
          borderRadius: 24,
          justifyContent: "space-between",
          overflow: "hidden",
          gap: 26,
        }}
      >
        <View
          style={{
            position: "absolute",
            right: 26,
            top: 26,
            alignItems: "center",
            justifyContent: "center",
            transform: [{ rotate: "-35deg" }],
          }}
        >
          {[124, 188, 252, 316].map((size) => (
            <Orbit key={size} size={size} color="#709dff" />
          ))}
          <View
            style={{
              width: 57,
              height: 57,
              borderRadius: 30,
              backgroundColor: "#ffd482",
            }}
          />
        </View>
        <Text
          style={{
            color: "#ccedff",
            fontWeight: "700",
            letterSpacing: 3,
            fontSize: 12,
          }}
        >
          МОМЕНТ
        </Text>
        <Text
          style={{
            fontWeight: "800",
            fontSize: 34,
            color: "white",
            letterSpacing: -1,
            maxWidth: "90%",
          }}
        >
          {text.trim()}
        </Text>
        <Text style={{ fontSize: 18, color: "white" }}>— {name.trim()}</Text>
      </View>
      <Box>
        <Field placeholder="Имя" maxLength={32} value={name} onChangeText={N} />
        <Field
          placeholder="Фраза"
          multiline
          maxLength={90}
          value={text}
          onChangeText={T}
        />
        <Btn
          label={Platform.OS === "web" ? "Скачать PNG" : "Поделиться"}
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

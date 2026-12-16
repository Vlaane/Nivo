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
import { share, snapshot } from "./share";
import {
  Btn,
  Field,
  Glass,
  common,
  ink,
  paper,
  font,
  serif,
  tint,
  accent,
  muted,
} from "./ui";

export function Machine({ done }: { done: () => void }) {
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
      <Image
        source={require("./assets/orbit.png")}
        style={[
          StyleSheet.absoluteFill,
          { height: "100%", width: "100%", opacity: 0.38 },
        ]}
      />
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
      <View
        style={{
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 14,
          gap: 4,
        }}
      >
        <Glass />
        <Text style={{ fontFamily: font.heavy, fontSize: 26, color: ink }}>
          Nivo
        </Text>
        <Text style={common.label}>Машина времени</Text>
      </View>
    </Animated.View>
  );
}

const themes = [
  { name: "Орбита", art: require("./assets/orbit.png"), color: "#262858" },
  { name: "Закат", art: require("./assets/dusk.png"), color: "#5b2149" },
  { name: "Лагуна", art: require("./assets/lagoon.png"), color: "#075c69" },
];
function Choices({
  labels,
  selected,
  change,
}: {
  labels: string[];
  selected: number;
  change: (i: number) => void;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 3 }}>
      {labels.map((v, i) => (
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === i }}
          onPress={() => change(i)}
          key={v}
          style={{
            flex: 1,
            paddingVertical: 12,
            borderRadius: 22,
            backgroundColor: selected === i ? tint : "transparent",
          }}
        >
          <Text
            style={{
              textAlign: "center",
              fontFamily: font.bold,
              color: selected === i ? ink : muted,
              fontSize: 13,
            }}
          >
            {v}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Card({
  name,
  text,
  attach,
  close,
}: {
  name: string;
  text: string;
  attach: (photo: string, caption: string) => void;
  close: () => void;
}) {
  const [signature, setName] = useState(name.slice(0, 32));
  const [phrase, setPhrase] = useState(
    text.trim().slice(0, 90) || "Моя первая прогулка",
  );
  const [theme, T] = useState(0),
    [layout, L] = useState(0),
    [type, F] = useState(0);
  const ref = useRef<View>(null);
  const { color, art } = themes[theme];
  const story = layout === 1,
    quote = layout === 2;
  function ready() {
    if (!ref.current || !signature.trim() || !phrase.trim())
      throw Error("Заполните подпись и фразу");
    return ref.current;
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={common.between}>
        <Text style={[common.label, { fontSize: 19 }]}>Студия карточек</Text>
        <Btn
          soft
          compact
          label=""
          accessibilityLabel="Закрыть студию"
          icon="close"
          run={close}
        />
      </View>
      <Choices
        labels={["Открытка", "История", "Цитата"]}
        selected={layout}
        change={L}
      />
      <View
        style={{
          borderRadius: 18,
          overflow: "hidden",
          alignSelf: "center",
          width: story ? "77%" : "100%",
        }}
      >
        <View
          ref={ref}
          collapsable={false}
          style={{
            padding: 20,
            minHeight: story ? 400 : 255,
            backgroundColor: color,
            justifyContent: "space-between",
            gap: 18,
            overflow: "hidden",
          }}
        >
          {!quote && (
            <>
              <Image
                source={art}
                style={[
                  StyleSheet.absoluteFill,
                  { width: "100%", height: "100%" },
                ]}
              />
              <LinearGradient
                colors={["#090b2055", "transparent", "#080c1dea"]}
                style={StyleSheet.absoluteFill}
              />
            </>
          )}
          <View style={common.between}>
            <Text
              style={{ fontFamily: font.heavy, fontSize: 17, color: "white" }}
            >
              Nivo
            </Text>
            <Text
              style={{
                fontFamily: font.bold,
                fontSize: 12,
                color: "white",
                letterSpacing: 1.5,
              }}
            >
              {new Date().toLocaleDateString("ru-RU")}
            </Text>
          </View>
          {quote && (
            <Text
              style={{
                fontFamily: serif,
                fontSize: 51,
                lineHeight: 52,
                color: "#fff9",
              }}
            >
              “
            </Text>
          )}
          <View style={{ gap: 10, marginTop: quote ? 0 : 60 }}>
            <Text
              style={{
                fontFamily: [serif, font.heavy, font.regular][type],
                fontSize: phrase.length > 46 ? 21 : 28,
                color: "white",
                letterSpacing: -0.6,
                textAlign: story ? "center" : "left",
                textShadowColor: "#040820ab",
                textShadowRadius: 6,
                textShadowOffset: { width: 0, height: 1 },
              }}
            >
              {phrase.trim()}
            </Text>
            <Text
              style={{
                fontFamily: font.medium,
                color: "white",
                fontSize: 15,
                textAlign: story ? "center" : "left",
              }}
            >
              — {signature.trim()}
            </Text>
          </View>
        </View>
      </View>
      <View style={[common.row, { gap: 6 }]}>
        {themes.map(({ name, art }, i) => (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityState={{ checked: theme === i }}
            onPress={() => T(i)}
            style={{
              flex: 1,
              borderWidth: 2,
              borderColor: i === theme ? accent : "transparent",
              overflow: "hidden",
              borderRadius: 14,
              backgroundColor: paper,
            }}
          >
            <Image source={art} style={{ width: "100%", height: 35 }} />
            <Text
              style={{
                paddingVertical: 5,
                fontFamily: font.bold,
                color: ink,
                fontSize: 13,
                textAlign: "center",
              }}
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      <Choices
        labels={["Книга", "Плакат", "Лёгкий"]}
        selected={type}
        change={F}
      />
      <Field
        placeholder="Фраза"
        multiline
        value={phrase}
        maxLength={90}
        onChangeText={setPhrase}
      />
      <Field
        placeholder="Имя"
        value={signature}
        maxLength={32}
        onChangeText={setName}
      />
      <Btn
        label="Вставить в запись"
        icon="add-circle-outline"
        run={async () => attach(await snapshot(ready()), phrase.trim())}
      />
      <Btn
        soft
        label={Platform.OS === "web" ? "Скачать PNG" : "Поделиться"}
        icon="share-outline"
        run={() => share(ready())}
      />
    </View>
  );
}

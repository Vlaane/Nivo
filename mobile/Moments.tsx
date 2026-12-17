import React, { useEffect, useRef } from "react";
import { Animated, Easing, View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "./ui";

import { native, useReducedMotion } from "./Motion";
import { glow, timing } from "./theme";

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

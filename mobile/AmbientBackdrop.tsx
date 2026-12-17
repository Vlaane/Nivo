import React, { useRef, useEffect } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { glow, timing, useTheme } from "./theme";
import { native, useReducedMotion, soften } from "./Motion";
import { NightArc } from "./NightArc";

// Only two lightweight layers move. The gradient never sits above text or photos.
export function AmbientBackdrop({ auth = false }: { auth?: boolean }) {
  const { light, paper, backgroundAlt } = useTheme();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!auth || reduce || !light) {
      drift.setValue(0);
      return;
    }
    const step = (toValue: number) =>
      Animated.timing(drift, {
        toValue,
        duration: timing.drift / 2,
        easing: Easing.inOut(Easing.sin),
        isInteraction: false,
        useNativeDriver: native,
      });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [auth, reduce, light, drift]);
  // A change of appearance fades only the backdrop. Inputs, photos and
  // navigation stay mounted and fully interactive.
  const opacity = useRef(new Animated.Value(1)).current;
  const previous = useRef(paper);
  const [base, setBase] = React.useState(paper);
  React.useLayoutEffect(() => {
    if (reduce || previous.current === paper) {
      previous.current = paper;
      opacity.setValue(1);
      return;
    }
    setBase(previous.current);
    previous.current = paper;
    opacity.setValue(0);
    const transition = Animated.timing(opacity, {
      toValue: 1,
      duration: timing.theme,
      easing: soften,
      useNativeDriver: native,
    });
    transition.start();
    return () => transition.stop();
  }, [paper, reduce, opacity]);
  const size = Math.min(width, Math.max(height, 460), 900);
  const x = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -0.06 * size],
  });
  const y = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.04 * size],
  });
  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        { overflow: "hidden", backgroundColor: base },
      ]}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity, backgroundColor: paper }]}
      >
        {!light ? (
          <>
            <LinearGradient
              colors={[backgroundAlt, paper, backgroundAlt]}
              locations={[0, 0.58, 1]}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.74, y: 1 }}
            />
            {auth && (
              <>
                <NightArc position="top" />
                <NightArc position="bottom" />
              </>
            )}
          </>
        ) : (
          <>
            <LinearGradient
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.82, y: 1 }}
              colors={[
                glow.peach + "55",
                backgroundAlt,
                paper,
                backgroundAlt,
                glow.lavender + "69",
              ]}
              locations={[0, 0.21, 0.42, 0.72, 1]}
            />
            <LinearGradient
              style={StyleSheet.absoluteFill}
              start={{ x: 1, y: 0 }}
              end={{ x: 0.25, y: 0.68 }}
              colors={[glow.blue + "70", paper + "35", glow.lavender + "14"]}
            />
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: auth ? 1 : 0.52,
                  transform: [{ translateX: x }, { translateY: y }],
                },
              ]}
            >
              <LinearGradient
                colors={[
                  "#FFFFFF",
                  glow.blue + "b3",
                  glow.lavender + "50",
                  backgroundAlt + "00",
                ]}
                locations={[0, 0.12, 0.31, 0.61]}
                start={{ x: 0.35, y: 0 }}
                end={{ x: 0.43, y: 1 }}
                style={{
                  position: "absolute",
                  right: -size * 0.82,
                  top: auth ? size * 0.04 : -size * 0.72,
                  width: size * 1.34,
                  height: size * 1.34,
                  borderRadius: size,
                  transform: [{ rotate: "-34deg" }, { scaleY: 0.76 }],
                }}
              />
            </Animated.View>
            <Animated.View
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                right: 0,
                opacity: auth ? 1 : 0.8,
                transform: [{ translateY: y }],
              }}
            >
              <LinearGradient
                colors={[
                  glow.peach + "00",
                  glow.peach + "00",
                  glow.peach + "90",
                  "#FFEEE5",
                ]}
                locations={[0, 0.64, 0.91, 1]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0.68, y: 0 }}
                end={{ x: 0.14, y: 1 }}
              />
              <View
                style={{
                  position: "absolute",
                  right: -size * 0.27,
                  bottom: -size * (auth ? 0.91 : 0.73),
                  width: size * 1.34,
                  height: size * 1.34,
                  borderRadius: size,
                  transform: [{ rotate: "-31deg" }, { scaleY: 0.7 }],
                  overflow: "hidden",
                }}
              >
                <LinearGradient
                  colors={["#FFFFFF", glow.lavender, "#E8EBFC", glow.blue]}
                  locations={[0, 0.11, 0.56, 1]}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.43, y: 0.8 }}
                />
                <LinearGradient
                  colors={["#FFF8F2", glow.peach + "9c", glow.lavender + "00"]}
                  locations={[0, 0.3, 0.78]}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0.06, y: 0.22 }}
                  end={{ x: 0.65, y: 0.5 }}
                />
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      borderRadius: size,
                      borderWidth: 1.5,
                      borderColor: "#FFFFFFA8",
                    },
                  ]}
                />
              </View>
            </Animated.View>
          </>
        )}
      </Animated.View>
    </View>
  );
}

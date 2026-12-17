import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from "react-native";
import { timing, useTheme } from "./theme";

const Motion = createContext(true);
export const useReducedMotion = () => useContext(Motion);
export const native = Platform.OS !== "web";
export const soften = Easing.bezier(0.22, 0.75, 0.27, 1);

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [reduce, set] = useState(true);
  useEffect(() => {
    if (!native) {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      const update = () => set(query.matches);
      update();
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (active) set(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", set);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return <Motion.Provider value={reduce}>{children}</Motion.Provider>;
}

export function Appear({
  children,
  fill = false,
  sheet = false,
}: {
  children: React.ReactNode;
  fill?: boolean;
  sheet?: boolean;
}) {
  const reduce = useReducedMotion();
  const p = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) {
      p.setValue(1);
      return;
    }
    const anim = Animated.timing(p, {
      toValue: 1,
      duration: sheet ? timing.sheet : timing.reveal,
      easing: soften,
      useNativeDriver: native,
    });
    anim.start();
    return () => anim.stop();
  }, [p, reduce, sheet]);
  return (
    <Animated.View
      style={{
        flex: fill ? 1 : undefined,
        opacity: p,
        transform: [
          {
            translateY: p.interpolate({
              inputRange: [0, 1],
              outputRange: [sheet ? 16 : 7, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

const Control = Animated.createAnimatedComponent(Pressable);
export function Press({
  style,
  disabled,
  children,
  ...props
}: Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { common } = useTheme();
  const reduce = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const [focused, focus] = useState(false);
  const [pressed, press] = useState(false);
  function feedback(down: boolean) {
    press(down);
    if (!reduce)
      Animated.timing(scale, {
        toValue: down ? 0.98 : 1,
        duration: timing.press,
        easing: soften,
        useNativeDriver: native,
      }).start();
  }
  return (
    <Control
      {...props}
      aria-selected={
        props.accessibilityRole === "tab"
          ? props.accessibilityState?.selected
          : undefined
      }
      aria-checked={props.accessibilityState?.checked}
      aria-busy={props.accessibilityState?.busy}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      onPressIn={() => feedback(true)}
      onPressOut={() => feedback(false)}
      onFocus={() => focus(true)}
      onBlur={() => focus(false)}
      style={[
        style,
        focused && common.focus,
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.58 },
        !reduce && { transform: [{ scale }] },
      ]}
    >
      {children}
    </Control>
  );
}

export function Reaction({
  active,
  children,
}: {
  active: boolean;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const p = useRef(new Animated.Value(0)).current;
  const previous = useRef(active);
  useEffect(() => {
    const changed = previous.current !== active;
    previous.current = active;
    if (!changed || reduce) {
      p.setValue(0);
      return;
    }
    p.setValue(0);
    const anim = Animated.timing(p, {
      toValue: 1,
      duration: timing.reaction,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: native,
    });
    anim.start();
    return () => anim.stop();
  }, [active, reduce, p]);
  return (
    <Animated.View
      style={{
        transform: [
          {
            scale: p.interpolate({
              inputRange: [0, 0.42, 1],
              outputRange: [1, active ? 1.22 : 0.88, 1],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

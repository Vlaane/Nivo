import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  AccessibilityInfo,
  Easing,
  Platform,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { useTheme, Btn, Title } from "./ui";

export function Appear({
  children,
  fill = false,
}: {
  children: React.ReactNode;
  fill?: boolean;
}) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let alive = true;
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    });
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!alive) return;
        if (reduced) value.setValue(1);
        else animation.start();
      })
      .catch(() => value.setValue(1));
    return () => {
      alive = false;
      animation.stop();
    };
  }, [value]);
  return (
    <Animated.View
      style={{
        flex: fill ? 1 : undefined,
        opacity: value,
        transform: [
          {
            translateY: value.interpolate({
              inputRange: [0, 1],
              outputRange: [8, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
export const TabInset = React.createContext(0);
export const PageScroll = React.createContext<((field: View) => void) | null>(
  null,
);
export function Page({
  title,
  action,
  reload,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  reload?: () => Promise<void>;
  children: React.ReactNode;
}) {
  const { common, accent } = useTheme();
  const inset = React.useContext(TabInset);
  const page = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const reveal = React.useCallback((field: View) => {
    if (!content.current) return;
    field.measureLayout(content.current, (_, y) => {
      page.current?.scrollTo({ y: Math.max(0, y - 180), animated: true });
    });
  }, []);
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    if (refreshing || !reload) return;
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <Appear fill>
      <ScrollView
        ref={page}
        style={{ flex: 1 }}
        scrollIndicatorInsets={{ bottom: inset }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        alwaysBounceVertical
        refreshControl={
          reload && Platform.OS !== "web" ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[accent]}
              tintColor={accent}
            />
          ) : undefined
        }
        contentContainerStyle={{
          width: "100%",
          maxWidth: 630,
          alignSelf: "center",
          paddingHorizontal: 16,
          paddingTop: 14,
          paddingBottom: 24 + inset,
          gap: 16,
        }}
      >
        <View ref={content} collapsable={false} style={{ gap: 16 }}>
          <View style={common.between}>
            <Title>{title}</Title>
            <View style={common.row}>
              {Platform.OS === "web" && reload && (
                <Btn
                  compact
                  soft
                  icon="refresh"
                  label=""
                  accessibilityLabel="Обновить"
                  run={refresh}
                />
              )}
              {action}
            </View>
          </View>
          <PageScroll.Provider value={reveal}>{children}</PageScroll.Provider>
        </View>
      </ScrollView>
    </Appear>
  );
}

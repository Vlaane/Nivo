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
import { accent, Btn, common, Title } from "./ui";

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
        style={{ flex: 1 }}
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
          paddingBottom: 24,
          gap: 16,
        }}
      >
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
        {children}
      </ScrollView>
    </Appear>
  );
}

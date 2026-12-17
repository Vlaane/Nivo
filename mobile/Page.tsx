import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { useTheme, Title } from "./ui";

import { Appear, useReducedMotion } from "./Motion";
export { Appear } from "./Motion";
export const TabInset = React.createContext(0);
export const TabRefresh = React.createContext(0);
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
  const reduce = useReducedMotion();
  const inset = React.useContext(TabInset);
  const page = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const reveal = React.useCallback(
    (field: View) => {
      if (!content.current) return;
      field.measureLayout(content.current, (_, y) => {
        page.current?.scrollTo({ y: Math.max(0, y - 180), animated: !reduce });
      });
    },
    [reduce],
  );
  const version = React.useContext(TabRefresh);
  const lastVersion = useRef(version);
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);
  const refresh = React.useCallback(async () => {
    if (inFlight.current || !reload) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      await reload();
    } finally {
      inFlight.current = false;
      setRefreshing(false);
    }
  }, [reload]);
  React.useEffect(() => {
    if (lastVersion.current === version) return;
    lastVersion.current = version;
    page.current?.scrollTo({ y: 0, animated: !reduce });
    void refresh();
  }, [version, reduce, refresh]);

  // A swipe must start at the edge, so ordinary scrolling never reloads a page.
  const metrics = useRef({ y: 0, height: 0, content: 0 });
  const pull = useRef<{
    x: number;
    y: number;
    top: boolean;
    bottom: boolean;
  } | null>(null);
  return (
    <Appear fill>
      <ScrollView
        ref={page}
        testID="page-scroll"
        style={{
          flex: 1,
          ...(Platform.OS === "web"
            ? {
                scrollPaddingBottom: inset + 20,
                overscrollBehaviorY: "contain",
              }
            : {}),
        }}
        scrollIndicatorInsets={{ bottom: inset }}
        keyboardShouldPersistTaps="handled"
        // On web, focusing a field also scrolls it into view. Dismissing on
        // that scroll would immediately blur the comment composer.
        keyboardDismissMode={Platform.OS === "web" ? "none" : "on-drag"}
        alwaysBounceVertical
        scrollEventThrottle={32}
        onLayout={({ nativeEvent }) => {
          metrics.current.height = nativeEvent.layout.height;
        }}
        onContentSizeChange={(_, height) => {
          metrics.current.content = height;
        }}
        onScroll={({ nativeEvent }) => {
          metrics.current.y = nativeEvent.contentOffset.y;
        }}
        onTouchStart={({ nativeEvent }) => {
          const { height, content, y } = metrics.current;
          pull.current =
            nativeEvent.touches.length === 1
              ? {
                  x: nativeEvent.touches[0].pageX,
                  y: nativeEvent.touches[0].pageY,
                  top: y <= 2,
                  bottom: y + height >= content - 2,
                }
              : null;
        }}
        onTouchCancel={() => {
          pull.current = null;
        }}
        onTouchEnd={({ nativeEvent }) => {
          const start = pull.current;
          pull.current = null;
          if (!start) return;
          const end = nativeEvent.changedTouches[0];
          if (!end) return;
          const dy = end.pageY - start.y;
          if (
            Math.abs(dy) < 70 ||
            Math.abs(dy) <= Math.abs(end.pageX - start.x)
          )
            return;
          // Native RefreshControl already handles the downward pull.
          if (
            (dy < 0 && start.bottom) ||
            (dy > 0 && start.top && Platform.OS === "web")
          ) {
            void refresh();
          }
        }}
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
          paddingTop: 10,
          paddingBottom: 24 + inset,
          gap: 16,
        }}
      >
        <View ref={content} collapsable={false} style={{ gap: 16 }}>
          <View
            style={[common.between, { flexWrap: "wrap", paddingHorizontal: 4 }]}
          >
            <Title>{title}</Title>
            {action}
          </View>
          <PageScroll.Provider value={reveal}>{children}</PageScroll.Provider>
        </View>
      </ScrollView>
      {refreshing && Platform.OS === "web" && (
        <ActivityIndicator
          pointerEvents="none"
          accessibilityLabel="Обновление данных"
          color={accent}
          style={{ position: "absolute", alignSelf: "center", top: 22 }}
        />
      )}
    </Appear>
  );
}

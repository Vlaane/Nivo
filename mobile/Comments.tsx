import React, { useEffect, useRef, useState } from "react";
import { PageScroll } from "./Page";
import { Keyboard, Platform, ScrollView, Text, View } from "react-native";
import { useTheme, api, Session, Avatar, Btn, Field } from "./ui";

export type Reply = {
  id: number;
  name: string;
  avatar?: string | null;
  text: string;
};
export function Comments({
  s,
  url,
  rows,
  update,
  close,
}: {
  s: Session;
  url: string;
  rows: Reply[];
  update: (rows: Reply[]) => void;
  close: () => void;
}) {
  const { common, line } = useTheme();
  const [text, setText] = useState(""),
    [loading, setLoading] = useState(true),
    [sending, setSending] = useState(false),
    [error, setError] = useState("");
  const scroll = useRef<ScrollView>(null);
  const [focused, setFocused] = useState(false);
  const page = React.useContext(PageScroll);
  const composer = useRef<View>(null);
  useEffect(() => {
    if (!focused || Platform.OS === "web") return;
    function reveal() {
      if (composer.current) page?.(composer.current);
    }
    const listener = Keyboard.addListener("keyboardDidShow", reveal);
    const timer = setTimeout(reveal, 350);
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, [page, loading, focused]);
  const endpoint = url + "/comments";
  const onUpdate = useRef(update);
  onUpdate.current = update;
  useEffect(() => {
    let active = true;
    api(endpoint, s)
      .then((next) => {
        if (active) onUpdate.current(next);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint, s]);
  async function send() {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    try {
      const next: Reply = await api(endpoint, s, { text: value });
      update([...rows, next]);
      setText((old) => (old === text ? "" : old));
      setError("");
    } finally {
      setSending(false);
    }
  }
  return (
    <View
      style={{ gap: 10, borderTopWidth: 1, borderColor: line, paddingTop: 10 }}
    >
      <View style={common.between}>
        <Text style={common.label}>Комментарии · {rows.length}</Text>
        <Btn
          label=""
          icon="close"
          accessibilityLabel="Закрыть комментарии"
          compact
          soft
          run={close}
        />
      </View>
      <ScrollView
        nestedScrollEnabled
        ref={scroll}
        style={{ maxHeight: 225 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          scroll.current?.scrollToEnd({ animated: false })
        }
        contentContainerStyle={{ gap: 12 }}
      >
        {!!error && <Text style={common.error}>{error}</Text>}
        {!rows.length && !loading && !error && (
          <Text style={common.hint}>Напишите первый комментарий</Text>
        )}
        {rows.map((c) => (
          <View key={c.id} style={[common.row, { alignItems: "flex-start" }]}>
            <Avatar photo={c.avatar} name={c.name} size={30} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={common.label}>{c.name}</Text>
              <Text style={common.body}>{c.text}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View ref={composer} collapsable={false} style={common.row}>
        <View style={{ flex: 1 }}>
          <Field
            autoFocus
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Комментарий"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
            autoCapitalize="sentences"
            style={{ maxHeight: 100 }}
          />
        </View>
        <Btn
          compact
          icon="arrow-up"
          label=""
          accessibilityLabel="Отправить"
          disabled={!text.trim() || loading || sending}
          run={send}
        />
      </View>
    </View>
  );
}

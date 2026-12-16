import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { api, Session, Avatar, Btn, Field, common, paper, line } from "./ui";

export type Reply = { id: number; name: string; text: string };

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
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<ScrollView>(null);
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
      setText("");
      setError("");
    } finally {
      setSending(false);
    }
  }
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={close}
      presentationStyle="fullScreen"
    >
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: paper }}>
          <KeyboardAvoidingView
            style={{
              flex: 1,
              width: "100%",
              maxWidth: 630,
              alignSelf: "center",
            }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View
              style={[
                common.between,
                { padding: 16, borderBottomWidth: 1, borderColor: line },
              ]}
            >
              <Text style={[common.label, { fontSize: 19 }]}>
                Комментарии · {rows.length}
              </Text>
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
              ref={scroll}
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() =>
                scroll.current?.scrollToEnd({ animated: false })
              }
              onLayout={() => scroll.current?.scrollToEnd({ animated: false })}
              contentContainerStyle={{ padding: 18, gap: 20 }}
            >
              {!!error && <Text style={common.error}>{error}</Text>}
              {!rows.length && !loading && !error && (
                <Text style={common.hint}>Напишите первый комментарий</Text>
              )}
              {rows.map((c) => (
                <View
                  key={c.id}
                  style={[common.row, { alignItems: "flex-start" }]}
                >
                  <Avatar name={c.name} size={36} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={common.label}>{c.name}</Text>
                    <Text style={common.body}>{c.text}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View
              style={[
                common.row,
                { padding: 12, borderTopWidth: 1, borderColor: line },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Field
                  placeholder="Комментарий"
                  value={text}
                  onChangeText={setText}
                  editable={!sending}
                  multiline
                  maxLength={2000}
                  autoCapitalize="sentences"
                  style={{ maxHeight: 115 }}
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
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

import { AmbientBackdrop } from "./AmbientBackdrop";
import { useReducedMotion } from "./Motion";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { api, Btn, Box, Session, useTheme } from "./ui";
import { Page } from "./Page";
import { Info, ProfileHeader } from "./ProfileParts";
import { Feed } from "./Social";

type Person = {
  name: string;
  avatar: string | null;
  details: Info | null;
  request_id: number | null;
  relation: "friends" | "sent" | "incoming" | null;
};

export function Visitor({
  uid,
  s,
  close,
  changed,
}: {
  uid: number;
  s: Session;
  close: () => void;
  changed: () => void;
}) {
  const { common, accent, paper } = useTheme();
  const [person, setPerson] = useState<Person>();
  const [error, setError] = useState("");
  const request = useRef(0);
  async function load() {
    const key = ++request.current;
    try {
      const next = await api("/people/" + uid, s);
      if (key === request.current) {
        setPerson(next);
        setError("");
      }
    } catch (e) {
      if (key === request.current) {
        setPerson(undefined);
        setError((e as Error).message);
      }
    }
  }
  useEffect(() => {
    void load();
  }, [uid, s]);
  async function respond(method: "POST" | "PUT" | "DELETE") {
    if (method === "POST") await api("/people/" + uid + "/invite", s, {});
    else await api("/friends/" + person?.request_id, s, undefined, method);
    changed();
    await load();
  }
  const back = (
    <Btn compact soft icon="chevron-back" label="Назад" run={close} />
  );
  const header = person ? (
    <Box>
      <ProfileHeader
        displayName={person.name}
        avatar={person.avatar}
        info={person.details}
      />
      {!person.details && (
        <Text style={common.hint}>
          Закрытый профиль. Стена доступна только друзьям.
        </Text>
      )}
      {person.relation === "friends" ? (
        <Text style={common.link}>Вы друзья</Text>
      ) : person.relation === "incoming" ? (
        <>
          <Text style={common.hint}>Входящая заявка в друзья</Text>
          <View style={common.between}>
            <Btn compact label="Принять" run={() => respond("PUT")} />
            <Btn compact soft label="Отклонить" run={() => respond("DELETE")} />
          </View>
        </>
      ) : person.relation === "sent" ? (
        <Btn
          soft
          compact
          label="Отменить заявку"
          run={() => respond("DELETE")}
        />
      ) : (
        <Btn
          icon="person-add-outline"
          compact
          label="Добавить в друзья"
          run={() => respond("POST")}
        />
      )}
    </Box>
  ) : error ? (
    <Box>
      <Text style={common.error}>{error}</Text>
      <Btn label="Повторить" run={load} />
    </Box>
  ) : (
    <ActivityIndicator color={accent} />
  );
  const reduce = useReducedMotion();
  return (
    <Modal
      animationType={reduce ? "none" : "fade"}
      visible
      onRequestClose={close}
    >
      <SafeAreaProvider style={{ backgroundColor: paper }}>
        <AmbientBackdrop />
        <SafeAreaView style={{ flex: 1 }}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            {person?.details ? (
              <Feed
                s={s}
                author={uid}
                title="Профиль"
                action={back}
                header={
                  <>
                    {header}
                    <Text style={common.section}>Стена</Text>
                  </>
                }
                refreshHeader={load}
              />
            ) : (
              <Page title="Профиль" action={back} reload={load}>
                {header}
              </Page>
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

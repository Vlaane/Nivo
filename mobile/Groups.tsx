import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Page } from "./Page";
import { Feed, emptyDraft } from "./Social";
import { Session, api, Btn, Box, Field, Avatar, common, font } from "./ui";

type Group = {
  id: number;
  title: string;
  description: string;
  joined: boolean;
  owned: boolean;
  members: number;
};
function Form({
  s,
  group,
  done,
  cancel,
}: {
  s: Session;
  group?: Group;
  done: (id: number) => Promise<void>;
  cancel: () => void;
}) {
  const [title, T] = useState(group?.title ?? ""),
    [description, D] = useState(group?.description ?? "");
  return (
    <Box>
      <Field
        placeholder="Название сообщества"
        value={title}
        onChangeText={T}
        maxLength={60}
      />
      <Field
        placeholder="Описание"
        multiline
        value={description}
        onChangeText={D}
        maxLength={500}
      />
      <View style={common.between}>
        <Btn compact soft label="Отмена" run={cancel} />
        <Btn
          compact
          disabled={!title.trim() || !description.trim()}
          label={group ? "Сохранить" : "Создать"}
          run={async () => {
            const data = { title, description };
            if (group) {
              await api("/communities/" + group.id, s, data, "PUT");
              await done(group.id);
            } else {
              const created = await api("/communities", s, data);
              await done(created.id);
            }
          }}
        />
      </View>
    </Box>
  );
}

export function Groups({ s, name }: { s: Session; name: string }) {
  const [groups, set] = useState<Group[]>([]),
    [error, fail] = useState(""),
    [edit, editing] = useState(false);
  const [id, open] = useState<number>(),
    [draft, setDraft] = useState(emptyDraft);
  const group = groups.find((g) => g.id === id);
  async function load() {
    try {
      set(await api("/communities", s));
      fail("");
    } catch (e) {
      fail((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, [s]);
  function select(next?: number) {
    if (next !== id) setDraft(emptyDraft());
    open(next);
    editing(false);
  }
  async function done(next: number) {
    await load();
    select(next);
  }
  async function toggle(g: Group) {
    await api(
      "/communities/" + g.id + "/membership",
      s,
      undefined,
      g.joined ? "DELETE" : "PUT",
    );
    await load();
    select(g.joined ? undefined : g.id);
  }
  if (group?.joined)
    return (
      <Feed
        key={id}
        title="Стена"
        community={id}
        s={s}
        name={name}
        draft={draft}
        setDraft={setDraft}
        header={
          <>
            <Btn
              label="Все сообщества"
              soft
              compact
              icon="chevron-back"
              run={() => select()}
            />
            {edit ? (
              <Form
                s={s}
                group={group}
                done={done}
                cancel={() => editing(false)}
              />
            ) : (
              <Box>
                <Text style={[common.label, { fontSize: 21 }]}>
                  {group.title}
                </Text>
                <Text style={common.body}>{group.description}</Text>
                <View style={common.between}>
                  <Text style={common.hint}>Участники · {group.members}</Text>
                  {group.owned ? (
                    <Btn
                      label="Изменить"
                      compact
                      soft
                      run={() => editing(true)}
                    />
                  ) : (
                    <Btn
                      label="Покинуть"
                      compact
                      soft
                      run={() => toggle(group)}
                    />
                  )}
                </View>
              </Box>
            )}
            {!!error && <Text style={common.error}>{error}</Text>}
          </>
        }
      />
    );
  return (
    <Page title="Сообщества" reload={load}>
      {edit ? (
        <Form s={s} done={done} cancel={() => editing(false)} />
      ) : (
        <Btn icon="add" label="Создать сообщество" run={() => editing(true)} />
      )}
      {!!error && <Text style={common.error}>{error}</Text>}
      {!groups.length && !edit && (
        <Text style={common.hint}>
          Создайте первое сообщество. Стену смогут читать и пополнять участники.
        </Text>
      )}
      {groups.map((g) => (
        <Box key={g.id}>
          <View style={common.row}>
            <Avatar name={g.title} />
            <View style={{ flex: 1 }}>
              <Text
                style={[common.label, { fontFamily: font.heavy, fontSize: 18 }]}
              >
                {g.title}
              </Text>
              <Text style={common.hint}>
                {g.owned ? "Вы создатель · " : ""}Участники · {g.members}
              </Text>
            </View>
          </View>
          <Text style={common.body}>{g.description}</Text>
          <Btn
            compact
            soft={g.joined}
            label={g.joined ? "Открыть стену" : "Вступить"}
            run={() => (g.joined ? select(g.id) : toggle(g))}
          />
        </Box>
      ))}
    </Page>
  );
}

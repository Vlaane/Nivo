import { Press } from "./Motion";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useState } from "react";
import { pickPhoto } from "./media";
import { Text, View, ActivityIndicator, ScrollView } from "react-native";
import { Page } from "./Page";
import { Feed, emptyDraft } from "./Social";
import {
  Dialog,
  Segmented,
  useTheme,
  Session,
  api,
  Btn,
  Box,
  Field,
  Avatar,
  font,
} from "./ui";

const modes = ["all", "staff", "owner"] as const;
type Mode = (typeof modes)[number];
const explanation: Record<Mode, string> = {
  all: "Пишут все участники, кроме тех, кому вы запретили публикации.",
  staff: "Пишете вы и модераторы. Назначьте их в списке подписчиков.",
  owner:
    "Только вы можете публиковать записи, в том числе при наличии модераторов.",
};
type Group = {
  posting: Mode;
  can_post: boolean;
  id: number;
  title: string;
  avatar?: string | null;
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
  const { common } = useTheme();
  const [posting, setPosting] = useState<Mode>(group?.posting ?? "all");
  const [avatar, setAvatar] = useState(group?.avatar);
  const [title, T] = useState(group?.title ?? ""),
    [description, D] = useState(group?.description ?? "");
  return (
    <Box>
      <View style={common.row}>
        <Avatar name={title || "Группа"} photo={avatar} size={52} />
        <Btn
          compact
          soft
          icon="image-outline"
          label={avatar ? "Заменить" : "Добавить фото"}
          run={async () => {
            const image = await pickPhoto();
            if (image) setAvatar(image);
          }}
        />
        {!!avatar && (
          <Btn
            compact
            soft
            label=""
            accessibilityLabel="Убрать аватар"
            icon="close"
            run={() => setAvatar(null)}
          />
        )}
      </View>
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
      <Text style={common.label}>Кто может публиковать</Text>
      <Segmented
        items={["Все", "Команда", "Только я"]}
        index={modes.indexOf(posting)}
        select={(i) => setPosting(modes[i])}
      />
      <Text style={common.hint}>{explanation[posting]}</Text>
      <View style={common.between}>
        <Btn compact soft label="Отмена" run={cancel} />
        <Btn
          compact
          disabled={!title.trim() || !description.trim()}
          label={group ? "Сохранить" : "Создать"}
          run={async () => {
            const data = {
              title,
              description,
              posting,
              avatar: avatar === group?.avatar ? undefined : avatar,
            };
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

type Subscriber = {
  id: number;
  name: string;
  avatar: string | null;
  admin: boolean;
  role: "member" | "moderator" | "blocked";
};
function Subscribers({
  s,
  group,
  close,
}: {
  s: Session;
  group: Group;
  close: () => void;
}) {
  const { common, accent } = useTheme();
  const [selected, select] = useState<number>();
  const [saving, setSaving] = useState(false);
  async function assign(id: number, role: Subscriber["role"]) {
    setSaving(true);
    try {
      await api(
        "/communities/" + group.id + "/members/" + id,
        s,
        { role },
        "PUT",
      );
      setRows((old) =>
        old?.map((row) => (row.id === id ? { ...row, role } : row)),
      );
      select(undefined);
    } finally {
      setSaving(false);
    }
  }
  const [rows, setRows] = useState<Subscriber[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api("/communities/" + group.id + "/members", s)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [group.id, s]);
  return (
    <>
      <View style={common.between}>
        <Text style={common.section}>
          Подписчики · {rows?.length ?? group.members}
        </Text>
        <Btn
          label=""
          icon="close"
          soft
          compact
          accessibilityLabel="Закрыть список"
          run={close}
        />
      </View>
      {error ? (
        <Text style={common.error}>{error}</Text>
      ) : !rows ? (
        <ActivityIndicator color={accent} />
      ) : (
        <ScrollView
          style={{ maxHeight: 360 }}
          contentContainerStyle={{ gap: 14 }}
        >
          {rows.map((person) => (
            <View key={person.id} style={{ gap: 8 }}>
              <View style={common.row}>
                <Avatar name={person.name} photo={person.avatar} />
                <View style={{ flex: 1 }}>
                  <Text style={common.label}>{person.name}</Text>
                  {person.admin && (
                    <Text style={common.hint}>Администратор</Text>
                  )}
                  {person.role === "moderator" && (
                    <Text style={common.hint}>Модератор</Text>
                  )}
                  {person.role === "blocked" && (
                    <Text style={common.error}>Публикации запрещены</Text>
                  )}
                </View>
                {group.owned && !person.admin && (
                  <Btn
                    soft
                    compact
                    label="Права"
                    accessibilityLabel={"Права · " + person.name}
                    disabled={saving}
                    run={() =>
                      select(selected === person.id ? undefined : person.id)
                    }
                  />
                )}
              </View>
              {group.owned && !person.admin && selected === person.id && (
                <>
                  {person.role !== "moderator" && (
                    <Btn
                      compact
                      label="Назначить модератором"
                      disabled={saving}
                      run={() => assign(person.id, "moderator")}
                    />
                  )}
                  {person.role !== "member" && (
                    <Btn
                      soft
                      compact
                      label={
                        person.role === "blocked"
                          ? "Снять запрет"
                          : "Снять роль модератора"
                      }
                      disabled={saving}
                      run={() => assign(person.id, "member")}
                    />
                  )}
                  {person.role !== "blocked" && (
                    <Btn
                      soft
                      compact
                      label="Запретить публикации"
                      disabled={saving}
                      run={() => assign(person.id, "blocked")}
                    />
                  )}
                  <Text style={common.hint}>
                    Модератор может писать в режимах «Все» и «Команда». Запрет
                    снимает роль модератора.
                  </Text>
                </>
              )}
            </View>
          ))}
        </ScrollView>
      )}
    </>
  );
}

export function Groups({
  s,
  name,
  avatar,
}: {
  s: Session;
  name: string;
  avatar?: string | null;
}) {
  const { common, accent, muted } = useTheme();
  const [groups, setGroups] = useState<Group[]>();
  const [error, fail] = useState("");
  const [edit, editing] = useState(false);
  const [term, setTerm] = useState("");
  const [id, open] = useState<number>();
  const [draft, setDraft] = useState(emptyDraft);
  const [dialog, setDialog] = useState<"members" | "delete">();
  const group = groups?.find((g) => g.id === id);
  const request = React.useRef(0);
  async function load() {
    const key = ++request.current;
    try {
      const rows: Group[] = await api("/communities", s);
      if (key !== request.current) return;
      setGroups(rows);
      fail("");
      if (id && !rows.some((g) => g.id === id)) select();
    } catch (e) {
      if (key === request.current) fail((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, [s]);
  function select(next?: number) {
    if (next !== id) setDraft(emptyDraft());
    open(next);
    editing(false);
    setDialog(undefined);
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
  if (group) {
    const header = (
      <>
        <Btn
          label="Все сообщества"
          soft
          compact
          icon="chevron-back"
          run={() => select()}
        />
        {edit && group.owned ? (
          <Form s={s} group={group} done={done} cancel={() => editing(false)} />
        ) : (
          <Box>
            <View style={common.row}>
              <Avatar photo={group.avatar} name={group.title} size={56} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={common.section}>{group.title}</Text>
                {group.owned && (
                  <Text style={common.hint}>Вы администратор</Text>
                )}
              </View>
            </View>
            <Text style={common.body}>{group.description}</Text>
            {group.owned ? (
              <Text style={common.hint}>{explanation[group.posting]}</Text>
            ) : (
              group.joined &&
              !group.can_post && (
                <Text style={common.hint}>
                  Вы можете читать и комментировать записи. Публикация на стене
                  недоступна.
                </Text>
              )
            )}
            <View style={[common.between, { flexWrap: "wrap", gap: 6 }]}>
              {group.joined ? (
                <Btn
                  compact
                  soft
                  label={"Подписчики · " + group.members}
                  run={() => setDialog("members")}
                />
              ) : (
                <Text style={common.hint}>Подписчики · {group.members}</Text>
              )}
              {group.owned ? (
                <Btn label="Изменить" compact soft run={() => editing(true)} />
              ) : (
                <Btn
                  compact
                  soft={group.joined}
                  label={group.joined ? "Покинуть" : "Вступить"}
                  run={() => toggle(group)}
                />
              )}
              {group.owned && (
                <Btn
                  compact
                  soft
                  icon="trash-outline"
                  label=""
                  accessibilityLabel="Удалить сообщество"
                  run={() => setDialog("delete")}
                />
              )}
            </View>
          </Box>
        )}
        {!!error && <Text style={common.error}>{error}</Text>}
        {dialog && (
          <Dialog close={() => setDialog(undefined)}>
            {dialog === "members" ? (
              <Subscribers
                group={group}
                s={s}
                close={() => setDialog(undefined)}
              />
            ) : (
              group.owned && (
                <>
                  <Text style={common.section}>
                    Удалить сообщество «{group.title}»?
                  </Text>
                  <Text style={common.hint}>
                    Все записи, комментарии и лайки на стене исчезнут. Отменить
                    удаление нельзя.
                  </Text>
                  <View style={common.between}>
                    <Btn
                      compact
                      soft
                      label="Отмена"
                      run={() => setDialog(undefined)}
                    />
                    <Btn
                      compact
                      soft
                      destructive
                      label="Удалить"
                      run={async () => {
                        await api(
                          "/communities/" + group.id,
                          s,
                          undefined,
                          "DELETE",
                        );
                        setGroups((old) =>
                          old?.filter((g) => g.id !== group.id),
                        );
                        select();
                        await load();
                      }}
                    />
                  </View>
                </>
              )
            )}
          </Dialog>
        )}
      </>
    );
    return group.joined ? (
      <Feed
        key={group.id}
        title="Стена"
        community={group.id}
        canPost={group.can_post}
        s={s}
        name={name}
        avatar={avatar}
        draft={draft}
        setDraft={setDraft}
        header={header}
        refreshHeader={load}
      />
    ) : (
      <Page title="Сообщество" reload={load}>
        {header}
      </Page>
    );
  }
  const query = term.trim().toLowerCase();
  const matches = groups?.filter((g) =>
    (g.title + " " + g.description).toLowerCase().includes(query),
  );
  return (
    <Page title="Сообщества" reload={load}>
      {edit ? (
        <Form s={s} done={done} cancel={() => editing(false)} />
      ) : (
        <>
          <Field
            icon="search-outline"
            placeholder="Поиск сообществ"
            value={term}
            onChangeText={setTerm}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          <Btn
            icon="add"
            label="Создать сообщество"
            run={() => editing(true)}
          />
        </>
      )}
      {!!error && <Text style={common.error}>{error}</Text>}
      {!edit && !error && !groups && <ActivityIndicator color={accent} />}
      {!edit && matches?.length === 0 && (
        <Text style={common.hint}>
          {query ? "Сообщества не найдены." : "Создайте первое сообщество."}
        </Text>
      )}
      {!edit && (
        <View style={{ gap: 8 }}>
          {matches?.map((g) => (
            <Press
              key={g.id}
              accessibilityRole="button"
              accessibilityLabel={g.title}
              onPress={() => select(g.id)}
              style={[
                common.panel,
                common.row,
                {
                  padding: 11,
                  paddingHorizontal: 13,
                  borderRadius: 18,
                },
              ]}
            >
              <Avatar name={g.title} photo={g.avatar} size={44} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text
                  style={[
                    common.label,
                    { fontFamily: font.bold, fontSize: 16 },
                  ]}
                >
                  {g.title}
                </Text>
                <Text numberOfLines={1} style={[common.hint, { fontSize: 12 }]}>
                  Подписчики · {g.members}
                  {g.owned ? "  ·  Админ" : g.joined ? "  ·  Вы в группе" : ""}
                </Text>
              </View>
              <Ionicons name="chevron-forward" color={muted} size={19} />
            </Press>
          ))}
        </View>
      )}
    </Page>
  );
}

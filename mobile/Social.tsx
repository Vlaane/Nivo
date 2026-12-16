import { Page, Appear } from "./Page";
import { Comments, Reply } from "./Comments";
import { Card } from "./Moments";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View, Text, Image, Pressable } from "react-native";

import * as Picker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { randomUUID } from "expo-crypto";
import {
  api,
  Session,
  Avatar,
  line,
  Box,
  Field,
  Btn,
  common,
  muted,
  accent,
  Glass,
  tint,
  serif,
  Landscape,
  ink,
} from "./ui";

type Props = { s: Session };
type Friend = {
  id: number;
  name: string;
  incoming: boolean;
  accepted: boolean;
};
type Item = {
  id: number;
  name: string;
  text: string;
  created_at: string | null;
  photo: string | null;
  likes: number;
  liked: boolean;
  owned: boolean;
  comments: Reply[];
};

export function Friends({
  s,
  initialInvite,
}: Props & { initialInvite: boolean }) {
  const [adding, setAdding] = useState(initialInvite);
  const [email, setEmail] = useState("");
  const [list, setList] = useState<Friend[]>();
  const [error, setError] = useState("");
  const request = useRef(0);
  async function load() {
    const id = ++request.current;
    try {
      const result = await api("/friends", s);
      if (id === request.current) {
        setList(result);
        setError("");
      }
    } catch (e) {
      if (id === request.current) setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
  }, [s]);
  async function invite() {
    if (!email.trim().includes("@")) throw Error("Введите email друга");
    await api("/friends", s, { email: email.trim() });
    setEmail((current) => (current === email ? "" : current));
    setAdding(false);
    await load();
  }
  async function respond(id: number, method: "PUT" | "DELETE") {
    await api("/friends/" + id, s, undefined, method);
    await load();
  }
  const groups = [
    {
      title: "Входящие заявки",
      people: list?.filter((f) => !f.accepted && f.incoming),
    },
    {
      title: "Отправленные заявки",
      people: list?.filter((f) => !f.accepted && !f.incoming),
    },
    { title: "Мои друзья", people: list?.filter((f) => f.accepted) },
  ];
  return (
    <Page title="Друзья" reload={load}>
      <Btn
        icon={adding ? "close" : "person-add-outline"}
        label={adding ? "Закрыть" : "Добавить друга"}
        run={() => setAdding(!adding)}
      />
      {adding && (
        <Appear>
          <Box>
            <Field
              label="Пригласить в свой круг"
              placeholder="Email друга"
              value={email}
              onChangeText={setEmail}
              icon="mail-outline"
              autoCorrect={false}
              keyboardType="email-address"
            />
            <Btn
              icon="person-add-outline"
              label="Отправить заявку"
              run={invite}
            />
          </Box>
        </Appear>
      )}
      {error ? (
        <Text style={common.error}>{error}</Text>
      ) : !list ? (
        <ActivityIndicator color={accent} />
      ) : (
        !list.length && (
          <Text style={common.hint}>
            Здесь появятся друзья и заявки. Для приглашения нужен email друга.
          </Text>
        )
      )}
      {groups.map(
        ({ title, people }) =>
          people &&
          people.length > 0 && (
            <View key={title} style={{ gap: 10 }}>
              <Text style={[common.label, { fontFamily: serif, fontSize: 20 }]}>
                {title} · {people.length}
              </Text>
              {people.map((friend) => (
                <View
                  key={friend.id}
                  style={{
                    gap: 10,
                    paddingVertical: 12,
                    borderBottomColor: line,
                    borderBottomWidth: 1,
                  }}
                >
                  <View style={common.row}>
                    <Avatar name={friend.name} />
                    <View style={{ flex: 1 }}>
                      <Text style={common.label}>{friend.name}</Text>
                      {friend.accepted ? (
                        <Text style={common.hint}>Вы друзья</Text>
                      ) : (
                        !friend.incoming && (
                          <Text style={common.hint}>Заявка отправлена</Text>
                        )
                      )}
                    </View>
                    {!friend.accepted && !friend.incoming && (
                      <Btn
                        compact
                        soft
                        label="Отменить"
                        run={() => respond(friend.id, "DELETE")}
                      />
                    )}
                  </View>
                  {!friend.accepted && friend.incoming && (
                    <View style={common.row}>
                      <View style={{ flex: 1 }}>
                        <Btn
                          compact
                          label="Принять"
                          run={() => respond(friend.id, "PUT")}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Btn
                          compact
                          soft
                          label="Отклонить"
                          run={() => respond(friend.id, "DELETE")}
                        />
                      </View>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ),
      )}
    </Page>
  );
}

function Photo({ src }: { src: string }) {
  const uri = "data:image/jpeg;base64," + src;
  const [ratio, setRatio] = useState(1);
  useEffect(() => {
    let active = true;
    Image.getSize(
      uri,
      (width, height) => {
        if (active && width && height) setRatio(width / height);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [uri]);
  return (
    <Image
      source={{ uri }}
      resizeMode="contain"
      style={{ width: "100%", aspectRatio: ratio, borderRadius: 15 }}
    />
  );
}

type Draft = { text: string; photo?: string; key: string };
type ComposerProps = Props & {
  name: string;
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
};
export function emptyDraft(): Draft {
  return { text: "", key: randomUUID() };
}

function Composer({
  s,
  draft,
  setDraft,
  name,
  reload,
}: ComposerProps & { reload: () => Promise<void> }) {
  const [studio, show] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  function edit(update: Partial<Pick<Draft, "text" | "photo">>) {
    const key = randomUUID();
    setDraft((current) => ({ ...current, ...update, key }));
  }
  async function choose() {
    setChoosing(true);
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
      });
      if (result.canceled) return;
      const image = result.assets[0];
      const size =
        image.width >= image.height ? { width: 1280 } : { height: 1280 };
      const data = await manipulateAsync(
        image.uri,
        Math.max(image.width, image.height) > 1280 ? [{ resize: size }] : [],
        { format: SaveFormat.JPEG, compress: 0.8, base64: true },
      );
      if (!data.base64) throw Error("Выберите другое фото");
      edit({ photo: data.base64 });
    } finally {
      setChoosing(false);
    }
  }
  async function publish() {
    if (!draft.text.trim()) throw Error("Добавьте текст");
    setPublishing(true);
    try {
      await api("/posts", s, draft);
      const next = emptyDraft();
      setDraft((current) => (current.key === draft.key ? next : current));
      await reload();
    } finally {
      setPublishing(false);
    }
  }
  if (studio)
    return (
      <Box>
        <Card
          name={name}
          text={draft.text}
          close={() => show(false)}
          attach={(photo, phrase) => {
            edit({ photo, text: draft.text.trim() ? draft.text : phrase });
            show(false);
          }}
        />
      </Box>
    );
  return (
    <Box>
      <View style={common.row}>
        <Avatar name={name} size={38} />
        <Text style={[common.label, { flex: 1 }]} numberOfLines={1}>
          {name}
        </Text>
        {!!draft.text && (
          <Text style={common.hint}>{draft.text.length} / 2000</Text>
        )}
      </View>
      <Field
        placeholder="Что нового?"
        multiline
        value={draft.text}
        editable={!publishing}
        onChangeText={(text) => edit({ text })}
        autoCapitalize="sentences"
        style={{ minHeight: 62 }}
        maxLength={2000}
      />
      {draft.photo && <Photo src={draft.photo} />}
      <View style={common.between}>
        <Btn
          compact
          soft
          icon={draft.photo ? "close" : "image-outline"}
          label={draft.photo ? "Убрать" : "Фото"}
          disabled={publishing}
          run={draft.photo ? () => edit({ photo: undefined }) : choose}
        />
        {!draft.photo && (
          <Btn
            compact
            soft
            icon="layers-outline"
            label="Карточка"
            disabled={choosing || publishing}
            run={() => show(true)}
          />
        )}
      </View>
      <View>
        <Btn
          compact
          icon="arrow-up-outline"
          label="Опубликовать"
          disabled={choosing || !draft.text.trim()}
          run={publish}
        />
      </View>
    </Box>
  );
}

function Entry({
  s,
  item,
  refresh,
  remove,
  update,
}: Props & {
  item: Item;
  refresh: () => Promise<void>;
  remove: () => void;
  update: (rows: Reply[]) => void;
}) {
  const [discuss, setDiscuss] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const url = "/posts/" + item.id;
  const date = item.created_at && new Date(item.created_at);
  const last = item.comments[item.comments.length - 1];
  return (
    <Box>
      <View style={common.row}>
        <Avatar name={item.name} />
        <View style={{ flex: 1 }}>
          <Text style={common.label}>{item.name}</Text>
          {date && (
            <Text style={common.hint}>
              {date.toLocaleString("ru-RU", {
                day: "numeric",
                month: "short",
                year:
                  date.getFullYear() === new Date().getFullYear()
                    ? undefined
                    : "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          )}
        </View>
        {item.owned && (
          <Btn
            compact
            soft
            label=""
            accessibilityLabel="Удалить запись"
            icon="trash-outline"
            run={() => setConfirm(true)}
          />
        )}
      </View>
      {confirm && (
        <View style={{ gap: 10 }}>
          <Text style={common.body}>
            Удалить запись вместе с лайками и комментариями?
          </Text>
          <View style={common.row}>
            <Btn compact soft label="Отмена" run={() => setConfirm(false)} />
            <Btn
              compact
              label="Удалить"
              run={async () => {
                await api(url, s, undefined, "DELETE");
                remove();
              }}
            />
          </View>
        </View>
      )}
      <Text
        style={[
          common.body,
          !item.photo && { fontFamily: serif, fontSize: 21, lineHeight: 29 },
        ]}
      >
        {item.text}
      </Text>
      {item.photo && <Photo src={item.photo} />}
      <View style={common.row}>
        <Btn
          compact
          soft={!item.liked}
          icon={item.liked ? "heart" : "heart-outline"}
          accessibilityLabel={item.liked ? "Убрать лайк" : "Поставить лайк"}
          label={String(item.likes)}
          run={async () => {
            await api(
              url + "/like",
              s,
              undefined,
              item.liked ? "DELETE" : "PUT",
            );
            await refresh();
          }}
        />
        <Btn
          compact
          soft
          icon="chatbubble-outline"
          label={String(item.comments.length)}
          accessibilityLabel="Комментарии"
          run={() => setDiscuss(true)}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => setDiscuss(true)}
        style={{ gap: 7, paddingVertical: 6 }}
      >
        {last && (
          <Text style={common.body} numberOfLines={3}>
            <Text style={common.label}>{last.name} </Text>
            {last.text}
          </Text>
        )}
        <Text style={common.hint}>
          {item.comments.length > 1
            ? "Все комментарии · " + item.comments.length
            : "Написать комментарий"}
        </Text>
      </Pressable>
      {discuss && (
        <Comments
          s={s}
          url={url}
          rows={item.comments}
          update={update}
          close={() => setDiscuss(false)}
        />
      )}
    </Box>
  );
}

function EmptyFeed({ openFriends }: { openFriends: () => void }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 8, gap: 12 }}>
      <View style={{ width: 200 }}>
        <Landscape />
      </View>
      <Text style={{ fontFamily: serif, color: ink, fontSize: 23 }}>
        Пока здесь тихо
      </Text>
      <Text style={[common.hint, { textAlign: "center", maxWidth: 260 }]}>
        Добавьте друзей, чтобы видеть их записи и делиться своими.
      </Text>
      <Btn compact soft label="Добавить друга" run={openFriends} />
    </View>
  );
}

export function Feed({
  openFriends,
  ...props
}: ComposerProps & { openFriends: () => void }) {
  const [compose, setCompose] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [mine, setMine] = useState(false);
  const activeFilter = useRef(false);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const request = useRef(0);
  async function load(previous: Item[] = []) {
    // A mutation can finish after the user has switched feeds.
    if (activeFilter.current !== mine) previous = [];
    const id = ++request.current;
    const last = previous[previous.length - 1];
    const query =
      "/feed?mine=" + activeFilter.current + (last ? "&before=" + last.id : "");
    setLoading(true);
    try {
      const rows: Item[] = await api(query, props.s);
      if (id !== request.current) return;
      setItems([...previous, ...rows]);
      setMore(rows.length === 10);
      setError("");
    } catch (e) {
      if (id === request.current) setError((e as Error).message);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, [mine, props.s]);
  return (
    <Page
      title="Лента"
      reload={() => load()}
      action={
        <Btn
          compact
          icon={compose ? "close" : "add"}
          label={
            compose
              ? "Свернуть"
              : props.draft.text || props.draft.photo
                ? "Черновик"
                : "Запись"
          }
          run={() => setCompose(!compose)}
        />
      }
    >
      {compose && (
        <Appear>
          <Composer
            {...props}
            reload={async () => {
              setCompose(false);
              await load();
            }}
          />
        </Appear>
      )}
      <View
        style={[
          common.row,
          {
            gap: 4,
            padding: 4,
            borderRadius: 30,
            backgroundColor: "transparent",
          },
        ]}
      >
        <Glass />
        {["Все записи", "Мои записи"].map((label, index) => {
          const selected = mine === (index === 1);
          return (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={{
                paddingVertical: 10,
                flex: 1,
                alignItems: "center",
                borderRadius: 28,
                backgroundColor: selected ? tint : "transparent",
              }}
              onPress={() => {
                if (selected) return;
                activeFilter.current = index === 1;
                setMine(index === 1);
                setItems([]);
                setMore(false);
                setError("");
                setLoading(true);
              }}
            >
              <Text style={[common.label, { color: selected ? ink : muted }]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!!error && <Text style={common.error}>{error}</Text>}
      {!loading &&
        !error &&
        !items.length &&
        (mine ? (
          <Text style={common.hint}>Здесь будут ваши публикации.</Text>
        ) : (
          <EmptyFeed openFriends={openFriends} />
        ))}
      {items.map((item, index) => (
        <Entry
          key={item.id}
          item={item}
          update={(comments) =>
            setItems((old) =>
              old.map((row) =>
                row.id === item.id ? { ...row, comments } : row,
              ),
            )
          }
          remove={() => {
            setItems((old) => old.filter((row) => row.id !== item.id));
            if (items.length === 1 && more) void load();
          }}
          s={props.s}
          refresh={() => load(items.slice(0, Math.floor(index / 10) * 10))}
        />
      ))}
      {loading ? (
        <ActivityIndicator color={accent} />
      ) : (
        more && <Btn soft label="Ещё" run={() => load(items)} />
      )}
    </Page>
  );
}

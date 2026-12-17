import { useReducedMotion } from "./Motion";
import { ProfileLink } from "./ProfileParts";
import { Page, Appear } from "./Page";
import { Comments, Reply } from "./Comments";
import { PostStudio, Design } from "./PostStudio";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View, Text, Image, Pressable } from "react-native";

import { pickPhoto } from "./media";
import { People } from "./People";
import { Stories } from "./Stories";
import { Modal } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { randomUUID } from "expo-crypto";
import {
  useTheme,
  api,
  Session,
  Avatar,
  Box,
  Field,
  Btn,
  Dialog,
  Landscape,
} from "./ui";

type Props = { s: Session };
type Friend = {
  user_id: number;
  id: number;
  name: string;
  avatar?: string | null;
  incoming: boolean;
  accepted: boolean;
};
type Item = {
  author: number;
  id: number;
  name: string;
  avatar?: string | null;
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
  friendRevision,
  onCount,
  pending,
}: Props & {
  initialInvite: boolean;
  friendRevision: number;
  onCount: (n: number) => void;
  pending: number;
}) {
  const { common, accent, line } = useTheme();
  const [revision, bump] = useState(0);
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
        onCount(result.filter((f: Friend) => f.incoming && !f.accepted).length);
        bump((v) => v + 1);
        setError("");
      }
    } catch (e) {
      if (id === request.current) setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      request.current++;
    };
  }, [s, friendRevision]);
  useEffect(() => {
    if (
      list &&
      list.filter((f) => f.incoming && !f.accepted).length !== pending
    )
      void load();
  }, [pending]);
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
      <People s={s} reload={load} revision={revision} />
      <Btn
        soft
        lavender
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
            Здесь появятся друзья и заявки. Найдите человека по имени или
            пригласите по почте.
          </Text>
        )
      )}
      {groups.map(
        ({ title, people }) =>
          people &&
          people.length > 0 && (
            <View
              key={title}
              style={{ gap: 8, paddingTop: 6, paddingHorizontal: 4 }}
            >
              <Text style={common.section}>
                {title} · {people.length}
              </Text>
              {people.map((friend) => (
                <View
                  key={friend.id}
                  style={{
                    gap: 10,
                    paddingVertical: 12,
                    borderBottomColor: line,
                    borderBottomWidth: people.length > 1 ? 1 : 0,
                  }}
                >
                  <View style={common.row}>
                    <ProfileLink id={friend.user_id} name={friend.name}>
                      <Avatar photo={friend.avatar} name={friend.name} />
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
                    </ProfileLink>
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
  const reduce = useReducedMotion();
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
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpened(true)}
        accessibilityRole="button"
        accessibilityLabel="Открыть фото"
      >
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={{ width: "100%", aspectRatio: ratio, borderRadius: 15 }}
        />
      </Pressable>
      {opened && (
        <Modal
          visible
          animationType={reduce ? "none" : "fade"}
          onRequestClose={() => setOpened(false)}
        >
          <SafeAreaProvider style={{ backgroundColor: "#000" }}>
            <SafeAreaView style={{ flex: 1 }}>
              <View style={{ flex: 1 }}>
                <Pressable
                  style={{ flex: 1 }}
                  accessibilityRole="button"
                  accessibilityLabel="Вернуться к записи"
                  onPress={() => setOpened(false)}
                >
                  <Image
                    source={{ uri }}
                    resizeMode="contain"
                    style={{ flex: 1, width: "100%" }}
                  />
                </Pressable>
                <View
                  style={{
                    alignSelf: "flex-end",
                    position: "absolute",
                    right: 14,
                    top: 14,
                  }}
                >
                  <Btn
                    soft
                    compact
                    label=""
                    accessibilityLabel="Закрыть фото"
                    icon="close"
                    run={() => setOpened(false)}
                  />
                </View>
              </View>
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      )}
    </>
  );
}

type Draft = { text: string; photo?: string; design?: Design; key: string };
type ComposerProps = Props & {
  avatar?: string | null;
  community?: number;
  name: string;
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
};
export function emptyDraft(): Draft {
  return { text: "", key: randomUUID() };
}

function Composer({
  avatar,
  community,
  s,
  draft,
  setDraft,
  name,
  reload,
}: ComposerProps & { reload: () => Promise<void> }) {
  const { common } = useTheme();
  const [studio, show] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  function edit(update: Partial<Pick<Draft, "text" | "photo" | "design">>) {
    const key = randomUUID();
    setDraft((current) => ({ ...current, ...update, key }));
  }
  async function choose() {
    setChoosing(true);
    try {
      const photo = await pickPhoto();
      if (photo) edit({ photo, design: undefined });
    } finally {
      setChoosing(false);
    }
  }
  async function publish() {
    if (!draft.text.trim()) throw Error("Добавьте текст");
    setPublishing(true);
    try {
      await api("/posts", s, {
        photo: draft.photo,
        text: draft.text,
        key: draft.key,
        community_id: community,
      });
      const next = emptyDraft();
      setDraft((current) => (current.key === draft.key ? next : current));
      await reload();
    } finally {
      setPublishing(false);
    }
  }
  if (studio)
    return (
      <Appear sheet>
        <Box testID="postcard-editor">
          <PostStudio
            photo={draft.photo}
            design={draft.design}
            text={draft.text}
            close={() => show(false)}
            attach={(photo, design) => {
              edit({
                photo,
                design,
                text: draft.text.trim()
                  ? draft.text
                  : design.caption.trim() || design.place.trim(),
              });
              show(false);
            }}
          />
        </Box>
      </Appear>
    );
  return (
    <Box>
      <View style={common.row}>
        <Avatar photo={avatar} name={name} size={38} />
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
      <View style={{ gap: 8 }}>
        <Btn
          compact
          soft
          icon={draft.photo ? "close" : "image-outline"}
          label={draft.photo ? "Убрать" : "Фото"}
          disabled={publishing}
          run={
            draft.photo
              ? () => edit({ photo: undefined, design: undefined })
              : choose
          }
        />
        <Btn
          compact
          soft
          icon="layers-outline"
          label="Конструктор постов"
          disabled={choosing || publishing}
          run={() => show(true)}
        />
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
  const { common } = useTheme();
  const [discuss, setDiscuss] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const url = "/posts/" + item.id;
  const date = item.created_at && new Date(item.created_at);

  return (
    <View style={{ gap: 8 }}>
      <Box>
        <View style={common.row}>
          <ProfileLink id={item.author} name={item.name}>
            <Avatar photo={item.avatar} name={item.name} />
            <View style={{ flex: 1 }}>
              <Text style={common.label}>{item.name}</Text>
              {date && (
                <Text style={common.meta}>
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
          </ProfileLink>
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
          <Dialog close={() => setConfirm(false)}>
            <Text style={common.section}>
              Вы уверены, что хотите удалить запись?
            </Text>
            <Text style={common.hint}>
              Лайки и комментарии тоже будут удалены.
            </Text>
            <View style={common.between}>
              <Btn soft label="Отмена" run={() => setConfirm(false)} />
              <Btn
                soft
                destructive
                label="Удалить"
                run={async () => {
                  await api(url, s, undefined, "DELETE");
                  setConfirm(false);
                  remove();
                }}
              />
            </View>
          </Dialog>
        )}
        <Text style={common.body}> {item.text}</Text>
        {item.photo && <Photo src={item.photo} />}
      </Box>
      <View style={[common.row, { paddingHorizontal: 6 }]}>
        <Btn
          compact
          soft
          liked={item.liked}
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
      {!discuss && item.comments.length > 0 && (
        <View
          style={{
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 12,
            minHeight: 44,
          }}
        >
          {item.comments.slice(-3).map((c) => (
            <Text
              key={c.id}
              style={[common.body, { fontSize: 15, lineHeight: 21 }]}
              numberOfLines={3}
            >
              <Text style={common.label}>{c.name} </Text>
              {c.text}
            </Text>
          ))}
        </View>
      )}
      {discuss && (
        <Comments
          s={s}
          url={url}
          rows={item.comments}
          update={update}
          close={() => setDiscuss(false)}
        />
      )}
    </View>
  );
}

function EmptyFeed({ openFriends }: { openFriends: () => void }) {
  const { common } = useTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: 8, gap: 12 }}>
      <View style={{ width: 200 }}>
        <Landscape />
      </View>
      <Text style={common.section}>Пока здесь тихо</Text>
      <Text style={[common.hint, { textAlign: "center", maxWidth: 260 }]}>
        Добавьте друзей, чтобы видеть их записи и делиться своими.
      </Text>
      <Btn compact soft label="Добавить друга" run={openFriends} />
    </View>
  );
}

export function Feed({
  openFriends,
  mine = false,
  header,
  refreshHeader,
  title = "Лента",
  canPost = true,
  ...props
}: (
  | (ComposerProps & { author?: never; action?: never })
  | (Props & { author: number; action: React.ReactNode; community?: never })
) & {
  openFriends?: () => void;
  mine?: boolean;
  header?: React.ReactNode;
  refreshHeader?: () => Promise<void>;
  title?: string;
  canPost?: boolean;
}) {
  const { common, accent } = useTheme();
  const [revision, bump] = useState(0);
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setFilter(term.trim()), 200);
    return () => clearTimeout(timer);
  }, [term]);
  const [compose, setCompose] = useState(false);
  const [items, setItems] = useState<Item[]>([]);

  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const request = useRef(0);
  async function load(previous: Item[] = []) {
    const id = ++request.current;
    const last = previous[previous.length - 1];
    const query =
      "/feed?mine=" +
      mine +
      (props.author ? "&author_id=" + props.author : "") +
      (props.community ? "&community_id=" + props.community : "") +
      (filter ? "&q=" + encodeURIComponent(filter) : "") +
      (last ? "&before=" + last.id : "");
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
    setItems([]);
    setMore(false);
    void load();
    // A settings update replaces the session object without changing the user.
    // Keep the loaded page and its scroll position when switching themes.
  }, [mine, props.s.token, props.community, props.author, filter]);
  return (
    <Page
      title={title}
      reload={async () => {
        bump((x) => x + 1);
        await Promise.all([load(), refreshHeader?.()]);
      }}
      action={
        !canPost ? undefined : props.author !== undefined ? (
          props.action
        ) : (
          <Btn
            compact
            composeAction={!compose}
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
        )
      }
    >
      {header}
      {!!props.community && (
        <Field
          icon="search-outline"
          placeholder="Поиск по записям"
          value={term}
          onChangeText={setTerm}
          maxLength={200}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      )}
      {!!openFriends && !compose && <Stories s={props.s} revision={revision} />}
      {canPost && props.author === undefined && compose && (
        <Appear sheet>
          <Composer
            {...props}
            reload={async () => {
              setCompose(false);
              await load();
            }}
          />
        </Appear>
      )}
      {!!error && <Text style={common.error}>{error}</Text>}
      {!loading &&
        !error &&
        !items.length &&
        (!openFriends ? (
          <Text style={common.hint}>
            {filter
              ? "По вашему запросу записей нет."
              : mine
                ? "Здесь будут ваши публикации."
                : "На стене пока нет записей."}
          </Text>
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

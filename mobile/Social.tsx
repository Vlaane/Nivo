import React, { useEffect, useState } from "react";
import { View, Text, Image } from "react-native";
import * as Picker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { randomUUID } from "expo-crypto";
import { api, Session, Title, Box, Field, Btn, ink, blue } from "./ui";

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
  photo: string | null;
  likes: number;
  liked: boolean;
  comments: { name: string; text: string }[];
};

export function Friends({ s }: Props) {
  const [email, E] = useState(""),
    [list, L] = useState<Friend[]>([]),
    [error, X] = useState("");
  async function load() {
    L(await api("/friends", s));
    X("");
  }
  useEffect(() => {
    load().catch((e) => X(e.message));
  }, []);
  return (
    <>
      <Title>Друзья</Title>
      <Box>
        <Field
          placeholder="Email друга"
          value={email}
          onChangeText={E}
          keyboardType="email-address"
        />
        <Btn
          label="Отправить заявку"
          run={async () => {
            await api("/friends", s, { email: email.trim() });
            E("");
            await load();
          }}
        />
        <Btn label="Обновить" soft run={load} />
        {error && <Text>{error}</Text>}
      </Box>
      {list.map((f) => (
        <Box key={f.id}>
          <Text style={{ fontWeight: "700", fontSize: 18, color: ink }}>
            {f.name}
          </Text>
          {f.accepted ? (
            <Text>Вы друзья</Text>
          ) : f.incoming ? (
            <Btn
              label="Принять"
              run={async () => {
                await api("/friends/" + f.id, s, undefined, "PUT");
                await load();
              }}
            />
          ) : (
            <Text>Заявка отправлена</Text>
          )}
        </Box>
      ))}
    </>
  );
}
function Photo({ src }: { src: string }) {
  const uri = "data:image/jpeg;base64," + src;
  const [ratio, R] = useState(1);
  useEffect(() => {
    let active = true;
    Image.getSize(
      uri,
      (width, height) => {
        if (active && width && height) R(width / height);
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
function Composer({ s, reload }: Props & { reload: () => Promise<void> }) {
  const [text, T] = useState(""),
    [photo, P] = useState<string>(),
    [key, K] = useState(() => randomUUID());
  async function choose() {
    const r = await Picker.launchImageLibraryAsync({ mediaTypes: ["images"] });
    if (r.canceled) return;
    const a = r.assets[0];
    const data = await manipulateAsync(
      a.uri,
      a.width > 1280 ? [{ resize: { width: 1280 } }] : [],
      { format: SaveFormat.JPEG, compress: 0.8, base64: true },
    );
    if (!data.base64) throw Error("Выберите другое фото");
    P(data.base64);
    K(randomUUID());
  }
  async function publish() {
    if (!text.trim()) throw Error("Добавьте текст");
    await api("/posts", s, { key, text, photo });
    T("");
    P(undefined);
    K(randomUUID());
    await reload();
  }
  return (
    <Box>
      <Field
        placeholder="Что нового?"
        multiline
        value={text}
        onChangeText={(v) => {
          T(v);
          K(randomUUID());
        }}
        maxLength={2000}
      />
      {photo && <Photo src={photo} />}
      <View style={{ flexDirection: "row", gap: 9 }}>
        <View style={{ flex: 1 }}>
          <Btn
            soft
            label={photo ? "Убрать" : "+ Фото"}
            run={
              photo
                ? () => {
                    P(undefined);
                    K(randomUUID());
                  }
                : choose
            }
          />
        </View>
        <View style={{ flex: 2 }}>
          <Btn label="Опубликовать" run={publish} />
        </View>
      </View>
    </Box>
  );
}
function Entry({
  s,
  item,
  refresh,
}: Props & { item: Item; refresh: () => Promise<void> }) {
  const [text, T] = useState("");
  const url = "/posts/" + item.id;
  return (
    <Box>
      <Text style={{ fontWeight: "800", color: blue, fontSize: 17 }}>
        {item.name}
      </Text>
      <Text style={{ color: ink, fontSize: 17, lineHeight: 24 }}>
        {item.text}
      </Text>
      {item.photo && <Photo src={item.photo} />}
      <Btn
        soft={!item.liked}
        label={(item.liked ? "♥" : "♡") + "  " + item.likes}
        run={async () => {
          await api(url + "/like", s, undefined, item.liked ? "DELETE" : "PUT");
          await refresh();
        }}
      />
      {item.comments.map((c, i) => (
        <Text key={i} style={{ color: ink, fontSize: 16 }}>
          <Text style={{ fontWeight: "700" }}>{c.name} </Text>
          {c.text}
        </Text>
      ))}
      <Field
        placeholder="Комментарий"
        value={text}
        onChangeText={T}
        maxLength={2000}
      />
      {!!text.trim() && (
        <Btn
          label="Отправить"
          run={async () => {
            await api(url + "/comments", s, { text });
            T("");
            await refresh();
          }}
        />
      )}
    </Box>
  );
}
export function Feed({ s }: Props) {
  const [items, I] = useState<Item[]>([]),
    [more, M] = useState(false),
    [error, X] = useState("");
  async function load(previous: Item[] = []) {
    const last = previous[previous.length - 1];
    const rows: Item[] = await api(
      "/feed" + (last ? "?before=" + last.id : ""),
      s,
    );
    I([...previous, ...rows]);
    M(rows.length === 10);
    X("");
  }
  useEffect(() => {
    load().catch((e) => X(e.message));
  }, []);
  return (
    <>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Title>Лента</Title>
        <Btn soft label="Обновить" run={() => load()} />
      </View>
      <Composer s={s} reload={() => load()} />
      {error ? (
        <Text>{error}</Text>
      ) : (
        !items.length && (
          <Text>Здесь появятся ваши записи и новости друзей.</Text>
        )
      )}
      {items.map((item, i) => (
        <Entry
          key={item.id}
          item={item}
          s={s}
          refresh={() => load(items.slice(0, Math.floor(i / 10) * 10))}
        />
      ))}
      {more && <Btn label="Ещё" run={() => load(items)} />}
    </>
  );
}

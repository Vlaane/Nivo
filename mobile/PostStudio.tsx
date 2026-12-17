import { Press } from "./Motion";
import React, { useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { pickPhoto } from "./media";
import { share, snapshot } from "./share";
import { Btn, Field, Segmented, font, serif, useTheme } from "./ui";
import { postcardCream } from "./theme";

const styles = StyleSheet.create({
  image: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
});
const covers = [
  { title: "Волна", src: require("./assets/covers/45434.jpg") },
  { title: "Кипарисы", src: require("./assets/covers/436535.jpg") },
  { title: "Букет", src: require("./assets/covers/436121.jpg") },
];
const papers = [postcardCream, "#c2e0fa", "#ffcebd", "#201d2b"];
const colors = ["Кремовый", "Небо", "Персик", "Графит"];
const effects = [
  { title: "Оригинал", colors: ["transparent", "transparent", "transparent"] },
  { title: "Закат", colors: ["#ffae4544", "#fb746520", "#90275a66"] },
  { title: "Лёд", colors: ["#36d3ed55", "#4c6bff28", "#0e195d66"] },
  { title: "Засветка", colors: ["#fff5c0ee", "#ff573344", "transparent"] },
  { title: "Сирень", colors: ["#bca5ff70", "#f294cf33", "#673b9977"] },
  { title: "Дымка", colors: ["#f0eed566", "#fff5df33", "#fff8eb88"] },
] as const;
const frames = ["Без рамки", "Классика", "Арка", "Овал", "Двойная"];
const stickers = [
  "❤️",
  "✨",
  "🔥",
  "🌊",
  "🌙",
  "🪐",
  "☀️",
  "🍒",
  "🦋",
  "🌸",
  "🥰",
  "😎",
];
type Sticker = { glyph: string; x: number; y: number; size: number };
export type Design = {
  photo?: string;
  cover: number;
  frame: number;
  paper: number;
  effect: number;
  caption: string;
  place: string;
  author: string;
  date: string;
  style: number;
  stickers: Sticker[];
};

function Choices({
  items,
  index,
  select,
}: {
  items: string[];
  index: number;
  select: (i: number) => void;
}) {
  const { common, accent, inset } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 7 }}
    >
      {items.map((title, i) => (
        <Press
          key={title}
          accessibilityRole="radio"
          accessibilityState={{ checked: i === index }}
          onPress={() => select(i)}
          style={{
            backgroundColor: inset,
            paddingHorizontal: 12,
            minHeight: 44,
            justifyContent: "center",
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: i === index ? accent : "transparent",
          }}
        >
          <Text style={common.label}>{title}</Text>
        </Press>
      ))}
    </ScrollView>
  );
}

export function PostStudio({
  text,
  photo,
  design,
  close,
  attach,
}: {
  text: string;
  photo?: string;
  design?: Design;
  close: () => void;
  attach: (photo: string, design: Design) => void;
}) {
  const { common, accent, line } = useTheme();
  const view = useRef<View>(null);
  const [d, set] = useState<Design>(
    () =>
      design ?? {
        photo,
        cover: photo ? -1 : 0,
        frame: 1,
        paper: 0,
        effect: 0,
        caption: text.trim().slice(0, 70),
        place: "",
        date: "",
        author: "",
        style: 0,
        stickers: [],
      },
  );
  function change(patch: Partial<Design>) {
    set((old) => ({ ...old, ...patch }));
  }
  const [pickedCover, chooseCover] = useState(!!design);
  const [tab, select] = useState(0);
  const [selected, activate] = useState(0);
  const [loadedPhoto, loaded] = useState<string>();
  const [loadedCover, paint] = useState<number>();
  const [error, fail] = useState("");
  const [width, measure] = useState(300);
  const cover = covers[d.cover];
  const ready =
    !!(cover || d.photo) &&
    (!cover || loadedCover === d.cover) &&
    (!d.photo || loadedPhoto === d.photo);
  const framed = d.frame !== 0;
  const onImage = !!cover || !framed;
  const ink = onImage || d.paper === 3 ? "#fffaf2" : "#201d2b";
  const meta = [d.place, d.date, d.author]
    .filter((x) => x.trim())
    .join("  ·  ");
  const label = !!(d.caption.trim() || meta);
  const active = d.stickers[selected];
  const corner = d.frame === 2 ? width / 2 : d.frame === 3 ? width : 0;
  function move(patch: Partial<Sticker>) {
    change({
      stickers: d.stickers.map((v, i) =>
        i === selected ? { ...v, ...patch } : v,
      ),
    });
  }
  function add(glyph: string) {
    const i = d.stickers.length;
    const sticker = {
      glyph,
      x: [0.77, 0.24, 0.5, 0.74, 0.25, 0.5][i],
      y: [0.21, 0.65, 0.4, 0.6, 0.24, 0.72][i],
      size: 38,
    };
    activate(i);
    change({ stickers: [...d.stickers, sticker] });
  }
  const wash = (
    <LinearGradient
      pointerEvents="none"
      colors={effects[d.effect].colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={common.between}>
        <Text style={[common.section, { flex: 1, fontSize: 19 }]}>
          Конструктор постов
        </Text>
        <Btn
          soft
          compact
          icon="close"
          label=""
          accessibilityLabel="Закрыть конструктор"
          run={close}
        />
      </View>
      <View style={{ width: "100%", maxWidth: 400, alignSelf: "center" }}>
        <View
          ref={view}
          collapsable={false}
          onLayout={(e) => measure(e.nativeEvent.layout.width)}
          style={{
            width: "100%",
            aspectRatio: 4 / 5,
            overflow: "hidden",
            backgroundColor: papers[d.paper],
          }}
        >
          {cover && (
            <Image
              key={d.cover}
              source={cover.src}
              onLoad={() => paint(d.cover)}
              onError={() => fail("Не удалось загрузить обложку")}
              style={styles.image}
              resizeMode="cover"
            />
          )}
          {d.photo ? (
            <View
              style={{
                flex: 1,
                margin: cover ? width * 0.115 : framed ? width * 0.045 : 0,
                marginBottom:
                  onImage && label && cover
                    ? width * 0.32
                    : framed
                      ? width * 0.05
                      : 0,
                padding: cover || d.frame === 4 ? 5 : 0,
                backgroundColor: papers[d.paper],
                borderWidth: d.frame === 4 ? 2 : 0,
                borderColor: d.paper === 3 ? postcardCream : "#292436",
                borderTopLeftRadius: corner,
                borderTopRightRadius: corner,
                borderBottomLeftRadius: d.frame === 3 ? corner : 0,
                borderBottomRightRadius: d.frame === 3 ? corner : 0,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  flex: 1,
                  overflow: "hidden",
                  borderTopLeftRadius: corner,
                  borderTopRightRadius: corner,
                  borderBottomLeftRadius: d.frame === 3 ? corner : 0,
                  borderBottomRightRadius: d.frame === 3 ? corner : 0,
                }}
              >
                <Image
                  source={{ uri: "data:image/jpeg;base64," + d.photo }}
                  style={styles.image}
                  onLoad={() => loaded(d.photo)}
                  onError={() => fail("Выберите другое фото")}
                  resizeMode="cover"
                />
                {wash}
              </View>
            </View>
          ) : (
            wash
          )}
          {label && (
            <View
              style={[
                onImage && {
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  paddingTop: 36,
                },
                { paddingBottom: 18, paddingHorizontal: 16, gap: 4 },
              ]}
            >
              {onImage && (
                <LinearGradient
                  style={StyleSheet.absoluteFill}
                  colors={["transparent", "#09071aca"]}
                />
              )}
              {!!d.caption.trim() && (
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={3}
                  style={{
                    fontFamily:
                      d.style === 0
                        ? serif
                        : d.style === 1
                          ? font.heavy
                          : font.medium,
                    fontSize: width * 0.077,
                    textAlign: d.style === 2 ? "left" : "center",
                    color: ink,
                  }}
                >
                  {d.caption}
                </Text>
              )}
              {!!meta && (
                <Text
                  numberOfLines={2}
                  style={{
                    color: ink,
                    textAlign: d.style === 2 ? "left" : "center",
                    fontFamily: font.medium,
                    fontSize: 12,
                  }}
                >
                  {meta}
                </Text>
              )}
            </View>
          )}
          {d.stickers.map(({ x, y, glyph, size }, i) => (
            <Text
              key={i}
              testID={"post-sticker-" + i}
              style={{
                position: "absolute",
                left: x * width - size * 0.75,
                top: y * width * 1.25 - size * 0.75,
                width: size * 1.5,
                height: size * 1.5,
                lineHeight: size * 1.5,
                fontSize: size,
                textAlign: "center",
              }}
            >
              {glyph}
            </Text>
          ))}
        </View>
        {tab === 3 && active && (
          <Pressable
            accessibilityLabel="Переместить стикер"
            style={StyleSheet.absoluteFill}
            onPress={(e) => {
              // Web clicks use offsets within this overlay. Native gestures expose locationX/Y.
              const event = e.nativeEvent;
              const x =
                "offsetX" in event ? Number(event.offsetX) : event.locationX;
              const y =
                "offsetY" in event ? Number(event.offsetY) : event.locationY;
              if (!Number.isFinite(x) || !Number.isFinite(y)) return;
              const hit = d.stickers.findIndex(
                (item) =>
                  Math.hypot(x - item.x * width, y - item.y * width * 1.25) <
                  item.size * 0.65,
              );
              if (hit !== -1) activate(hit);
              else
                move({
                  x: Math.max(0.12, Math.min(0.88, x / width)),
                  y: Math.max(0.11, Math.min(0.89, y / (width * 1.25))),
                });
            }}
          />
        )}
      </View>
      <Segmented
        items={["Стиль", "Эффект", "Текст", "Стикеры"]}
        index={tab}
        select={select}
      />
      {tab === 0 && (
        <>
          <View style={common.row}>
            <View style={{ flex: 1 }}>
              <Btn
                compact
                soft
                icon="image-outline"
                label={d.photo ? "Заменить фото" : "Выбрать фото"}
                run={async () => {
                  const next = await pickPhoto();
                  if (next) {
                    fail("");
                    change({
                      photo: next,
                      cover: d.photo || pickedCover ? d.cover : -1,
                    });
                  }
                }}
              />
            </View>
            {d.photo && (
              <Btn
                soft
                compact
                icon="trash-outline"
                accessibilityLabel="Убрать снимок"
                label=""
                run={() =>
                  change({ photo: undefined, cover: cover ? d.cover : 0 })
                }
              />
            )}
          </View>
          <Text style={common.label}>Обложка</Text>
          <View style={common.row}>
            {[-1, 0, 1, 2].map((i) => {
              const item = covers[i],
                title = item?.title ?? "Нет";
              return (
                <Press
                  key={i}
                  accessibilityRole="radio"
                  accessibilityLabel={title}
                  disabled={i < 0 && !d.photo}
                  accessibilityState={{ checked: i === d.cover }}
                  onPress={() => {
                    fail("");
                    chooseCover(true);
                    change({ cover: i });
                  }}
                  style={{
                    flex: 1,
                    gap: 4,
                    opacity: i < 0 && !d.photo ? 0.5 : 1,
                  }}
                >
                  <View
                    style={{
                      height: 52,
                      borderRadius: 12,
                      overflow: "hidden",
                      borderWidth: 2,
                      borderColor: i === d.cover ? accent : line,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {item ? (
                      <Image source={item.src} style={styles.image} />
                    ) : (
                      <Text style={common.hint}>∅</Text>
                    )}
                  </View>
                  <Text
                    style={[common.hint, { fontSize: 11, textAlign: "center" }]}
                  >
                    {title}
                  </Text>
                </Press>
              );
            })}
          </View>
          {d.photo && (
            <>
              <Text style={common.label}>Рамка</Text>
              <Choices
                items={frames}
                index={d.frame}
                select={(frame) => change({ frame })}
              />
              {(framed || cover) && (
                <View style={[common.row, { justifyContent: "center" }]}>
                  {papers.map((color, i) => (
                    <Press
                      key={color}
                      accessibilityRole="radio"
                      accessibilityLabel={colors[i]}
                      accessibilityState={{ checked: d.paper === i }}
                      onPress={() => change({ paper: i })}
                      style={{
                        padding: 4,
                        borderRadius: 24,
                        borderWidth: 2,
                        borderColor: d.paper === i ? accent : "transparent",
                      }}
                    >
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          backgroundColor: color,
                          borderRadius: 16,
                          borderColor: line,
                          borderWidth: 1,
                        }}
                      />
                    </Press>
                  ))}
                </View>
              )}
            </>
          )}
        </>
      )}
      {tab === 1 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {effects.map((effect, i) => (
            <Press
              key={effect.title}
              accessibilityRole="radio"
              accessibilityState={{ checked: d.effect === i }}
              onPress={() => change({ effect: i })}
              style={{ width: "30%", flexGrow: 1, gap: 3 }}
            >
              <View
                style={{
                  height: 60,
                  borderRadius: 14,
                  borderWidth: 2,
                  borderColor: d.effect === i ? accent : line,
                  overflow: "hidden",
                }}
              >
                <Image
                  source={
                    d.photo
                      ? { uri: "data:image/jpeg;base64," + d.photo }
                      : cover?.src
                  }
                  style={styles.image}
                />
                <LinearGradient
                  colors={effect.colors}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
              </View>
              <Text style={[common.hint, { textAlign: "center" }]}>
                {effect.title}
              </Text>
            </Press>
          ))}
        </View>
      )}
      {tab === 2 && (
        <>
          <Field
            placeholder="Подпись к фото"
            value={d.caption}
            onChangeText={(caption) => change({ caption })}
            maxLength={70}
          />
          <Segmented
            items={["Книга", "Жирный", "Журнал"]}
            index={d.style}
            select={(style) => change({ style })}
          />
          <Field
            placeholder="Место"
            value={d.place}
            onChangeText={(place) => change({ place })}
            maxLength={36}
          />
          <Field
            placeholder="Дата"
            value={d.date}
            onChangeText={(date) => change({ date })}
            maxLength={16}
          />
          <Field
            placeholder="Автор"
            value={d.author}
            onChangeText={(author) => change({ author })}
            maxLength={30}
          />
        </>
      )}
      {tab === 3 && (
        <>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            {stickers.map((glyph) => (
              <Press
                key={glyph}
                accessibilityRole="button"
                accessibilityLabel={"Стикер " + glyph}
                disabled={d.stickers.length >= 6}
                onPress={() => add(glyph)}
                style={{ padding: 5, minWidth: 46, minHeight: 46 }}
              >
                <Text style={{ fontSize: 26, textAlign: "center" }}>
                  {glyph}
                </Text>
              </Press>
            ))}
          </View>
          {active && (
            <>
              <Text style={common.hint}>
                Нажмите на стикер, затем на новое место. Можно добавить до
                шести.
              </Text>
              <View style={common.between}>
                <Btn
                  compact
                  soft
                  label="−"
                  disabled={active.size <= 22}
                  run={() => move({ size: active.size - 8 })}
                />
                <Text style={{ fontSize: 25 }}>{active.glyph}</Text>
                <Btn
                  compact
                  soft
                  label="+"
                  disabled={active.size >= 62}
                  run={() => move({ size: active.size + 8 })}
                />
                <Btn
                  compact
                  soft
                  label="Убрать"
                  run={() => {
                    change({
                      stickers: d.stickers.filter((_, i) => i !== selected),
                    });
                    activate(0);
                  }}
                />
              </View>
            </>
          )}
        </>
      )}
      {!!error && <Text style={common.error}>{error}</Text>}
      <Btn
        disabled={!ready}
        label="Вставить в запись"
        icon="add-circle-outline"
        run={async () => {
          if (view.current) attach(await snapshot(view.current), d);
        }}
      />
      <Btn
        disabled={!ready}
        soft
        label={Platform.OS === "web" ? "Скачать PNG" : "Поделиться"}
        icon="share-outline"
        run={() => view.current && share(view.current)}
      />
    </View>
  );
}

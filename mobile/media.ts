import * as Picker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

export async function pickPhoto() {
  const result = await Picker.launchImageLibraryAsync({
    mediaTypes: ["images"],
  });
  if (result.canceled) return;
  const image = result.assets[0];
  const size = image.width >= image.height ? { width: 1280 } : { height: 1280 };
  const data = await manipulateAsync(
    image.uri,
    Math.max(image.width, image.height) > 1280 ? [{ resize: size }] : [],
    { format: SaveFormat.JPEG, compress: 0.84, base64: true },
  );
  if (!data.base64) throw Error("Выберите другое фото");
  return data.base64;
}

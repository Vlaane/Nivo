import { captureRef } from "react-native-view-shot";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { View } from "react-native";
export async function share(view: View) {
  if (!(await isAvailableAsync())) throw Error("Обмен файлами недоступен");
  const uri = await captureRef(view, { format: "png", result: "tmpfile" });
  await shareAsync(uri, { mimeType: "image/png", UTI: "public.png" });
}

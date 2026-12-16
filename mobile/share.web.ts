import { toPng, toJpeg } from "html-to-image";
import type { View } from "react-native";
export async function share(view: View) {
  const a = document.createElement("a");
  a.download = "nivo.png";
  a.href = await toPng(view as unknown as HTMLElement, { pixelRatio: 3 });
  a.click();
}
export async function snapshot(view: View) {
  const uri = await toJpeg(view as unknown as HTMLElement, {
    pixelRatio: 2,
    quality: 0.93,
  });
  return uri.split(",")[1];
}

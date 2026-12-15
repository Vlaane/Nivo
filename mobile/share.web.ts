import { toPng } from "html-to-image";
import type { View } from "react-native";
export async function share(view: View) {
  const a = document.createElement("a");
  a.download = "socialapp.png";
  a.href = await toPng(view as unknown as HTMLElement, { pixelRatio: 3 });
  a.click();
}

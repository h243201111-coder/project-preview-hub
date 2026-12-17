import { Capacitor, registerPlugin } from "@capacitor/core";

const PrayerWidget = registerPlugin<{ update(options: { times: Record<string, string> }): Promise<void> }>("PrayerWidget");

/** Hands today's prayer times to the Android home-screen widget; does nothing on the web. */
export function updatePrayerWidget(times: Record<string, string>) {
  if (Capacitor.getPlatform() !== "android") return;
  void PrayerWidget.update({ times }).catch(() => {});
}

import { Capacitor, registerPlugin } from "@capacitor/core";
export type AssetState = {
  status: "ready" | "preparing" | "missing" | "error" | "wifi" | "confirmation";
  progress: number;
  assetsPath?: string;
};
export const RecitationAssets = registerPlugin<{
  getState(): Promise<AssetState>;
  start(): Promise<void>;
  confirm(): Promise<void>;
  /** Deletes the fast-follow recitations from the phone; Google Play can deliver them again with start(). */
  remove(): Promise<void>;
}>("RecitationAssets");
let audioRoot = "/audio/murattal";
let packReady = false;
export function setRecitationAssetsPath(path: string) {
  audioRoot = `${Capacitor.convertFileSrc(`file://${path}`)}/audio/murattal`;
  packReady = true;
  notifyRecitationPack();
}
/** The recitations delivered after installation are no longer on the phone. */
export function clearRecitationAssetsPath() {
  audioRoot = "/audio/murattal";
  packReady = false;
  notifyRecitationPack();
}
export const RECITATION_PACK_EVENT = "quran-recitation-pack-updated";
function notifyRecitationPack() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(RECITATION_PACK_EVENT));
  window.dispatchEvent(new Event("quran-offline-audio-updated"));
}
/** Remembers that the user freed the space on purpose, so the app does not download the recitations again by itself. */
const PACK_REMOVED_KEY = "quran-recitation-pack-removed";
export function isRecitationPackRemovedByUser() {
  try { return localStorage.getItem(PACK_REMOVED_KEY) === "1"; } catch { return false; }
}
export function setRecitationPackRemovedByUser(removed: boolean) {
  try { if (removed) localStorage.setItem(PACK_REMOVED_KEY, "1"); else localStorage.removeItem(PACK_REMOVED_KEY); } catch { /* storage may be restricted */ }
}
export const isRecitationPackReady = () => packReady;
/** Whether every file of a murattal surah can be played from the phone right now (Android app). */
export function isMurattalOnPhone(files: string[]) {
  return files.every(file => baseFiles.has(file) || packReady);
}
export const hasBaseRecitationFile = (filename: string) => baseFiles.has(filename);
const BASE_ROOT = "/audio/murattal";
/** Files shipped inside the Android base app; the rest come from the fast-follow pack. */
let baseFiles = new Set<string>();
export function setBaseRecitationFiles(files: string[]) { baseFiles = new Set(files); }
export async function loadBaseRecitationFiles() {
  try {
    const res = await fetch(`${BASE_ROOT}/base-files.json`);
    const files: unknown = res.ok ? await res.json() : [];
    if (Array.isArray(files)) setBaseRecitationFiles(files.filter((f): f is string => typeof f === "string"));
  } catch { /* no list: every file is read from the pack */ }
}
export function localRecitationFile(filename: string) { return `${baseFiles.has(filename) ? BASE_ROOT : audioRoot}/${filename}`; }
export function isNativeRecitationDelivery() { return Capacitor.getPlatform() === "android"; }

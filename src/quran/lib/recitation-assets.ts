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
}>("RecitationAssets");
let audioRoot = "/audio/murattal";
export function setRecitationAssetsPath(path: string) {
  audioRoot = `${Capacitor.convertFileSrc(`file://${path}`)}/audio/murattal`;
}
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

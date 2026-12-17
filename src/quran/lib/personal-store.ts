/** Everything here stays on the device (localStorage); nothing is sent anywhere. */
import { dayKey, type HifzPlan, type HifzSegment } from "./hifz";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full */ }
}

export interface ListeningPosition { surah: number; time: number; savedAt: number }
export const getListening = () => read<ListeningPosition | null>("personal:listening", null);
export const saveListening = (p: ListeningPosition) => write("personal:listening", p);

export interface ReadingPosition { surah: number; ayah: number; savedAt: number }
export const getReading = () => read<ReadingPosition | null>("personal:reading", null);
export const saveReading = (p: ReadingPosition) => write("personal:reading", p);

export interface PersonalStats { listenSeconds: number; readSessions: number; reviews: number; activeDays: string[] }
const emptyStats: PersonalStats = { listenSeconds: 0, readSessions: 0, reviews: 0, activeDays: [] };
export const getStats = () => ({ ...emptyStats, ...read<Partial<PersonalStats>>("personal:stats", {}) });
export function bumpStats(change: Partial<Pick<PersonalStats, "listenSeconds" | "readSessions" | "reviews">>) {
  const s = getStats();
  const today = dayKey(new Date());
  write("personal:stats", {
    listenSeconds: s.listenSeconds + (change.listenSeconds ?? 0),
    readSessions: s.readSessions + (change.readSessions ?? 0),
    reviews: s.reviews + (change.reviews ?? 0),
    activeDays: s.activeDays.includes(today) ? s.activeDays : [...s.activeDays, today].slice(-400),
  });
}

export const getNotes = () => read<Record<string, string>>("personal:notes", {});
export function setNote(key: string, text: string) {
  const notes = getNotes();
  if (text.trim()) notes[key] = text.trim(); else delete notes[key];
  write("personal:notes", notes);
}

export interface HifzState { plan: HifzPlan | null; segments: HifzSegment[]; committedDays: string[] }
export const getHifz = () => ({ plan: null, segments: [], committedDays: [], ...read<Partial<HifzState>>("personal:hifz", {}) }) as HifzState;
export const saveHifz = (s: HifzState) => write("personal:hifz", s);

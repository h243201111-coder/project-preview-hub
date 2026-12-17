import type { AppLanguage, ExtraLanguage } from "./language";
import { isExtraLanguage } from "./language";

type Dictionary = Record<string, string>;
const loaders = import.meta.glob<{ default: Dictionary }>("../data/i18n/*.json");
const loaded: Partial<Record<ExtraLanguage, Dictionary>> = {};

/** Wording of one added language, read from the app itself the first time that language is chosen. */
export async function loadDictionary(language: AppLanguage): Promise<void> {
  if (!isExtraLanguage(language) || loaded[language]) return;
  const load = loaders[`../data/i18n/${language}.json`];
  if (load) loaded[language] = (await load()).default;
}
export const dictionaryFor = (language: AppLanguage): Dictionary | undefined =>
  isExtraLanguage(language) ? loaded[language] : undefined;
/** For tests. */
export function setDictionary(language: ExtraLanguage, dictionary: Dictionary) { loaded[language] = dictionary; }

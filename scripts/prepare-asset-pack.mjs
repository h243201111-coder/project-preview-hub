import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const MB = 1024 * 1024;
/** Download size Google Play should show for the first install (base app). */
export const DEFAULT_BASE_TARGET_MB = 120;
/** Allowance for compiled code, native libraries and resources outside the web files. */
const NATIVE_OVERHEAD_BYTES = 8 * MB;
export const BASE_MANIFEST = 'base-files.json';

async function compressedSize(dir, skip) {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (path === skip) continue;
    if (entry.isDirectory()) total += await compressedSize(path, skip);
    else total += gzipSync(await readFile(path)).length;
  }
  return total;
}

const surahOf = name => Number(name.split('.')[0]);
/** Al-Fatiha first, then from the last surah backwards, so the most surahs play right after install. */
const baseOrder = (a, b) => (a === 1 ? -1 : b === 1 ? 1 : b - a);

export async function prepareAssetPack(root = process.cwd(), targetMb = Number(process.env.RECITATION_BASE_TARGET_MB ?? DEFAULT_BASE_TARGET_MB)) {
  const source = resolve(root, 'public/audio/murattal');
  const client = resolve(root, 'dist/client');
  const built = resolve(client, 'audio/murattal');
  const destination = resolve(root, 'android/recitations/src/main/assets/audio/murattal');
  await stat(source);
  await stat(resolve(client, 'index.html'));

  const sizes = new Map();
  for (const name of await readdir(source)) {
    if (!Number.isInteger(surahOf(name)) || name === BASE_MANIFEST) continue;
    const surah = surahOf(name);
    const group = sizes.get(surah) ?? { files: [], bytes: 0 };
    group.files.push(name);
    group.bytes += (await stat(join(source, name))).size;
    sizes.set(surah, group);
  }

  // Audio barely compresses, so it counts at full size; everything else counts compressed.
  let used = (await compressedSize(client, built)) + NATIVE_OVERHEAD_BYTES;
  const budget = targetMb * MB;
  const baseFiles = [];
  for (const surah of [...sizes.keys()].sort(baseOrder)) {
    const group = sizes.get(surah);
    if (used + group.bytes > budget) continue;
    used += group.bytes;
    baseFiles.push(...group.files);
  }
  const inBase = new Set(baseFiles);

  await rm(destination, { recursive: true, force: true });
  await rm(built, { recursive: true, force: true });
  await mkdir(destination, { recursive: true });
  await mkdir(built, { recursive: true });
  for (const group of sizes.values()) for (const name of group.files) {
    await cp(join(source, name), join(inBase.has(name) ? built : destination, name));
  }
  await writeFile(join(built, BASE_MANIFEST), JSON.stringify(baseFiles));
  return { baseFiles, estimatedBaseBytes: used };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { baseFiles, estimatedBaseBytes } = await prepareAssetPack();
  console.log(`Recitations prepared: ${baseFiles.length} files stay in the base app (estimated first download ${Math.round(estimatedBaseBytes / MB)} MB); the rest go to the Google Play fast-follow pack.`);
}

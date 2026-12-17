import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { localRecitationFile, setBaseRecitationFiles, setRecitationAssetsPath } from "@/quran/lib/recitation-assets";

const script = resolve("scripts/prepare-asset-pack.mjs");
describe("native recitation distribution", () => {
  it("moves all built audio to the pack without deleting web source files", () => {
    const root = mkdtempSync(join(tmpdir(), "recitation-pack-"));
    try {
      for (const dir of ["public/audio/murattal", "dist/client/audio/murattal", "dist/client/data/hadith"]) mkdirSync(join(root, dir), { recursive: true });
      for (const name of ["1.mp3", "2.part0", "2.part1", "2.part2"]) {
        writeFileSync(join(root, "public/audio/murattal", name), `original-${name}`);
        writeFileSync(join(root, "dist/client/audio/murattal", name), `original-${name}`);
      }
      writeFileSync(join(root, "dist/client/index.html"), "shell");
      writeFileSync(join(root, "dist/client/data/hadith/book.json"), "{}");
      execFileSync("bun", [script], { cwd: root, env: { ...process.env, RECITATION_BASE_TARGET_MB: "0" } });
      for (const name of ["1.mp3", "2.part0", "2.part1", "2.part2"]) {
        expect(readFileSync(join(root, "android/recitations/src/main/assets/audio/murattal", name), "utf8")).toBe(`original-${name}`);
        expect(existsSync(join(root, "public/audio/murattal", name))).toBe(true);
      }
      expect(existsSync(join(root, "dist/client/audio/murattal/1.mp3"))).toBe(false);
      expect(readFileSync(join(root, "dist/client/audio/murattal/base-files.json"), "utf8")).toBe("[]");
      expect(existsSync(join(root, "dist/client/data/hadith/book.json"))).toBe(true);
      execFileSync("bun", [script], { cwd: root, env: { ...process.env, RECITATION_BASE_TARGET_MB: "0" } });
      expect(readFileSync(join(root, "android/recitations/src/main/assets/audio/murattal/1.mp3"), "utf8")).toBe("original-1.mp3");
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it("keeps normal web recitation URLs unchanged", () => {
    expect(localRecitationFile("1.mp3")).toBe("/audio/murattal/1.mp3");
    expect(localRecitationFile("2.part0")).toBe("/audio/murattal/2.part0");
  });
  it("keeps recitations in the base app up to the target size and sends the rest to the pack", () => {
    const root = mkdtempSync(join(tmpdir(), "recitation-pack-"));
    try {
      for (const dir of ["public/audio/murattal", "dist/client/audio/murattal"]) mkdirSync(join(root, dir), { recursive: true });
      const mb = Buffer.alloc(1024 * 1024, 1);
      for (const name of ["1.mp3", "114.mp3", "113.mp3", "2.part0", "2.part1"]) {
        writeFileSync(join(root, "public/audio/murattal", name), mb);
        writeFileSync(join(root, "dist/client/audio/murattal", name), mb);
      }
      writeFileSync(join(root, "dist/client/index.html"), "shell");
      // 8 MB fixed allowance + 3 MB of audio fit in 11.5 MB; the two-part surah does not.
      execFileSync("bun", [script], { cwd: root, env: { ...process.env, RECITATION_BASE_TARGET_MB: "11.5" } });
      const base = join(root, "dist/client/audio/murattal");
      const pack = join(root, "android/recitations/src/main/assets/audio/murattal");
      expect(JSON.parse(readFileSync(join(base, "base-files.json"), "utf8"))).toEqual(["1.mp3", "114.mp3", "113.mp3"]);
      for (const name of ["1.mp3", "114.mp3", "113.mp3"]) { expect(existsSync(join(base, name))).toBe(true); expect(existsSync(join(pack, name))).toBe(false); }
      for (const name of ["2.part0", "2.part1"]) { expect(existsSync(join(base, name))).toBe(false); expect(existsSync(join(pack, name))).toBe(true); }
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it("reads base files from the app and the rest from the pack", () => {
    setRecitationAssetsPath("/pack");
    setBaseRecitationFiles(["114.mp3"]);
    expect(localRecitationFile("114.mp3")).toBe("/audio/murattal/114.mp3");
    expect(localRecitationFile("2.part0")).toContain("/pack/audio/murattal/2.part0");
    setBaseRecitationFiles([]);
  });
});

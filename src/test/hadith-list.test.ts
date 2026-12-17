import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { HADITH_OFFLINE_LIMIT, readHadithList } from "@/quran/lib/hadith-list";

describe("offline hadith list", () => {
  it("drops the rows that carry no hadith text", () => {
    const book = {
      hadiths: [
        { hadithnumber: 1, text: "" },
        { hadithnumber: 2, text: "   " },
        { hadithnumber: 3, text: "  only this one  " },
      ],
    };
    expect(readHadithList(book)).toEqual([{ hadithnumber: 3, text: "only this one" }]);
  });

  it("reads the arab field the bundled arabic books use", () => {
    expect(readHadithList({ hadith: [{ hadithnumber: 7, arab: "حديث", text: "" }] })).toEqual([
      { hadithnumber: 7, text: "حديث" },
    ]);
  });

  it("shows exactly three hundred hadiths from the bundled muslim book, none of them blank", () => {
    const raw = readFileSync(path.resolve(process.cwd(), "public/data/hadith/ara-muslim.json"), "utf8");
    const list = readHadithList(JSON.parse(raw)).slice(0, HADITH_OFFLINE_LIMIT);
    expect(list).toHaveLength(300);
    expect(list.every((hadith) => hadith.text.length > 0)).toBe(true);
    // rows 1 and 2 are blank in the file, so the first hadith on screen is number 3
    expect(list[0]?.hadithnumber).toBe(3);
  });
});

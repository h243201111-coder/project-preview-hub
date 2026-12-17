import { describe, expect, it } from 'vitest';
import { locateMp3Time, parseMp3Timeline } from '@/quran/lib/mp3-timeline';

// MPEG 2.5 layer III, 16 kbps, 12 kHz mono: 96-byte frames of 576 samples (0.048 s), like the bundled recitations.
function frame(tag?: string) {
  const bytes = new Uint8Array(96);
  bytes.set([0xff, 0xe3, 0x24, 0xc4]);
  if (tag) bytes.set([...tag].map(c => c.charCodeAt(0)), 21);
  return bytes;
}
function file(frames: number, id3 = false) {
  const parts = [frame('Xing'), ...Array.from({ length: frames }, () => frame())];
  if (id3) parts.unshift(new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 20, ...new Array(20).fill(0)]));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

describe('exact recitation timeline', () => {
  it('measures the full length from the frames themselves, not an estimate', () => {
    const timeline = parseMp3Timeline(file(2500))!;
    expect(timeline.offsets.length).toBe(2500);
    expect(timeline.total).toBeCloseTo(120, 6);
  });
  it('jumps to the exact frame of the requested moment', () => {
    const timeline = parseMp3Timeline(file(2500, true))!;
    const spot = locateMp3Time(timeline, 10);
    expect(spot.time).toBeCloseTo(9.984, 6);
    expect(spot.offset).toBe(30 + 96 + 208 * 96);
    expect(locateMp3Time(timeline, 999).time).toBeCloseTo(119.952, 6);
    expect(locateMp3Time(timeline, -5)).toEqual({ offset: 30 + 96, time: 0 });
  });
});

/**
 * Exact timeline of an MP3 file, built by walking its frame headers.
 * Every MP3 frame holds a fixed number of samples, so frame i starts exactly at
 * i × (samples per frame ÷ sample rate). This gives the precise total length and
 * the byte where any moment begins, independent of the browser's rough VBR seek table.
 */
export interface Mp3Timeline {
  /** Byte offset of each audio frame (the Xing/Info header frame is excluded). */
  offsets: Uint32Array;
  frameSeconds: number;
  total: number;
}

const BITRATES: Record<string, number[]> = {
  "1-1": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  "1-2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  "1-3": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "2-1": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  "2-2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  "2-3": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const SAMPLE_RATES = [44100, 48000, 32000];

interface FrameHeader { length: number; samples: number; sampleRate: number }

function readHeader(bytes: Uint8Array, p: number): FrameHeader | null {
  const b0 = bytes[p] ?? 0, b1 = bytes[p + 1] ?? 0, b2 = bytes[p + 2] ?? 0;
  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return null;
  const versionBits = (b1 >> 3) & 3; // 0 = MPEG 2.5, 2 = MPEG 2, 3 = MPEG 1
  const layerBits = (b1 >> 1) & 3; // 1 = III, 2 = II, 3 = I
  if (versionBits === 1 || layerBits === 0) return null;
  const layer = 4 - layerBits;
  const mpeg1 = versionBits === 3;
  const bitrate = BITRATES[`${mpeg1 ? 1 : 2}-${layer}`]?.[b2 >> 4] ?? 0;
  const rateIndex = (b2 >> 2) & 3;
  if (!bitrate || rateIndex === 3) return null;
  const sampleRate = (SAMPLE_RATES[rateIndex] ?? 0) / (mpeg1 ? 1 : versionBits === 2 ? 2 : 4);
  const padding = (b2 >> 1) & 1;
  const bps = bitrate * 1000;
  if (layer === 1) return { length: (Math.floor((12 * bps) / sampleRate) + padding) * 4, samples: 384, sampleRate };
  const samples = layer === 3 && !mpeg1 ? 576 : 1152;
  return { length: Math.floor(((samples / 8) * bps) / sampleRate) + padding, samples, sampleRate };
}

function isInfoFrame(bytes: Uint8Array, p: number, length: number) {
  const end = Math.min(p + length, bytes.length) - 4;
  for (let i = p + 4; i <= end; i += 1) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2], d = bytes[i + 3];
    if ((a === 0x58 && b === 0x69 && c === 0x6e && d === 0x67) // Xing
      || (a === 0x49 && b === 0x6e && c === 0x66 && d === 0x6f) // Info
      || (a === 0x56 && b === 0x42 && c === 0x52 && d === 0x49)) return true; // VBRI
  }
  return false;
}

export function parseMp3Timeline(bytes: Uint8Array): Mp3Timeline | null {
  let p = 0;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const size = (((bytes[6] ?? 0) & 0x7f) << 21) | (((bytes[7] ?? 0) & 0x7f) << 14) | (((bytes[8] ?? 0) & 0x7f) << 7) | ((bytes[9] ?? 0) & 0x7f);
    p = 10 + size + (((bytes[5] ?? 0) & 0x10) ? 10 : 0);
  }
  const offsets: number[] = [];
  let samples = 0, sampleRate = 0, first = true;
  while (p + 4 <= bytes.length) {
    const header = readHeader(bytes, p);
    if (!header || header.length < 4 || (sampleRate && header.sampleRate !== sampleRate) || p + header.length > bytes.length) {
      p += 1;
      continue;
    }
    if (first) {
      first = false;
      samples = header.samples;
      sampleRate = header.sampleRate;
      if (isInfoFrame(bytes, p, header.length)) { p += header.length; continue; }
    }
    offsets.push(p);
    p += header.length;
  }
  if (!offsets.length || !sampleRate) return null;
  const frameSeconds = samples / sampleRate;
  return { offsets: Uint32Array.from(offsets), frameSeconds, total: offsets.length * frameSeconds };
}

/** The frame that holds `seconds`: its byte offset and its exact start time. */
export function locateMp3Time(timeline: Mp3Timeline, seconds: number) {
  const last = timeline.offsets.length - 1;
  const target = Number.isFinite(seconds) ? seconds : 0;
  const index = Math.min(last, Math.max(0, Math.floor(target / timeline.frameSeconds)));
  return { offset: timeline.offsets[index] ?? 0, time: index * timeline.frameSeconds };
}

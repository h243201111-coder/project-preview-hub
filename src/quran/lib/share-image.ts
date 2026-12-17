import { Capacitor } from "@capacitor/core";

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export const SHARE_BRAND_NAME = "تقوى القلوب";
export const SHARE_BRAND_FEATURES = "قرآن مرتل ومكتوب · تفسير · أحاديث · أذكار · مواقيت الصلاة";

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${import.meta.env.BASE_URL}favicon.png`;
  });
}

/** Small app signature in the bottom corner: logo, name and main features, kept out of the text's way. */
async function drawBrand(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const size = 64, right = W - 96, top = H - 96 - size;
  const logo = await loadLogo();
  let textRight = right;
  if (logo) {
    ctx.save();
    ctx.beginPath(); ctx.arc(right - size / 2, top + size / 2, size / 2, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(logo, right - size, top, size, size);
    ctx.restore();
    textRight = right - size - 14;
  }
  ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.direction = "rtl";
  ctx.fillStyle = "#1c4b31"; ctx.font = "bold 28px Amiri, serif"; ctx.fillText(SHARE_BRAND_NAME, textRight, top + 18);
  ctx.fillStyle = "#8a7a5c"; ctx.font = "20px Amiri, serif"; ctx.fillText(SHARE_BRAND_FEATURES, textRight, top + 50);
}

/** Draws the text on a decorated card with its source and returns a PNG. */
export async function renderShareCard(text: string, source: string): Promise<Blob> {
  const W = 1080, pad = 110;
  try { await document.fonts.load("56px Amiri"); await document.fonts.load("bold 40px Amiri"); } catch { /* system font */ }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  let size = 60;
  ctx.font = `${size}px Amiri, serif`;
  let lines = wrap(ctx, text, W - pad * 2);
  while (lines.length > 16 && size > 30) { size -= 4; ctx.font = `${size}px Amiri, serif`; lines = wrap(ctx, text, W - pad * 2); }
  const lineH = size * 1.9;
  const H = Math.max(1080, Math.round(lines.length * lineH + 520));
  canvas.width = W; canvas.height = H;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#fbf8f0"); bg.addColorStop(1, "#f1eadb");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#1c4b31"; ctx.lineWidth = 10; ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.strokeStyle = "#b8934a"; ctx.lineWidth = 3; ctx.strokeRect(62, 62, W - 124, H - 124);
  ctx.direction = "rtl"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#b8934a"; ctx.font = "bold 46px Amiri, serif"; ctx.fillText("۞", W / 2, 150);
  ctx.fillStyle = "#1f2a22"; ctx.font = `${size}px Amiri, serif`;
  const top = (H - lines.length * lineH) / 2 + lineH / 2 - 20;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + i * lineH));
  ctx.fillStyle = "#1c4b31"; ctx.font = "bold 40px Amiri, serif"; ctx.fillText(source, W / 2, H - 235);
  await drawBrand(ctx, W, H);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png"));
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Opens the phone's share sheet with the picture; on the web falls back to downloading it. */
export async function shareAsImage(text: string, source: string) {
  const blob = await renderShareCard(text, source);
  const name = `taqwa-${Date.now()}.png`;
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
    const file = await Filesystem.writeFile({ path: name, data: await blobToBase64(blob), directory: Directory.Cache });
    await Share.share({ files: [file.uri], title: source });
    return;
  }
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: source }); return; } catch { /* cancelled */ return; } }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

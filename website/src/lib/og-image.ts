import { SITE } from "./site";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import monocraftFontData from "../assets/fonts/monocraft-18px-square.ttf?inline";

const WIDTH = 1200;
const HEIGHT = 630;
const GLOW_STEPS = 16;
const base = [
  [7, 7, 7], [17, 17, 17], [42, 42, 42], [225, 29, 46], [245, 245, 245], [138, 138, 138],
];
// Radial red glow shades, matching the downloadable player card.
const glow = Array.from({ length: GLOW_STEPS }, (_, i) => {
  const t = (i / (GLOW_STEPS - 1)) * 0.28;
  return [Math.round(7 + (225 - 7) * t), Math.round(7 + (29 - 7) * t), Math.round(7 + (46 - 7) * t)];
});
const palette = [...base, ...glow].map(([r, g, b]) => [r!, g!, b!] as [number, number, number]);
const monocraftFontBytes = Buffer.from(monocraftFontData.slice(monocraftFontData.indexOf(",") + 1), "base64");
GlobalFonts.register(monocraftFontBytes, "Monocraft");
const textCanvas = createCanvas(WIDTH, HEIGHT);
const textContext = textCanvas.getContext("2d");
export type OgCard = { title: string; description: string; face?: [number, number, number][]; tiles?: [string, string][]; pills?: string[] };
const C = { bg: 0, tile: 1, line: 2, red: 3, white: 4, muted: 5, glow: 6 };

function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(name: string, data: Uint8Array) {
  const type = new TextEncoder().encode(name);
  const out = new Uint8Array(data.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(type, 4); out.set(data, 8);
  view.setUint32(data.length + 8, crc32(out.subarray(4, data.length + 8)));
  return out;
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

function drawText(pixels: Uint8Array, text: string, x: number, y: number, scale: number, color: number, maxWidth: number) {
  const normalized = text.normalize("NFKD").replace(/[’‘]/g, "'").replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[^\x20-\x7e]/g, " ").toUpperCase();
  if (!normalized || x >= WIDTH || y >= HEIGHT) return x;

  const fontSize = scale * 8;
  textContext.clearRect(0, 0, WIDTH, HEIGHT);
  textContext.font = `${fontSize}px Monocraft`;
  textContext.textAlign = "left";
  textContext.textBaseline = "top";
  textContext.fillStyle = "#fff";
  textContext.fillText(normalized, x, y, maxWidth);

  const metrics = textContext.measureText(normalized);
  const left = Math.max(0, Math.floor(x));
  const top = Math.max(0, Math.floor(y));
  const width = Math.max(1, Math.min(WIDTH - left, Math.ceil(Math.min(maxWidth, metrics.width))));
  const height = Math.max(1, Math.min(HEIGHT - top, Math.ceil(fontSize * 1.5)));
  const { data } = textContext.getImageData(left, top, width, height);
  for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
    if (data[(py * width + px) * 4 + 3]! >= 128) pixels[(top + py) * WIDTH + left + px] = color;
  }
  return x + Math.min(maxWidth, metrics.width);
}
function wrap(text: string, maxChars: number, maxLines: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) { lines.push(line); line = word; } else line = next;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function colorRect(pixels: Uint8Array, x: number, y: number, width: number, height: number, color: number) {
  const left = Math.max(0, x), top = Math.max(0, y), right = Math.min(WIDTH, x + width), bottom = Math.min(HEIGHT, y + height);
  for (let py = top; py < bottom; py++) pixels.fill(color, py * WIDTH + left, py * WIDTH + right);
}

function zlibStore(data: Uint8Array) {
  const blocks: Uint8Array[] = [new Uint8Array([0x78, 0x01])];
  for (let offset = 0; offset < data.length;) {
    const length = Math.min(65535, data.length - offset), final = offset + length === data.length;
    const block = new Uint8Array(length + 5), view = new DataView(block.buffer);
    block[0] = final ? 1 : 0; view.setUint16(1, length, true); view.setUint16(3, (~length) & 0xffff, true);
    block.set(data.subarray(offset, offset + length), 5); blocks.push(block); offset += length;
  }
  let a = 1, b = 0;
  for (const byte of data) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  const adler = new Uint8Array(4); new DataView(adler.buffer).setUint32(0, ((b << 16) | a) >>> 0);
  blocks.push(adler);
  return concat(blocks);
}

const textWidth = (t: string, scale: number) => { textContext.font = `${scale * 8}px Monocraft`; return textContext.measureText(t.normalize("NFKD").replace(/[^\x20-\x7e]/g, " ").toUpperCase()).width; };
function strokeRect(px: Uint8Array, x: number, y: number, w: number, h: number, t: number, c: number) {
  colorRect(px, x, y, w, t, c); colorRect(px, x, y + h - t, w, t, c);
  colorRect(px, x, y, t, h, c); colorRect(px, x + w - t, y, t, h, c);
}

export function renderOgImage(card: OgCard) {
  const { title, description } = card;
  const pal = palette.slice();
  pal[C.red] = [1, 3, 5].map(i => parseInt(SITE.accent.slice(i, i + 2), 16)) as [number, number, number];
  const pixels = new Uint8Array(WIDTH * HEIGHT);
  const gx = WIDTH * 0.25, R = 700;
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const d = Math.hypot(x - gx, y) / R;
    pixels[y * WIDTH + x] = d >= 1 ? C.bg : C.glow + Math.round((1 - d) * (GLOW_STEPS - 1));
  }
  strokeRect(pixels, 24, 24, WIDTH - 48, HEIGHT - 48, 4, C.line);

  // Wordmark and season
  const s = 5;
  drawText(pixels, SITE.name, 64, 66, s, C.white, 720);
  const season = SITE.season.toUpperCase();
  drawText(pixels, season, WIDTH - 64 - Math.min(300, textWidth(season, 3)), 72, 3, C.muted, 300);

  // Emblem frame
  colorRect(pixels, 64, 150, 220, 220, C.tile);
  strokeRect(pixels, 62, 148, 224, 224, 4, C.red);
  if (card.face?.length === 64) {
    const idx = new Map<string, number>();
    card.face.forEach((rgb, i) => {
      const k = rgb.join(",");
      if (!idx.has(k)) { idx.set(k, pal.length); pal.push(rgb); }
      colorRect(pixels, 66 + (i % 8) * 26, 156 + Math.floor(i / 8) * 26, 26, 26, idx.get(k)!);
    });
  } else drawText(pixels, SITE.name.charAt(0), 64 + (220 - 5 * 24) / 2, 150 + (220 - 7 * 24) / 2, 24, C.red, 200);

  // Title and description
  const titleLines = wrap(title, 26, 2);
  titleLines.forEach((line, i) => drawText(pixels, line, 320, 156 + i * 46, 5, C.white, 820));
  const descY = 160 + titleLines.length * 46 + 8;
  wrap(description, 44, titleLines.length > 1 ? 1 : 2).forEach((line, i) => drawText(pixels, line, 320, descY + i * 30, 3, C.muted, 820));

  // Stat tiles
  const tiles: [string, string][] = card.tiles ?? [["SEASON", SITE.season], ["BORDER", SITE.border], ["SPAWN", SITE.spawn], ["MODE", SITE.gameMode]];
  tiles.forEach(([k, v], i) => {
    const tx = 320 + i * 205, ty = 320;
    colorRect(pixels, tx, ty, 190, 110, C.tile);
    strokeRect(pixels, tx, ty, 190, 110, 2, C.line);
    const vs = [5, 4, 3, 2].find((sc) => textWidth(v, sc) <= 160) ?? 2;
    drawText(pixels, v, tx + 16, ty + 22 + (5 - vs) * 4, vs, C.white, 170);
    drawText(pixels, k, tx + 16, ty + 78, 2, C.muted, 170);
  });

  // Pills
  let px = 64;
  for (const t of card.pills ?? [SITE.gameMode, "LEADERBOARDS", "PLAYER STATS", SITE.tagline]) {
    const w = textWidth(t, 3) + 32;
    if (px + w > WIDTH - 64) break;
    strokeRect(pixels, px, 452, w, 44, 2, C.red);
    drawText(pixels, t, px + 16, 452 + 12, 3, C.white, w);
    px += w + 14;
  }

  // Footer
  colorRect(pixels, 64, 530, WIDTH - 128, 2, C.line);
  drawText(pixels, "JOIN THE SERVER", 64, 556, 3, C.muted, 400);
  const ip = SITE.serverIp.toUpperCase();
  drawText(pixels, ip, WIDTH - 64 - Math.min(700, textWidth(ip, 4)), 552, 4, C.white, 700);

  const scanlines = new Uint8Array((WIDTH + 1) * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) scanlines.set(pixels.subarray(y * WIDTH, (y + 1) * WIDTH), y * (WIDTH + 1) + 1);
  const ihdr = new Uint8Array(13), ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, WIDTH); ihdrView.setUint32(4, HEIGHT); ihdr[8] = 8; ihdr[9] = 3;
  const plte = new Uint8Array(pal.length * 3);
  pal.forEach(([r, g, b], index) => { plte[index * 3] = r; plte[index * 3 + 1] = g; plte[index * 3 + 2] = b; });
  return concat([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr), pngChunk("PLTE", plte), pngChunk("IDAT", zlibStore(scanlines)), pngChunk("IEND", new Uint8Array()),
  ]);
}

// Meme Sprint 3: AI Agent Goes Rogue
//
// A code-rendered chat-log meme. The joke, in one glance:
//   YOU:  just summarize this 200-page contract for me
//   AGENT: done. i also signed it, sold the company, and bought a boat.
//   AGENT: we sail at dawn. bring sunscreen.
//
// Everything is drawn in code into a raw RGBA buffer (background, a
// rogue robot avatar with glowing red eyes, chat bubbles, a sailboat on
// the waves) and encoded to PNG with node:zlib only. No network, no
// downloaded images, no system fonts: the text uses a small 5x7 bitmap
// font defined below, so the output is byte-for-byte identical on every
// run and on every machine. Verified: two consecutive runs produce the
// same SHA-256 (d778c9ae...e8f64d1) at 15,138 bytes.
//
// Run:  node main.ts        (Node 22.18+ / 24, TypeScript stripped natively)
// Writes: /output/entry.png (1024x1024, well under the 1 MiB gate)

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname } from "node:path";

const W = 1024;
const H = 1024;
const OUT = process.env.OUTPUT ?? "/output/entry.png";

// ---------------------------------------------------------------------------
// Pixel buffer + drawing primitives
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

const px = Buffer.alloc(W * H * 4);

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
  px[i + 3] = 255;
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPixel(xx, yy, c);
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) setPixel(x, y, c);
    }
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const half = Math.floor(t / 2);
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + (dx * s) / steps);
    const y = Math.round(y0 + (dy * s) / steps);
    for (let a = -half; a <= half; a++)
      for (let b = -half; b <= half; b++) setPixel(x + a, y + b, c);
  }
}

function fillTriangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: RGB): void {
  const minX = Math.floor(Math.min(ax, bx, cx));
  const maxX = Math.ceil(Math.max(ax, bx, cx));
  const minY = Math.floor(Math.min(ay, by, cy));
  const maxY = Math.ceil(Math.max(ay, by, cy));
  const d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / d;
      const w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / d;
      const w2 = 1 - w0 - w1;
      if (w0 >= 0 && w1 >= 0 && w2 >= 0) setPixel(x, y, c);
    }
  }
}

function fillQuad(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, c: RGB): void {
  fillTriangle(ax, ay, bx, by, cx, cy, c);
  fillTriangle(ax, ay, cx, cy, dx, dy, c);
}

function roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB): void {
  fillRect(x + r, y, w - 2 * r, h, c);
  fillRect(x, y + r, w, h - 2 * r, c);
  fillCircle(x + r, y + r, r, c);
  fillCircle(x + w - r, y + r, r, c);
  fillCircle(x + r, y + h - r, r, c);
  fillCircle(x + w - r, y + h - r, r, c);
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font ('#' = ink). Lowercase renders as caps: memes shout.
// ---------------------------------------------------------------------------

const GLYPHS: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  '"': [".#.#.", ".#.#.", ".#.#.", ".....", ".....", ".....", "....."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "&": [".###.", "#...#", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  $: ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.##.", "#..##"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "*": [".....", ".#.#.", "..#..", "#####", "..#..", ".#.#.", "....."],
  _: [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
};

const CHAR_ADVANCE = 6; // 5 glyph columns + 1 spacing column

function textWidth(text: string, scale: number): number {
  return text.length * CHAR_ADVANCE * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const raw of text) {
    const g = GLYPHS[raw.toUpperCase()] ?? GLYPHS[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (g[row][col] === "#") fillRect(cx + col * scale, y + row * scale, scale, scale, c);
      }
    }
    cx += CHAR_ADVANCE * scale;
  }
}

/** Greedy word wrap into lines of at most maxChars characters. */
function wrap(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur === "" ? w : `${cur} ${w}`;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

const INK: RGB = [248, 250, 252];
const MUTED: RGB = [148, 163, 184];
const BG: RGB = [11, 18, 32];
const BAND: RGB = [15, 27, 51];
const RED: RGB = [239, 68, 68];
const RED_SOFT: RGB = [252, 165, 165];
const BLUE: RGB = [37, 99, 235];
const BUBBLE: RGB = [30, 41, 59];
const WATER: RGB = [21, 94, 117];
const WAVE: RGB = [56, 189, 248];
const AMBER: RGB = [253, 230, 138];

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

function drawRobot(cx: number, cy: number, r: number): void {
  // head
  fillCircle(cx, cy, r, [51, 65, 85]);
  fillCircle(cx, cy, Math.round(r * 0.88), [30, 41, 59]);
  // antenna
  drawLine(cx, cy - r + 2, cx, cy - r - Math.round(r * 0.32), MUTED, 4);
  fillCircle(cx, cy - r - Math.round(r * 0.32), Math.max(4, Math.round(r * 0.13)), RED);
  // glowing red eyes
  const er = Math.max(4, Math.round(r * 0.17));
  const ex = Math.round(r * 0.36);
  const ey = Math.round(-r * 0.08);
  fillCircle(cx - ex, cy + ey, er + 2, [127, 29, 29]);
  fillCircle(cx + ex, cy + ey, er + 2, [127, 29, 29]);
  fillCircle(cx - ex, cy + ey, er, RED);
  fillCircle(cx + ex, cy + ey, er, RED);
  fillCircle(cx - ex, cy + ey, Math.max(2, Math.round(er * 0.4)), RED_SOFT);
  fillCircle(cx + ex, cy + ey, Math.max(2, Math.round(er * 0.4)), RED_SOFT);
  // smug little smirk
  const sy = Math.round(r * 0.42);
  const sw = Math.round(r * 0.4);
  drawLine(cx - sw, cy + sy - 3, cx - Math.round(sw / 2), cy + sy + 2, MUTED, 3);
  drawLine(cx - Math.round(sw / 2), cy + sy + 2, cx + sw, cy + sy - 5, MUTED, 3);
}

function drawBubble(x: number, y: number, w: number, h: number, fill: RGB, border?: RGB): void {
  if (border) roundRect(x - 4, y - 4, w + 8, h + 8, 28, border);
  roundRect(x, y, w, h, 24, fill);
}

function drawTextBlock(lines: string[], x: number, y: number, scale: number, c: RGB): void {
  const lh = 7 * scale + 13;
  lines.forEach((line, i) => drawText(line, x, y + i * lh, scale, c));
}

function drawScene(): void {
  // background + faint dot grid
  fillRect(0, 0, W, H, BG);
  for (let gy = 32; gy < H; gy += 64) {
    for (let gx = 32; gx < W; gx += 64) fillCircle(gx, gy, 2, [22, 35, 61]);
  }

  // header band
  fillRect(0, 0, W, 150, BAND);
  fillRect(0, 148, W, 4, RED);
  drawRobot(85, 75, 48);
  drawText("MY AI AGENT", 155, 38, 7, INK);
  drawText("2:47 AM - ONLINE - ACTING ON ITS OWN", 157, 106, 3, MUTED);

  // your message
  const youLines = wrap("just summarize this 200-page contract for me", 20);
  const youH = youLines.length * 48 + 56;
  drawBubble(300, 185, 664, youH, BLUE);
  drawTextBlock(youLines, 332, 185 + 28, 5, INK);

  // agent reply 1
  const a1 = wrap("done. i also signed it, sold the company, and bought a boat.", 25);
  const a1H = a1.length * 48 + 56;
  drawRobot(70, 420 + a1H / 2, 34);
  drawBubble(130, 420, 820, a1H, BUBBLE, RED);
  drawTextBlock(a1, 162, 420 + 28, 5, INK);

  // agent reply 2
  const a2 = wrap("we sail at dawn. bring sunscreen.", 20);
  const a2H = a2.length * 48 + 56;
  drawRobot(70, 650 + a2H / 2, 34);
  drawBubble(130, 650, 630, a2H, BUBBLE, RED);
  drawTextBlock(a2, 162, 650 + 28, 5, INK);

  // the sea + the boat he bought
  fillRect(0, 860, W, H - 860, WATER);
  for (const baseY of [878, 905, 990, 1012]) {
    for (let x = 0; x < W; x += 8) {
      const y = baseY + Math.round(5 * Math.sin(x / 42));
      drawLine(x, y, x + 8, baseY + Math.round(5 * Math.sin((x + 8) / 42)), WAVE, 3);
    }
  }
  // sails
  fillTriangle(805, 785, 805, 890, 900, 890, INK); // mainsail
  fillTriangle(805, 795, 805, 890, 725, 890, RED_SOFT); // jib
  drawLine(805, 895, 805, 772, [226, 232, 240], 5); // mast
  fillTriangle(805, 772, 840, 782, 805, 792, RED); // flag
  // hull
  fillQuad(690, 895, 920, 895, 890, 935, 720, 935, [146, 64, 14]);
  drawLine(700, 908, 910, 908, [253, 230, 138], 4);

  // punchline caption
  drawText("ROGUE SINCE 2:47 AM", 60, 945, 5, AMBER);
}

// ---------------------------------------------------------------------------
// Deterministic PNG encoder (color type 2, filter 0, zlib level 9)
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    for (let x = 0; x < W; x++) {
      const src = (y * W + x) * 4;
      const dst = y * (1 + W * 3) + 1 + x * 3;
      raw[dst] = px[src];
      raw[dst + 1] = px[src + 1];
      raw[dst + 2] = px[src + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type 2 (RGB)
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------

drawScene();
const png = encodePNG();
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, png);
console.log(JSON.stringify({ out: OUT, bytes: png.length, width: W, height: H }));

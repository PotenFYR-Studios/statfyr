// Minimal PNG decoder (8-bit RGB/RGBA/indexed, non-interlaced) for skin textures.
// Uses the web-standard DecompressionStream so it runs on Node, Vercel and workers.

export type RgbaImage = { width: number; height: number; data: Uint8Array };

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function decodePng(bytes: Uint8Array): Promise<RgbaImage | null> {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 33 || sig.some((b, i) => bytes[i] !== b)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let off = 8, width = 0, height = 0, depth = 0, type = 0, interlace = 0;
  let plte: Uint8Array | null = null, trns: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  while (off + 8 <= bytes.length) {
    const len = view.getUint32(off), name = String.fromCharCode(...bytes.subarray(off + 4, off + 8));
    const body = bytes.subarray(off + 8, off + 8 + len);
    if (name === "IHDR") { width = view.getUint32(off + 8); height = view.getUint32(off + 12); depth = body[8]!; type = body[9]!; interlace = body[12]!; }
    else if (name === "PLTE") plte = body;
    else if (name === "tRNS") trns = body;
    else if (name === "IDAT") idat.push(body);
    else if (name === "IEND") break;
    off += len + 12;
  }
  const channels = type === 6 ? 4 : type === 2 ? 3 : type === 3 ? 1 : 0;
  if (!channels || depth !== 8 || interlace || width > 512 || height > 512) return null;
  const total = idat.reduce((n, c) => n + c.length, 0), joined = new Uint8Array(total);
  let p = 0; for (const c of idat) { joined.set(c, p); p += c.length; }
  const raw = await inflate(joined);
  const stride = width * channels, px = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]!, src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? px[dst + x - channels]! : 0, b = y ? px[dst - stride + x]! : 0;
      const c = x >= channels && y ? px[dst - stride + x - channels]! : 0, v = raw[src + x]!;
      let r = v;
      if (f === 1) r = v + a; else if (f === 2) r = v + b; else if (f === 3) r = v + ((a + b) >> 1);
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      px[dst + x] = r & 255;
    }
  }
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    if (type === 6) out.set(px.subarray(i * 4, i * 4 + 4), i * 4);
    else if (type === 2) { out.set(px.subarray(i * 3, i * 3 + 3), i * 4); out[i * 4 + 3] = 255; }
    else { const k = px[i]!; out[i * 4] = plte?.[k * 3] ?? 0; out[i * 4 + 1] = plte?.[k * 3 + 1] ?? 0; out[i * 4 + 2] = plte?.[k * 3 + 2] ?? 0; out[i * 4 + 3] = trns?.[k] ?? 255; }
  }
  return { width, height, data: out };
}

/** 8×8 front face with hat overlay composited, as [r,g,b] per pixel. */
export function skinFace(img: RgbaImage): [number, number, number][] {
  const s = img.width / 64, at = (x: number, y: number) => {
    const i = (Math.floor(y * s) * img.width + Math.floor(x * s)) * 4;
    return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!, img.data[i + 3]!];
  };
  const face: [number, number, number][] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const base = at(8 + x, 8 + y), hat = img.height >= 32 * s ? at(40 + x, 8 + y) : [0, 0, 0, 0];
    face.push(hat[3]! > 128 ? [hat[0]!, hat[1]!, hat[2]!] : [base[0]!, base[1]!, base[2]!]);
  }
  return face;
}

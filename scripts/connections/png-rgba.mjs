import { inflateSync } from "node:zlib";

const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readUint32BE(buf, offset) {
  return (
    ((buf[offset] << 24) >>> 0) +
    ((buf[offset + 1] << 16) >>> 0) +
    ((buf[offset + 2] << 8) >>> 0) +
    (buf[offset + 3] >>> 0)
  );
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterScanline(filterType, raw, rawOff, out, outOff, prevRow, stride, bpp) {
  switch (filterType) {
    case 0: // None
      for (let i = 0; i < stride; i += 1) {
        out[outOff + i] = raw[rawOff + i];
      }
      return;
    case 1: // Sub
      for (let i = 0; i < stride; i += 1) {
        const left = i >= bpp ? out[outOff + i - bpp] : 0;
        out[outOff + i] = (raw[rawOff + i] + left) & 0xff;
      }
      return;
    case 2: // Up
      for (let i = 0; i < stride; i += 1) {
        const up = prevRow ? prevRow[i] : 0;
        out[outOff + i] = (raw[rawOff + i] + up) & 0xff;
      }
      return;
    case 3: // Average
      for (let i = 0; i < stride; i += 1) {
        const left = i >= bpp ? out[outOff + i - bpp] : 0;
        const up = prevRow ? prevRow[i] : 0;
        out[outOff + i] = (raw[rawOff + i] + ((left + up) >>> 1)) & 0xff;
      }
      return;
    case 4: // Paeth
      for (let i = 0; i < stride; i += 1) {
        const a = i >= bpp ? out[outOff + i - bpp] : 0;
        const b = prevRow ? prevRow[i] : 0;
        const c = prevRow && i >= bpp ? prevRow[i - bpp] : 0;
        out[outOff + i] = (raw[rawOff + i] + paethPredictor(a, b, c)) & 0xff;
      }
      return;
    default:
      throw new Error(`Unsupported PNG scanline filter type: ${String(filterType)}`);
  }
}

/**
 * Decodes an 8-bit non-interlaced RGB (colorType 2) or RGBA (colorType 6) PNG buffer
 * into a 4-byte-aligned RGBA `Uint8Array` using only built-in `node:zlib`.
 *
 * @param {Buffer | Uint8Array} pngInput
 * @returns {{ width: number, height: number, data: Uint8Array }}
 */
export function decodePngToRgba(pngInput) {
  const buf = pngInput instanceof Uint8Array
    ? pngInput
    : new Uint8Array(pngInput);

  if (buf.length < 8) {
    throw new Error("Invalid PNG: buffer shorter than 8-byte signature.");
  }
  for (let i = 0; i < 8; i += 1) {
    if (buf[i] !== PNG_SIGNATURE[i]) {
      throw new Error("Invalid PNG: signature mismatch.");
    }
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = -1;
  let compressionMethod = -1;
  let filterMethod = -1;
  let interlaceMethod = -1;
  let sawIhdr = false;
  let sawIend = false;
  const idatChunks = [];
  let idatTotalBytes = 0;

  while (offset + 8 <= buf.length) {
    const chunkLen = readUint32BE(buf, offset);
    const type = String.fromCharCode(
      buf[offset + 4],
      buf[offset + 5],
      buf[offset + 6],
      buf[offset + 7]
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLen;
    if (dataEnd + 4 > buf.length) {
      throw new Error(`Invalid PNG: truncated ${type} chunk.`);
    }

    if (type === "IHDR") {
      if (chunkLen !== 13) {
        throw new Error(`Invalid PNG: expected 13-byte IHDR, got ${String(chunkLen)}.`);
      }
      width = readUint32BE(buf, dataStart);
      height = readUint32BE(buf, dataStart + 4);
      bitDepth = buf[dataStart + 8];
      colorType = buf[dataStart + 9];
      compressionMethod = buf[dataStart + 10];
      filterMethod = buf[dataStart + 11];
      interlaceMethod = buf[dataStart + 12];
      sawIhdr = true;
    } else if (type === "IDAT") {
      const slice = buf.subarray(dataStart, dataEnd);
      idatChunks.push(slice);
      idatTotalBytes += slice.length;
    } else if (type === "IEND") {
      sawIend = true;
      break;
    }

    offset = dataEnd + 4; // skip CRC
  }

  if (!sawIhdr) throw new Error("Invalid PNG: missing IHDR chunk.");
  if (!sawIend) throw new Error("Invalid PNG: missing IEND chunk.");
  if (width === 0 || height === 0) throw new Error(`Invalid PNG dimensions: ${String(width)}x${String(height)}.`);
  if (bitDepth !== 8) throw new Error(`Unsupported PNG bitDepth=${String(bitDepth)} (only 8-bit is supported).`);
  if (colorType !== 2 && colorType !== 6) {
    throw new Error(`Unsupported PNG colorType=${String(colorType)} (only RGB=2 and RGBA=6 are supported).`);
  }
  if (compressionMethod !== 0) throw new Error(`Unsupported PNG compressionMethod=${String(compressionMethod)}.`);
  if (filterMethod !== 0) throw new Error(`Unsupported PNG filterMethod=${String(filterMethod)}.`);
  if (interlaceMethod !== 0) throw new Error(`Unsupported PNG interlaceMethod=${String(interlaceMethod)} (non-interlaced only).`);
  if (idatChunks.length === 0) throw new Error("Invalid PNG: missing IDAT chunks.");

  const compressed = Buffer.allocUnsafe(idatTotalBytes);
  let writeOff = 0;
  for (const chunk of idatChunks) {
    compressed.set(chunk, writeOff);
    writeOff += chunk.length;
  }

  const inflated = inflateSync(compressed);
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const expectedInflated = height * (1 + stride);
  if (inflated.length !== expectedInflated) {
    throw new Error(
      `Invalid PNG IDAT length: expected ${String(expectedInflated)} bytes, got ${String(inflated.length)}.`
    );
  }

  // Reconstruct scanlines directly into RGBA output when colorType === 6,
  // or into a reusable 2-row buffer when expanding 3-byte RGB -> 4-byte RGBA.
  const rgba = new Uint8Array(width * height * 4);
  if (colorType === 6) {
    for (let y = 0; y < height; y += 1) {
      const rawOff = y * (1 + stride);
      const filterType = inflated[rawOff];
      const outOff = y * stride;
      const prevRow = y > 0 ? rgba.subarray((y - 1) * stride, y * stride) : null;
      unfilterScanline(filterType, inflated, rawOff + 1, rgba, outOff, prevRow, stride, 4);
    }
  } else {
    let prevRow = new Uint8Array(stride);
    let currRow = new Uint8Array(stride);
    for (let y = 0; y < height; y += 1) {
      const rawOff = y * (1 + stride);
      const filterType = inflated[rawOff];
      unfilterScanline(filterType, inflated, rawOff + 1, currRow, 0, y > 0 ? prevRow : null, stride, 3);
      let dst = y * width * 4;
      for (let src = 0; src < stride; src += 3) {
        rgba[dst] = currRow[src];
        rgba[dst + 1] = currRow[src + 1];
        rgba[dst + 2] = currRow[src + 2];
        rgba[dst + 3] = 255;
        dst += 4;
      }
      const swap = prevRow;
      prevRow = currRow;
      currRow = swap;
    }
  }

  return { width, height, data: rgba };
}

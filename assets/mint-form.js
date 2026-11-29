// HUE is the exclusive maximum hue. Each color gets a hue chosen from
// 0 up to HUE, at full saturation. "/" runs from the top right to the
// bottom left. "\" runs from the top left to the bottom right.
export const HUE = 360;

export const HIDE_ADVANCED_CONFIRM = "Are you sure you want to proceed? This will replace any advanced options with the simple input process.";

export function mintHeadline(squareNumbers) {
  if (squareNumbers.length === 1) return `Mint Square #${squareNumbers[0]}`;
  return `Mint ${squareNumbers.length} Squares`;
}

export function parseSquareNumbers(search) {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  let source = "";
  if (params.has("square")) {
    source = params.get("square") ?? "";
  } else if (query && !query.includes("=")) {
    try {
      source = decodeURIComponent(query);
    } catch (error) {
      return [];
    }
  } else {
    return [];
  }
  if (source.trim() === "") return [];
  const numbers = [];
  const seen = new Set();
  for (const token of source.split(",")) {
    const part = token.trim();
    if (!part) continue;
    if (!/^[0-9]+$/.test(part)) return [];
    const value = Number(part);
    if (!Number.isInteger(value) || value < 1 || value > 10000) return [];
    if (seen.has(value)) continue;
    seen.add(value);
    numbers.push(value);
  }
  return numbers;
}

export function utf8Bytes(value) {
  return new TextEncoder().encode(value).length;
}

// An unsold Square is still owned by the Su Squares contract, so ownerOf
// succeeds. A Square is minted only when some other address owns it.
export function squareIsMinted(owner, contractAddress) {
  if (typeof owner !== "string" || typeof contractAddress !== "string") return false;
  const normalized = owner.toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(normalized)) return false;
  if (normalized === "0x0000000000000000000000000000000000000000") return false;
  return normalized !== contractAddress.toLowerCase();
}

function gifFrameCount(bytes) {
  if (bytes.length < 13) return 0;
  let offset = 13;
  if (bytes[10] & 0x80) {
    offset += 3 * (1 << ((bytes[10] & 7) + 1));
  }
  let frames = 0;
  while (offset < bytes.length) {
    const marker = bytes[offset];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      offset += 2;
      while (offset < bytes.length && bytes[offset] !== 0) {
        offset += bytes[offset] + 1;
      }
      offset += 1;
      continue;
    }
    if (marker === 0x2c) {
      frames += 1;
      if (offset + 10 > bytes.length) break;
      const imagePacked = bytes[offset + 9];
      offset += 10;
      if (imagePacked & 0x80) {
        offset += 3 * (1 << ((imagePacked & 7) + 1));
      }
      offset += 1;
      while (offset < bytes.length && bytes[offset] !== 0) {
        offset += bytes[offset] + 1;
      }
      offset += 1;
      continue;
    }
    break;
  }
  return frames;
}

function pngHasAnimationControl(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7],
    );
    if (type === "acTL") return true;
    if (type === "IDAT" || type === "IEND") return false;
    const next = offset + 12 + length;
    if (next <= offset || next > bytes.length) break;
    offset = next;
  }
  return false;
}

function webpIsAnimated(bytes) {
  if (bytes.length < 12) return false;
  if (bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46) return false;
  if (bytes[8] !== 0x57 || bytes[9] !== 0x45 || bytes[10] !== 0x42 || bytes[11] !== 0x50) return false;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = bytes[offset + 4] | (bytes[offset + 5] << 8) | (bytes[offset + 6] << 16) | (bytes[offset + 7] << 24);
    if (type === "ANIM") return true;
    if (type === "VP8X" && size >= 1 && (bytes[offset + 8] & 2) !== 0) return true;
    const next = offset + 8 + size + (size & 1);
    if (next <= offset || next > bytes.length) break;
    offset = next;
  }
  return false;
}

// GIF, APNG, and animated WebP can report a single 10×10 bitmap after the
// browser picks one frame. Count the frames in the file instead of the decoded bitmap.
export function imageIsAnimated(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data.length >= 6 && data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46) {
    return gifFrameCount(data) > 1;
  }
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    return pngHasAnimationControl(data);
  }
  if (data.length >= 12 && data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46) {
    return webpIsAnimated(data);
  }
  return false;
}

export function hslToRgb(hue, saturation, lightness) {
  const wrapped = ((hue % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const hp = wrapped / 60;
  const x = chroma * (1 - Math.abs(hp % 2 - 1));
  let red = 0;
  let green = 0;
  let blue = 0;
  if (hp < 1) {
    red = chroma;
    green = x;
  } else if (hp < 2) {
    red = x;
    green = chroma;
  } else if (hp < 3) {
    green = chroma;
    blue = x;
  } else if (hp < 4) {
    green = x;
    blue = chroma;
  } else if (hp < 5) {
    red = x;
    blue = chroma;
  } else {
    red = chroma;
    blue = x;
  }
  const match = lightness - chroma / 2;
  return [
    Math.round((red + match) * 255),
    Math.round((green + match) * 255),
    Math.round((blue + match) * 255),
  ];
}

export function gradientPixels(colorA, colorB, direction) {
  const pixels = [];
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 10; x++) {
      const t = direction === "/" ? ((9 - x) + y) / 18 : (x + y) / 18;
      pixels.push([
        Math.round(colorA[0] + (colorB[0] - colorA[0]) * t),
        Math.round(colorA[1] + (colorB[1] - colorA[1]) * t),
        Math.round(colorA[2] + (colorB[2] - colorA[2]) * t),
      ]);
    }
  }
  return pixels;
}

export function pixelsToHex(pixels) {
  let hex = "0x";
  for (const [red, green, blue] of pixels) {
    hex += red.toString(16).padStart(2, "0");
    hex += green.toString(16).padStart(2, "0");
    hex += blue.toString(16).padStart(2, "0");
  }
  return hex;
}

export function randomGradient(random = Math.random) {
  const hueA = Math.floor(random() * HUE);
  const hueB = Math.floor(random() * HUE);
  const colorA = hslToRgb(hueA, 1, 0.5);
  const colorB = hslToRgb(hueB, 1, 0.5);
  const direction = random() < 0.5 ? "/" : "\\";
  const pixels = gradientPixels(colorA, colorB, direction);
  return { hueA, hueB, colorA, colorB, direction, pixels, hex: pixelsToHex(pixels) };
}

// While an upload is in flight the live pixels are cleared. Advanced rows
// keep the previous image, then take the accepted image unless that cell was edited.
export function refreshAdvancedPixels(text, previousHex, nextHex) {
  const previous = String(previousHex || "").trim().toLowerCase();
  const lines = String(text).split("\n");
  let changed = false;
  const nextLines = lines.map((line) => {
    const cols = line.split("\t");
    if (cols.length !== 4) return line;
    const pixels = cols[3].trim().toLowerCase();
    if (pixels !== "" && pixels !== previous) return line;
    cols[3] = nextHex;
    changed = true;
    return cols.join("\t");
  });
  return changed ? nextLines.join("\n") : text;
}

export function validateBatch(text, squareNumbers) {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, message: "Enter one line for each Square." };
  }
  const lines = trimmed.split(/\r\n|\n|\r/);
  const expected = squareNumbers.map(Number);
  const expectedSet = new Set(expected);
  const seen = new Map();
  for (let i = 0; i < lines.length; i++) {
    const row = i + 1;
    const cols = lines[i].split("\t");
    if (cols.length !== 4) {
      return { ok: false, message: `Row ${row} has ${cols.length} columns, expecting 4.` };
    }
    const [squareText, title, url, pixelHex] = cols;
    if (!/^[0-9]+$/.test(squareText.trim())) {
      return { ok: false, message: `Row ${row} has an invalid Square number.` };
    }
    const squareId = Number(squareText);
    if (!expectedSet.has(squareId)) {
      return { ok: false, message: `Row ${row} lists Square ${squareId}, which is not on this page.` };
    }
    if (seen.has(squareId)) {
      return { ok: false, message: `Row ${row} repeats Square ${squareId}.` };
    }
    const titleBytes = utf8Bytes(title);
    if (titleBytes < 1) {
      return { ok: false, message: `Row ${row} is missing a title.` };
    }
    if (titleBytes > 64) {
      return { ok: false, message: `Row ${row} title is longer than 64 bytes.` };
    }
    const urlBytes = utf8Bytes(url);
    if (urlBytes < 1) {
      return { ok: false, message: `Row ${row} is missing a URL.` };
    }
    if (urlBytes > 96) {
      return { ok: false, message: `Row ${row} URL is longer than 96 bytes.` };
    }
    if (!/^0x[0-9a-fA-F]{600}$/.test(pixelHex.trim())) {
      return { ok: false, message: `Row ${row} pixel data must be 0x and 600 hex characters.` };
    }
    seen.set(squareId, {
      squareId,
      rgbData: pixelHex.trim(),
      title,
      href: url,
    });
  }
  const missing = expected.filter((id) => !seen.has(id));
  if (missing.length) {
    return { ok: false, message: `Missing Square ${missing.join(", ")}.` };
  }
  const count = expected.length;
  return {
    ok: true,
    message: `Ready to personalize ${count} ${count === 1 ? "Square" : "Squares"}.`,
    byId: seen,
  };
}

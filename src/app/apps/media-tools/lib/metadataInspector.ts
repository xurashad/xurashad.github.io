/**
 * Binary media container, codec, EXIF/GPS, ID3, and FLAC metadata inspector + EXIF privacy stripper.
 */

import { sha256Hex } from "./mediaUtils";

export interface MetadataEntry {
  section: string;
  key: string;
  value: string;
  sensitive?: boolean;
}

export interface MediaInspectionReport {
  fileName: string;
  fileSize: number;
  mimeType: string;
  container: string;
  sha256: string;
  dimensions?: string;
  durationSec?: number;
  codecs: string[];
  hasGps: boolean;
  hasExif: boolean;
  entries: MetadataEntry[];
}

function readAscii(view: DataView, start: number, len: number): string {
  let out = "";
  const end = Math.min(view.byteLength, start + len);
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    out += code >= 32 && code <= 126 ? String.fromCharCode(code) : "";
  }
  return out.trim();
}

function readCString(view: DataView, start: number, maxLen: number): string {
  let out = "";
  const end = Math.min(view.byteLength, start + maxLen);
  for (let i = start; i < end; i++) {
    const b = view.getUint8(i);
    if (b === 0) break;
    if (b >= 32 && b <= 126) out += String.fromCharCode(b);
  }
  return out.trim();
}

const EXIF_TAG_NAMES: Record<number, { name: string; sensitive?: boolean }> = {
  0x010f: { name: "Camera Make", sensitive: true },
  0x0110: { name: "Camera Model", sensitive: true },
  0x0112: { name: "Orientation" },
  0x0131: { name: "Software", sensitive: true },
  0x0132: { name: "DateTime", sensitive: true },
  0x013b: { name: "Artist / Author", sensitive: true },
  0x8298: { name: "Copyright" },
  0x829a: { name: "Exposure Time (s)" },
  0x829d: { name: "F-Number (Aperture)" },
  0x8827: { name: "ISO Speed" },
  0x9003: { name: "DateTime Original", sensitive: true },
  0x9004: { name: "DateTime Digitized", sensitive: true },
  0x920a: { name: "Focal Length (mm)" },
  0xa430: { name: "Camera Owner", sensitive: true },
  0xa431: { name: "Body Serial Number", sensitive: true },
  0xa434: { name: "Lens Model", sensitive: true },
};

function parseExifBlock(
  view: DataView,
  tiffStart: number,
  entries: MetadataEntry[]
): { hasGps: boolean } {
  if (tiffStart + 8 > view.byteLength) return { hasGps: false };
  const endian = view.getUint16(tiffStart, false);
  const le = endian === 0x4949;
  if (!le && endian !== 0x4d4d) return { hasGps: false };

  const magic = view.getUint16(tiffStart + 2, le);
  if (magic !== 42) return { hasGps: false };

  const ifd0Rel = view.getUint32(tiffStart + 4, le);
  let hasGps = false;
  let exifIfdRel = 0;
  let gpsIfdRel = 0;

  const readVal = (type: number, count: number, valOffset: number): string => {
    const typeSizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    const size = (typeSizes[type] ?? 1) * count;
    const dataPos = size <= 4 ? valOffset : tiffStart + view.getUint32(valOffset, le);
    if (dataPos < 0 || dataPos >= view.byteLength) return "";

    if (type === 2) return readCString(view, dataPos, Math.min(count, 256));
    if (type === 3 && count >= 1 && dataPos + 2 <= view.byteLength) {
      return String(view.getUint16(dataPos, le));
    }
    if (type === 4 && count >= 1 && dataPos + 4 <= view.byteLength) {
      return String(view.getUint32(dataPos, le));
    }
    if ((type === 5 || type === 10) && count >= 1 && dataPos + 8 <= view.byteLength) {
      const nums: number[] = [];
      for (let i = 0; i < Math.min(count, 3); i++) {
        const p = dataPos + i * 8;
        if (p + 8 > view.byteLength) break;
        const num = type === 5 ? view.getUint32(p, le) : view.getInt32(p, le);
        const den = type === 5 ? view.getUint32(p + 4, le) : view.getInt32(p + 4, le);
        nums.push(den !== 0 ? num / den : 0);
      }
      if (nums.length === 1) {
        return Number.isInteger(nums[0]) ? String(nums[0]) : nums[0].toFixed(4);
      }
      return nums.map((n) => n.toFixed(4)).join(", ");
    }
    return "";
  };

  const readIfd = (relOffset: number, section: string) => {
    const start = tiffStart + relOffset;
    if (start + 2 > view.byteLength) return;
    const count = view.getUint16(start, le);
    for (let i = 0; i < Math.min(count, 128); i++) {
      const entryPos = start + 2 + i * 12;
      if (entryPos + 12 > view.byteLength) break;
      const tag = view.getUint16(entryPos, le);
      const type = view.getUint16(entryPos + 2, le);
      const valCount = view.getUint32(entryPos + 4, le);
      const valOffset = entryPos + 8;

      if (tag === 0x8769) {
        exifIfdRel = view.getUint32(valOffset, le);
        continue;
      }
      if (tag === 0x8825) {
        gpsIfdRel = view.getUint32(valOffset, le);
        hasGps = true;
        continue;
      }

      const meta = EXIF_TAG_NAMES[tag];
      if (meta) {
        const val = readVal(type, valCount, valOffset);
        if (val) {
          entries.push({
            section,
            key: meta.name,
            value: val,
            sensitive: meta.sensitive,
          });
        }
      }
    }
  };

  readIfd(ifd0Rel, "EXIF (IFD0)");
  if (exifIfdRel > 0) readIfd(exifIfdRel, "EXIF (Camera)");

  if (gpsIfdRel > 0) {
    const start = tiffStart + gpsIfdRel;
    if (start + 2 <= view.byteLength) {
      const count = view.getUint16(start, le);
      let latRef = "N";
      let lonRef = "E";
      let latVal = "";
      let lonVal = "";
      for (let i = 0; i < Math.min(count, 32); i++) {
        const ep = start + 2 + i * 12;
        if (ep + 12 > view.byteLength) break;
        const tag = view.getUint16(ep, le);
        const type = view.getUint16(ep + 2, le);
        const valCount = view.getUint32(ep + 4, le);
        const valOffset = ep + 8;
        if (tag === 1) latRef = readVal(type, valCount, valOffset) || "N";
        if (tag === 2) latVal = readVal(type, valCount, valOffset);
        if (tag === 3) lonRef = readVal(type, valCount, valOffset) || "E";
        if (tag === 4) lonVal = readVal(type, valCount, valOffset);
      }
      if (latVal) {
        entries.push({
          section: "GPS Location",
          key: "GPS Latitude (DMS)",
          value: `${latVal} ${latRef}`,
          sensitive: true,
        });
      }
      if (lonVal) {
        entries.push({
          section: "GPS Location",
          key: "GPS Longitude (DMS)",
          value: `${lonVal} ${lonRef}`,
          sensitive: true,
        });
      }
      if (latVal && lonVal) {
        const parseDms = (str: string, ref: string) => {
          const parts = str.split(",").map((s) => Number(s.trim()));
          if (parts.length < 3 || parts.some(Number.isNaN)) return null;
          let dec = parts[0] + parts[1] / 60 + parts[2] / 3600;
          if (ref.toUpperCase() === "S" || ref.toUpperCase() === "W") dec = -dec;
          return dec.toFixed(6);
        };
        const dLat = parseDms(latVal, latRef);
        const dLon = parseDms(lonVal, lonRef);
        if (dLat && dLon) {
          entries.push({
            section: "GPS Location",
            key: "Decimal Coordinates",
            value: `${dLat}, ${dLon}`,
            sensitive: true,
          });
        }
      }
    }
  }

  return { hasGps };
}

export async function inspectMediaFile(file: File): Promise<MediaInspectionReport> {
  const sliceLen = Math.min(file.size, 2 * 1024 * 1024); // inspect first 2 MB binary headers
  const headerBuf = await file.slice(0, sliceLen).arrayBuffer();
  const fullHash =
    file.size <= 32 * 1024 * 1024
      ? await sha256Hex(await file.arrayBuffer())
      : `${await sha256Hex(headerBuf)} (first 2MB)`;

  const view = new DataView(headerBuf);
  const bytes = new Uint8Array(headerBuf);
  const entries: MetadataEntry[] = [];
  const codecs: string[] = [];
  let container = "Unknown Binary";
  let dimensions: string | undefined;
  let durationSec: number | undefined;
  let hasGps = false;
  let hasExif = false;

  entries.push({ section: "File", key: "Filename", value: file.name });
  entries.push({ section: "File", key: "MIME Type", value: file.type || "application/octet-stream" });
  entries.push({ section: "File", key: "Size (Bytes)", value: file.size.toLocaleString() });

  // ── JPEG ────────────────────────────────────────────────────────────────
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    container = "JPEG Image (JFIF/EXIF)";
    codecs.push("JPEG DCT");
    let pos = 2;
    while (pos + 4 < bytes.length) {
      if (bytes[pos] !== 0xff) break;
      const marker = bytes[pos + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      const segLen = view.getUint16(pos + 2, false);
      if (marker === 0xe1 && pos + 10 < bytes.length) {
        const header = readAscii(view, pos + 4, 6);
        if (header.startsWith("Exif")) {
          hasExif = true;
          const res = parseExifBlock(view, pos + 10, entries);
          if (res.hasGps) hasGps = true;
        } else if (readAscii(view, pos + 4, 28).includes("http://ns.adobe.com/xap")) {
          entries.push({ section: "XMP", key: "Adobe XMP Packet", value: `${segLen} bytes present`, sensitive: true });
        }
      }
      if ((marker >= 0xc0 && marker <= 0xc3) && pos + 9 < bytes.length) {
        const precision = bytes[pos + 4];
        const h = view.getUint16(pos + 5, false);
        const w = view.getUint16(pos + 7, false);
        dimensions = `${w} × ${h}`;
        entries.push({ section: "JPEG Stream", key: "Dimensions", value: `${w} × ${h} px` });
        entries.push({ section: "JPEG Stream", key: "Sample Precision", value: `${precision}-bit` });
      }
      pos += 2 + Math.max(2, segLen);
    }
  }
  // ── PNG ─────────────────────────────────────────────────────────────────
  else if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    container = "PNG Image";
    codecs.push("PNG Deflate");
    let pos = 8;
    while (pos + 8 <= bytes.length) {
      const len = view.getUint32(pos, false);
      const type = readAscii(view, pos + 4, 4);
      const dataStart = pos + 8;
      if (type === "IHDR" && dataStart + 13 <= bytes.length) {
        const w = view.getUint32(dataStart, false);
        const h = view.getUint32(dataStart + 4, false);
        const depth = bytes[dataStart + 8];
        const colorType = bytes[dataStart + 9];
        dimensions = `${w} × ${h}`;
        entries.push({ section: "PNG IHDR", key: "Dimensions", value: `${w} × ${h} px` });
        entries.push({ section: "PNG IHDR", key: "Bit Depth / Color", value: `${depth}-bit · Type ${colorType}` });
      } else if (type === "tEXt" && dataStart + len <= bytes.length) {
        const raw = readAscii(view, dataStart, Math.min(len, 180));
        if (raw) {
          entries.push({ section: "PNG Text Chunk", key: "tEXt", value: raw, sensitive: true });
        }
      } else if (type === "eXIf" && dataStart + len <= bytes.length) {
        hasExif = true;
        const res = parseExifBlock(view, dataStart, entries);
        if (res.hasGps) hasGps = true;
      } else if (type === "IEND") {
        break;
      }
      pos += 12 + len;
    }
  }
  // ── GIF ─────────────────────────────────────────────────────────────────
  else if (bytes.length >= 13 && readAscii(view, 0, 3) === "GIF") {
    const ver = readAscii(view, 0, 6);
    container = `GIF (${ver})`;
    codecs.push("LZW Indexed");
    const w = view.getUint16(6, true);
    const h = view.getUint16(8, true);
    dimensions = `${w} × ${h}`;
    entries.push({ section: "GIF Screen", key: "Dimensions", value: `${w} × ${h} px` });
    entries.push({ section: "GIF Screen", key: "Version", value: ver });
  }
  // ── RIFF (WAV / WEBP / AVI) ─────────────────────────────────────────────
  else if (bytes.length >= 12 && readAscii(view, 0, 4) === "RIFF") {
    const fourcc = readAscii(view, 8, 4);
    if (fourcc === "WAVE") {
      container = "WAV (RIFF WAVE)";
      codecs.push("PCM");
      if (bytes.length >= 36 && readAscii(view, 12, 4) === "fmt ") {
        const audioFmt = view.getUint16(20, true);
        const channels = view.getUint16(22, true);
        const sampleRate = view.getUint32(24, true);
        const byteRate = view.getUint32(28, true);
        const bits = view.getUint16(34, true);
        entries.push({ section: "WAV Audio", key: "Format", value: audioFmt === 1 ? "Uncompressed PCM" : `Code ${audioFmt}` });
        entries.push({ section: "WAV Audio", key: "Channels", value: `${channels} ch` });
        entries.push({ section: "WAV Audio", key: "Sample Rate", value: `${sampleRate} Hz` });
        entries.push({ section: "WAV Audio", key: "Bit Depth", value: `${bits}-bit` });
        entries.push({ section: "WAV Audio", key: "Bitrate", value: `${Math.round((byteRate * 8) / 1000)} kbps` });
        if (byteRate > 0) durationSec = (file.size - 44) / byteRate;
      }
    } else if (fourcc === "WEBP") {
      container = "WebP Image";
      codecs.push("VP8 / VP8L");
    } else if (fourcc === "AVI ") {
      container = "AVI Video (RIFF)";
    }
  }
  // ── MP4 / MOV / M4A (ISO BMFF) ──────────────────────────────────────────
  else if (bytes.length >= 12 && readAscii(view, 4, 4) === "ftyp") {
    const majorBrand = readAscii(view, 8, 4);
    container = majorBrand.startsWith("qt")
      ? `QuickTime MOV (${majorBrand})`
      : majorBrand.startsWith("M4A")
      ? `M4A Audio (${majorBrand})`
      : `MP4 / ISO BMFF (${majorBrand})`;
    entries.push({ section: "ISO BMFF", key: "Major Brand", value: majorBrand });

    // Scan common codec identifiers in moov/stsd atom header window
    const asciiWindow = new TextDecoder("latin1").decode(bytes);
    const knownCodecs: Array<[string, string]> = [
      ["avc1", "H.264 / AVC"],
      ["hvc1", "H.265 / HEVC"],
      ["hev1", "H.265 / HEVC"],
      ["vp09", "VP9"],
      ["av01", "AV1"],
      ["mp4a", "AAC Audio"],
      ["Opus", "Opus Audio"],
      ["alac", "Apple Lossless (ALAC)"],
    ];
    for (const [token, label] of knownCodecs) {
      if (asciiWindow.includes(token)) codecs.push(label);
    }
  }
  // ── WebM / MKV (EBML) ───────────────────────────────────────────────────
  else if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    const asciiWindow = new TextDecoder("latin1").decode(bytes);
    container = asciiWindow.includes("matroska") ? "Matroska (MKV)" : "WebM (EBML)";
    const ebmlCodecs: Array<[string, string]> = [
      ["V_VP9", "VP9 Video"],
      ["V_VP8", "VP8 Video"],
      ["V_AV1", "AV1 Video"],
      ["V_MPEG4/ISO/AVC", "H.264 / AVC"],
      ["A_OPUS", "Opus Audio"],
      ["A_VORBIS", "Vorbis Audio"],
      ["A_AAC", "AAC Audio"],
    ];
    for (const [token, label] of ebmlCodecs) {
      if (asciiWindow.includes(token)) codecs.push(label);
    }
  }
  // ── MP3 / ID3 ───────────────────────────────────────────────────────────
  else if (
    (bytes.length >= 10 && readAscii(view, 0, 3) === "ID3") ||
    (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  ) {
    container = "MP3 Audio";
    codecs.push("MPEG-1 Audio Layer III");
    if (readAscii(view, 0, 3) === "ID3") {
      const ver = `ID3v2.${bytes[3]}.${bytes[4]}`;
      entries.push({ section: "ID3v2 Tags", key: "Version", value: ver });
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);
      let pos = 10;
      const end = Math.min(bytes.length, 10 + tagSize);
      const id3Map: Record<string, string> = {
        TIT2: "Title",
        TPE1: "Artist",
        TALB: "Album",
        TYER: "Year",
        TDRC: "Recording Date",
        TCON: "Genre",
        TENC: "Encoded By",
      };
      while (pos + 10 <= end) {
        const frameId = readAscii(view, pos, 4);
        const frameSize = view.getUint32(pos + 4, false);
        if (!frameId || frameSize === 0 || pos + 10 + frameSize > end) break;
        if (id3Map[frameId]) {
          const text = readAscii(view, pos + 11, Math.min(frameSize - 1, 140));
          if (text) entries.push({ section: "ID3v2 Tags", key: id3Map[frameId], value: text });
        }
        pos += 10 + frameSize;
      }
    }
  }
  // ── FLAC ────────────────────────────────────────────────────────────────
  else if (bytes.length >= 42 && readAscii(view, 0, 4) === "fLaC") {
    container = "FLAC Lossless Audio";
    codecs.push("FLAC");
    const blockType = bytes[4] & 0x7f;
    if (blockType === 0) {
      const sr = (bytes[18] << 12) | (bytes[19] << 4) | (bytes[20] >> 4);
      const ch = ((bytes[20] >> 1) & 0x07) + 1;
      const bps = (((bytes[20] & 0x01) << 4) | (bytes[21] >> 4)) + 1;
      entries.push({ section: "FLAC StreamInfo", key: "Sample Rate", value: `${sr} Hz` });
      entries.push({ section: "FLAC StreamInfo", key: "Channels", value: `${ch} ch` });
      entries.push({ section: "FLAC StreamInfo", key: "Bit Depth", value: `${bps}-bit` });
    }
  }
  // ── OGG ─────────────────────────────────────────────────────────────────
  else if (bytes.length >= 36 && readAscii(view, 0, 4) === "OggS") {
    container = "Ogg Container";
    const asciiWindow = new TextDecoder("latin1").decode(bytes.slice(0, 256));
    if (asciiWindow.includes("OpusHead")) codecs.push("Opus Audio");
    else if (asciiWindow.includes("vorbis")) codecs.push("Vorbis Audio");
  }

  // Browser-level media element fallback probe for video/audio/image dimensions & duration
  if (file.type.startsWith("image/") && !dimensions) {
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("decode fail"));
        img.src = url;
      });
      dimensions = `${img.naturalWidth} × ${img.naturalHeight}`;
      entries.push({ section: "Decoded Image", key: "Dimensions", value: `${img.naturalWidth} × ${img.naturalHeight} px` });
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  } else if (file.type.startsWith("video/") || file.type.startsWith("audio/")) {
    try {
      const url = URL.createObjectURL(file);
      const el = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
      el.preload = "metadata";
      await new Promise<void>((resolve) => {
        el.onloadedmetadata = () => resolve();
        el.onerror = () => resolve();
        el.src = url;
      });
      if (Number.isFinite(el.duration) && el.duration > 0) {
        durationSec = el.duration;
        entries.push({ section: "Stream Info", key: "Duration", value: `${el.duration.toFixed(2)} s` });
      }
      if (el instanceof HTMLVideoElement && el.videoWidth > 0) {
        dimensions = `${el.videoWidth} × ${el.videoHeight}`;
        entries.push({ section: "Stream Info", key: "Resolution", value: `${el.videoWidth} × ${el.videoHeight} px` });
      }
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }

  if (codecs.length > 0) {
    entries.push({ section: "Codecs", key: "Detected Codecs", value: codecs.join(", ") });
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || "application/octet-stream",
    container,
    sha256: fullHash,
    dimensions,
    durationSec,
    codecs,
    hasGps,
    hasExif,
    entries,
  };
}

export async function stripImageMetadata(
  file: File,
  format: "image/jpeg" | "image/png" | "image/webp" = "image/jpeg",
  quality = 0.94
): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not decode image to strip metadata."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    if (format === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Metadata stripping export failed."))),
        format,
        quality
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const ROOT = process.cwd();
const BG_COLOR = { r: 3, g: 11, b: 32, alpha: 1 };

/**
 * Builds a multi-resolution PNG-backed `.ico` buffer from `{ size, buffer }` frames.
 */
function buildMultiResPngIco(frames) {
  const headerSize = 6;
  const dirEntrySize = 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(frames.length, 4);

  let offset = headerSize + dirEntrySize * frames.length;
  const entries = [];

  for (const { size, buffer } of frames) {
    const entry = Buffer.alloc(dirEntrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // color palette count
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...entries, ...frames.map((f) => f.buffer)]);
}

/**
 * Generates all favicon, PWA, UI logo, and Open Graph assets from `public/images/logo.jpeg`.
 */
export async function generateLogoAssets(rootDir = ROOT) {
  const sourcePath = path.join(rootDir, "public", "images", "logo.jpeg");
  const publicDir = path.join(rootDir, "public");
  const imagesDir = path.join(publicDir, "images");
  const appDir = path.join(rootDir, "src", "app");

  await fs.mkdir(imagesDir, { recursive: true });
  await fs.mkdir(appDir, { recursive: true });

  const sourceBuf = await fs.readFile(sourcePath);

  // 1. Emblem-only Mark pipeline (crescent + cosmic olive tree + astrolabe + book, above arched text)
  const markBaseBuf = await sharp(sourceBuf)
    .extract({ left: 224, top: 120, width: 1600, height: 1518 })
    .extend({
      top: 41,
      bottom: 41,
      left: 0,
      right: 0,
      background: BG_COLOR,
    })
    .png()
    .toBuffer();

  const fav16Buf = await sharp(markBaseBuf)
    .resize(16, 16, { fit: "cover" })
    .sharpen({ sigma: 0.5 })
    .ensureAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();

  const fav32Buf = await sharp(markBaseBuf)
    .resize(32, 32, { fit: "cover" })
    .sharpen({ sigma: 0.6 })
    .ensureAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();

  const fav48Buf = await sharp(markBaseBuf)
    .resize(48, 48, { fit: "cover" })
    .sharpen({ sigma: 0.6 })
    .ensureAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();

  const logoMarkBuf = await sharp(markBaseBuf)
    .resize(128, 128, { fit: "cover" })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const icoBuf = buildMultiResPngIco([
    { size: 16, buffer: fav16Buf },
    { size: 32, buffer: fav32Buf },
    { size: 48, buffer: fav48Buf },
  ]);

  await Promise.all([
    fs.writeFile(path.join(publicDir, "favicon-16x16.png"), fav16Buf),
    fs.writeFile(path.join(publicDir, "favicon-32x32.png"), fav32Buf),
    fs.writeFile(path.join(publicDir, "favicon-48x48.png"), fav48Buf),
    fs.writeFile(path.join(appDir, "favicon.ico"), icoBuf),
    fs.writeFile(path.join(imagesDir, "logo-mark.png"), logoMarkBuf),
  ]);

  // 2. Full Crest pipeline (preserves complete emblem including "RASHAD HAMIDI" banner)
  const crestBaseBuf = await sharp(sourceBuf)
    .extract({ left: 64, top: 64, width: 1920, height: 1920 })
    .png()
    .toBuffer();

  const appleTouchBuf = await sharp(crestBaseBuf)
    .resize(180, 180, { fit: "cover" })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const logo192Buf = await sharp(crestBaseBuf)
    .resize(192, 192, { fit: "cover" })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const logo256Buf = await sharp(crestBaseBuf)
    .resize(256, 256, { fit: "cover" })
    .png({ compressionLevel: 9 })
    .toBuffer();

  const logo512Buf = await sharp(crestBaseBuf)
    .resize(512, 512, { fit: "cover" })
    .png({ compressionLevel: 9 })
    .toBuffer();

  await Promise.all([
    fs.writeFile(path.join(publicDir, "apple-touch-icon.png"), appleTouchBuf),
    fs.writeFile(path.join(imagesDir, "logo-192.png"), logo192Buf),
    fs.writeFile(path.join(imagesDir, "logo-256.png"), logo256Buf),
    fs.writeFile(path.join(imagesDir, "logo-512.png"), logo512Buf),
    fs.writeFile(path.join(imagesDir, "logo.png"), logo512Buf),
  ]);

  // Helper to feather the outer dark corners of a square crest so it blends seamlessly on dark backgrounds
  const featherCrest = async (size) => {
    const maskSvg = Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        <defs>
          <radialGradient id="fade" cx="50%" cy="50%" r="50%">
            <stop offset="84%" stop-color="white" stop-opacity="1" />
            <stop offset="100%" stop-color="white" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="${size}" height="${size}" fill="url(#fade)" />
      </svg>
    `);
    return sharp(crestBaseBuf)
      .resize(size, size, { fit: "cover" })
      .ensureAlpha()
      .composite([{ input: maskSvg, blend: "dest-in" }])
      .png()
      .toBuffer();
  };

  // 3. Maskable PWA Icon pipeline (400x400 crest centered on 512x512 #030b20 canvas)
  const maskableInnerBuf = await featherCrest(400);

  const maskable512Buf = await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: BG_COLOR,
    },
  })
    .composite([{ input: maskableInnerBuf, left: 56, top: 56 }])
    .png({ compressionLevel: 9 })
    .toBuffer();

  await fs.writeFile(path.join(imagesDir, "logo-maskable-512.png"), maskable512Buf);

  // 4. Open Graph / Social Preview Card pipeline (1200x630)
  const ogGlowSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
      <defs>
        <radialGradient id="glowCyan" cx="35%" cy="45%" r="48%">
          <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.22" />
          <stop offset="60%" stop-color="#0ea5e9" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#030b20" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="glowIndigo" cx="50%" cy="50%" r="45%">
          <stop offset="0%" stop-color="#6366f1" stop-opacity="0.20" />
          <stop offset="65%" stop-color="#6366f1" stop-opacity="0.05" />
          <stop offset="100%" stop-color="#030b20" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="glowViolet" cx="65%" cy="55%" r="48%">
          <stop offset="0%" stop-color="#9333ea" stop-opacity="0.22" />
          <stop offset="60%" stop-color="#9333ea" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#030b20" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="630" fill="#030b20" />
      <rect width="1200" height="630" fill="url(#glowCyan)" />
      <rect width="1200" height="630" fill="url(#glowIndigo)" />
      <rect width="1200" height="630" fill="url(#glowViolet)" />
    </svg>
  `);

  const ogCrestBuf = await featherCrest(560);

  const ogImageBuf = await sharp({
    create: {
      width: 1200,
      height: 630,
      channels: 4,
      background: BG_COLOR,
    },
  })
    .composite([
      { input: ogGlowSvg, left: 0, top: 0 },
      { input: ogCrestBuf, left: 320, top: 35 },
    ])
    .jpeg({ quality: 90, mozjpeg: true, progressive: true })
    .toBuffer();

  await fs.writeFile(path.join(imagesDir, "og-image.jpg"), ogImageBuf);

  const outputs = [
    "public/favicon-16x16.png",
    "public/favicon-32x32.png",
    "public/favicon-48x48.png",
    "src/app/favicon.ico",
    "public/apple-touch-icon.png",
    "public/images/logo-mark.png",
    "public/images/logo-192.png",
    "public/images/logo-256.png",
    "public/images/logo-512.png",
    "public/images/logo.png",
    "public/images/logo-maskable-512.png",
    "public/images/og-image.jpg",
  ];

  const stats = await Promise.all(
    outputs.map(async (rel) => {
      const st = await fs.stat(path.join(rootDir, rel));
      return { file: rel, bytes: st.size };
    })
  );

  return stats;
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  generateLogoAssets()
    .then((stats) => {
      console.log("[Logo Assets] Generated from public/images/logo.jpeg:");
      for (const s of stats) {
        console.log(`  - ${s.file}: ${(s.bytes / 1024).toFixed(1)} KB`);
      }
    })
    .catch((err) => {
      console.error("Failed to generate logo assets:", err);
      process.exit(1);
    });
}

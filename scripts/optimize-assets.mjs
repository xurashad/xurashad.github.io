import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { generateLogoAssets } from "./generate-logo-assets.mjs";

const ROOT = process.cwd();

async function walkFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function optimizeBatch(label, files, transformFn) {
  let beforeTotal = 0;
  let afterTotal = 0;
  let updatedCount = 0;

  for (const filePath of files) {
    const inputBuf = await fs.readFile(filePath);
    beforeTotal += inputBuf.length;

    const outputBuf = await transformFn(inputBuf, filePath);
    if (outputBuf && outputBuf.length < inputBuf.length) {
      await fs.writeFile(filePath, outputBuf);
      afterTotal += outputBuf.length;
      updatedCount++;
    } else {
      afterTotal += inputBuf.length;
    }
  }

  const saved = beforeTotal - afterTotal;
  const pct = beforeTotal > 0 ? ((saved / beforeTotal) * 100).toFixed(1) : "0.0";
  console.log(
    `[${label}] ${files.length} files (${updatedCount} updated): ${formatMB(beforeTotal)} -> ${formatMB(afterTotal)} (-${pct}%)`
  );
  return { beforeTotal, afterTotal };
}

async function optimizeFaviconAndLogo() {
  const stats = await generateLogoAssets(ROOT);
  const totalBytes = stats.reduce((sum, s) => sum + s.bytes, 0);
  console.log(
    `[Logo & Favicon] Regenerated ${stats.length} assets from public/images/logo.jpeg (${formatMB(totalBytes)})`
  );
  return {
    beforeTotal: totalBytes,
    afterTotal: totalBytes,
  };
}

async function main() {
  let grandBefore = 0;
  let grandAfter = 0;

  // 1. App backgrounds & Dataset backgrounds (.jfif)
  const appsBgDir = path.join(ROOT, "public", "images", "apps_backgrounds");
  const datasetsBgDir = path.join(ROOT, "public", "images", "datasets_backgrounds");
  const jfifFiles = [
    ...(await walkFiles(appsBgDir)).filter((f) => f.toLowerCase().endsWith(".jfif")),
    ...(await walkFiles(datasetsBgDir)).filter((f) => f.toLowerCase().endsWith(".jfif")),
  ];
  const r1 = await optimizeBatch("Card Thumbnails (.jfif)", jfifFiles, (buf) =>
    sharp(buf)
      .resize({ width: 960, withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer()
  );
  grandBefore += r1.beforeTotal;
  grandAfter += r1.afterTotal;

  // 2. Blog images (.jpg)
  const blogImgDir = path.join(ROOT, "public", "images", "blog");
  const blogJpgs = (await walkFiles(blogImgDir)).filter((f) =>
    /\.(jpe?g)$/i.test(f)
  );
  const r2 = await optimizeBatch("Blog Images (.jpg)", blogJpgs, (buf) =>
    sharp(buf)
      .jpeg({ quality: 82, mozjpeg: true, progressive: true })
      .toBuffer()
  );
  grandBefore += r2.beforeTotal;
  grandAfter += r2.afterTotal;

  // 3. AI Music thumbnails (.png)
  const musicThumbDir = path.join(ROOT, "public", "art", "ai_music", "thumbnails");
  const musicThumbs = (await walkFiles(musicThumbDir)).filter((f) =>
    f.toLowerCase().endsWith(".png")
  );
  const r3 = await optimizeBatch("AI Music Thumbnails (.png)", musicThumbs, (buf) =>
    sharp(buf)
      .resize({ width: 320, height: 320, fit: "cover", withoutEnlargement: true })
      .png({ quality: 85, compressionLevel: 9, palette: true })
      .toBuffer()
  );
  grandBefore += r3.beforeTotal;
  grandAfter += r3.afterTotal;

  // 4. Large AI Art PNGs (> 1 MB)
  const aiImgDir = path.join(ROOT, "public", "art", "ai_img");
  const allAiPngs = (await walkFiles(aiImgDir)).filter((f) =>
    f.toLowerCase().endsWith(".png")
  );
  const largeAiPngs = [];
  for (const p of allAiPngs) {
    const st = await fs.stat(p);
    if (st.size > 1024 * 1024) largeAiPngs.push(p);
  }
  const r4 = await optimizeBatch("Large AI Art PNGs (>1MB)", largeAiPngs, (buf) =>
    sharp(buf)
      .png({ compressionLevel: 9, effort: 10 })
      .toBuffer()
  );
  grandBefore += r4.beforeTotal;
  grandAfter += r4.afterTotal;

  // 5. Logo & Favicon
  const r5 = await optimizeFaviconAndLogo();
  grandBefore += r5.beforeTotal;
  grandAfter += r5.afterTotal;

  console.log(
    `\nTotal Asset Footprint: ${formatMB(grandBefore)} -> ${formatMB(grandAfter)} (Saved ${formatMB(grandBefore - grandAfter)})`
  );
}

main().catch((err) => {
  console.error("Asset optimization failed:", err);
  process.exit(1);
});

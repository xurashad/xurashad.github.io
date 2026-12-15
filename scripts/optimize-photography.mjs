import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const PHOTO_DIR = path.join(ROOT, "public", "photography");
const THUMB_DIR = path.join(PHOTO_DIR, "thumbs");
const CONCURRENCY = 6;
const THUMB_SIZE = 520;
const FULL_MAX_DIM = 1920;

const IMAGE_EXT_RE = /\.(jpe?g|png|webp)$/i;

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function processPhoto(filename) {
  const filePath = path.join(PHOTO_DIR, filename);
  const stem = path.parse(filename).name;
  const ext = path.extname(filename).toLowerCase();
  const thumbPath = path.join(THUMB_DIR, `${stem}.webp`);

  const inputBuf = await fs.readFile(filePath);
  const beforeBytes = inputBuf.length;
  const meta = await sharp(inputBuf).metadata();

  // 1. Generate 520x520 WebP thumbnail with EXIF orientation baked in
  const thumbBuf = await sharp(inputBuf)
    .rotate()
    .resize({
      width: THUMB_SIZE,
      height: THUMB_SIZE,
      fit: "cover",
      position: "attention",
      withoutEnlargement: true,
    })
    .webp({ quality: 78, effort: 5 })
    .toBuffer();

  await fs.writeFile(thumbPath, thumbBuf);

  // 2. Optimize full-view image (preserve exact filename & extension case)
  let pipeline = sharp(inputBuf).rotate().resize({
    width: FULL_MAX_DIM,
    height: FULL_MAX_DIM,
    fit: "inside",
    withoutEnlargement: true,
  });

  if (ext === ".jpg" || ext === ".jpeg") {
    pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true, progressive: true });
  } else if (ext === ".png") {
    pipeline = pipeline.png({ compressionLevel: 9, effort: 8 });
  } else if (ext === ".webp") {
    pipeline = pipeline.webp({ quality: 82, effort: 5 });
  }

  const outputBuf = await pipeline.toBuffer();
  const needsOrientationBake = Boolean(meta.orientation && meta.orientation !== 1);
  let afterBytes = beforeBytes;
  let updated = false;

  if (outputBuf.length < beforeBytes || needsOrientationBake) {
    await fs.writeFile(filePath, outputBuf);
    afterBytes = outputBuf.length;
    updated = true;
  }

  return {
    filename,
    beforeBytes,
    afterBytes,
    thumbBytes: thumbBuf.length,
    updated,
  };
}

async function runPool(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

async function main() {
  await fs.mkdir(THUMB_DIR, { recursive: true });

  const entries = await fs.readdir(PHOTO_DIR, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && IMAGE_EXT_RE.test(entry.name))
    .map((entry) => entry.name)
    .sort();

  const results = await runPool(files, CONCURRENCY, processPhoto);

  let totalBefore = 0;
  let totalAfter = 0;
  let totalThumbs = 0;
  let updatedCount = 0;

  for (const r of results) {
    totalBefore += r.beforeBytes;
    totalAfter += r.afterBytes;
    totalThumbs += r.thumbBytes;
    if (r.updated) updatedCount++;
  }

  const saved = totalBefore - totalAfter;
  const pct = totalBefore > 0 ? ((saved / totalBefore) * 100).toFixed(1) : "0.0";

  console.log(
    `[Photography Full] ${files.length} files (${updatedCount} updated): ${formatMB(totalBefore)} -> ${formatMB(totalAfter)} (-${pct}%)`
  );
  console.log(
    `[Photography Thumbs] ${files.length} WebP thumbnails in public/photography/thumbs/: ${formatMB(totalThumbs)}`
  );
}

main().catch((err) => {
  console.error("Photography optimization failed:", err);
  process.exit(1);
});

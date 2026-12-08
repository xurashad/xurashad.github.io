import { NextResponse } from "next/server";

const UNICODE_BLOCKS_URL =
  "https://www.unicode.org/Public/UCD/latest/ucd/Blocks.txt";

export const dynamic = "force-static";

export async function GET() {
  const res = await fetch(UNICODE_BLOCKS_URL, {
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(`unicode.org responded with ${res.status}`);
  }

  const text = await res.text();
  const blocks: object[] = [];

  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const [range, name] = trimmed.split("; ");
    if (!range || !name) continue;

    const [startHex, endHex] = range.split("..");
    blocks.push({
      startCode: parseInt(startHex, 16),
      endCode: parseInt(endHex, 16),
      name: name.trim(),
    });
  }

  return NextResponse.json(blocks);
}

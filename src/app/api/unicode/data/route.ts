import { NextResponse } from "next/server";

const UNICODE_DATA_URL =
  "https://www.unicode.org/Public/UCD/latest/ucd/UnicodeData.txt";

export const dynamic = "force-static";

export async function GET() {
  const res = await fetch(UNICODE_DATA_URL, {
    cache: "force-cache",
  });

  if (!res.ok) {
    throw new Error(`unicode.org responded with ${res.status}`);
  }

  const text = await res.text();
  const characters: object[] = [];

  for (const line of text.split("\n")) {
    const fields = line.split(";");
    if (fields.length < 15) continue;

    const [
      codePoint,
      rawName,
      category,
      combiningClass,
      bidiClass,
      decomposition,
      , ,
      numericValue,
      bidiMirrored,
      , ,
      uppercase,
      lowercase,
      titlecase,
    ] = fields;

    if (!codePoint || !rawName) continue;

    // Skip range boundary markers
    if (
      rawName.startsWith("<") &&
      (rawName.endsWith(", First>") || rawName.endsWith(", Last>"))
    ) {
      continue;
    }

    const name =
      rawName === "<control>"
        ? `Control Character (U+${codePoint})`
        : rawName;

    let character: string;
    try {
      character = String.fromCodePoint(parseInt(codePoint, 16));
    } catch {
      continue;
    }

    characters.push({
      codePoint,
      name,
      character,
      category,
      combiningClass,
      bidiClass,
      decomposition,
      numericValue,
      bidiMirrored,
      uppercase: uppercase ?? "",
      lowercase: lowercase ?? "",
      titlecase: (titlecase ?? "").trim(),
    });
  }

  return NextResponse.json(characters);
}

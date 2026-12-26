/**
 * Unicode font style data, combining-mark decorators, aesthetic frames,
 * and accessibility/codepoint inspection utilities.
 */

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";

export type A11yRisk = "safe" | "caution" | "high";

export interface FontStyleDef {
  id: string;
  name: string;
  category: string;
  preview: string;
  uppercase?: string;
  lowercase?: string;
  digits?: string;
  transform?: (text: string) => string;
  a11yRisk: A11yRisk;
  a11yNote: string;
}

const COMBINING_UNDERLINE = "\u0332";
const COMBINING_DOUBLE_UNDERLINE = "\u0333";
const COMBINING_STRIKE = "\u0336";
const COMBINING_SHORT_SLASH = "\u0337";
const COMBINING_LONG_SLASH = "\u0338";
const COMBINING_OVERLINE = "\u0305";
const COMBINING_DOT_ABOVE = "\u0307";
const COMBINING_CROSS_X = "\u033D";
const COMBINING_TILDE_OVERLAY = "\u0334";
const COMBINING_ARROW_ABOVE = "\u20D7";
const COMBINING_ASTERISK_BELOW = "\u0359";

function applyCombining(text: string, mark: string): string {
  return [...text]
    .map((ch) => (ch === " " || ch === "\n" || ch === "\t" ? ch : ch + mark))
    .join("");
}

function mapChars(text: string, from: string, to: string): string {
  const fromArr = [...from];
  const toArr = [...to];
  const lookup = new Map<string, string>();
  for (let i = 0; i < fromArr.length; i++) {
    if (toArr[i]) lookup.set(fromArr[i], toArr[i]);
  }
  return [...text].map((ch) => lookup.get(ch) ?? ch).join("");
}

const UPSIDE_DOWN_MAP: Record<string, string> = {
  a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ᴉ",
  j: "ɾ", k: "ʞ", l: "l", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ",
  s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z",
  A: "∀", B: "𐐒", C: "Ɔ", D: "ᗡ", E: "Ǝ", F: "Ⅎ", G: "פ", H: "H", I: "I",
  J: "ſ", K: "ʞ", L: "˥", M: "W", N: "N", O: "O", P: "Ԁ", Q: "Q", R: "ᴚ",
  S: "S", T: "⊥", U: "∩", V: "Λ", W: "M", X: "X", Y: "⅄", Z: "Z",
  "0": "0", "1": "Ɩ", "2": "ᄅ", "3": "Ɛ", "4": "ㄣ", "5": "ϛ", "6": "9",
  "7": "ㄥ", "8": "8", "9": "6",
  ".": "˙", ",": "'", "?": "¿", "!": "¡", "'": ",", '"': "„", "(": ")", ")": "(",
  "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<", "&": "⅋", "_": "‾",
};

const MIRROR_MAP: Record<string, string> = {
  a: "ɒ", b: "d", c: "ɔ", d: "b", e: "ɘ", f: "ꟻ", g: "ǫ", h: "ʜ", i: "i",
  j: "ꞁ", k: "ʞ", l: "l", m: "m", n: "ᴎ", o: "o", p: "q", q: "p", r: "ɿ",
  s: "ꙅ", t: "ƚ", u: "u", v: "v", w: "w", x: "x", y: "ʏ", z: "ƹ",
  A: "A", B: "ᙠ", C: "Ɔ", D: "ᗡ", E: "Ǝ", F: "ꟻ", G: "Ә", H: "H", I: "I",
  J: "Ⴑ", K: "⋊", L: "⅃", M: "M", N: "И", O: "O", P: "ꟼ", Q: "Ọ", R: "Я",
  S: "Ꙅ", T: "T", U: "U", V: "V", W: "W", X: "X", Y: "Y", Z: "Ƹ",
  "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<",
};

const LEET_MAP: Record<string, string> = {
  a: "4", A: "4", e: "3", E: "3", i: "1", I: "1", o: "0", O: "0",
  s: "5", S: "5", t: "7", T: "7", b: "8", B: "8", g: "9", G: "9",
};

const MORSE_MAP: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.",
  H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.",
  O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-",
  V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-",
  "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
  " ": "/",
};

const REGIONAL_UPPER = [
  "🇦", "🇧", "🇨", "🇩", "🇪", "🇫", "🇬", "🇭", "🇮", "🇯", "🇰", "🇱", "🇲",
  "🇳", "🇴", "🇵", "🇶", "🇷", "🇸", "🇹", "🇺", "🇻", "🇼", "🇽", "🇾", "🇿",
];

const RAW_FONTS: FontStyleDef[] = [
  // ── Sans-Serif ──
  {
    id: "sans-bold",
    name: "Sans Bold",
    category: "Sans-Serif",
    preview: "𝗔𝗮",
    uppercase: "𝗔𝗕𝗖𝗗𝗘𝗙𝗚𝗛𝗜𝗝𝗞𝗟𝗠𝗡𝗢𝗣𝗤𝗥𝗦𝗧𝗨𝗩𝗪𝗫𝗬𝗭",
    lowercase: "𝗮𝗯𝗰𝗱𝗲𝗳𝗴𝗵𝗶𝗷𝗸𝗹𝗺𝗻𝗼𝗽𝗾𝗿𝘀𝘁𝘂𝘃𝘄𝘅𝘆𝘇",
    digits: "𝟬𝟭𝟮𝟯𝟰𝟱𝟲𝟳𝟴𝟵",
    a11yRisk: "high",
    a11yNote: "Screen readers announce each letter as 'mathematical sans-serif bold'. Avoid for body copy.",
  },
  {
    id: "sans-italic",
    name: "Sans Italic",
    category: "Sans-Serif",
    preview: "𝘈𝘢",
    uppercase: "𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡",
    lowercase: "𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻",
    a11yRisk: "high",
    a11yNote: "Read character-by-character by assistive tech; best used for short display accents.",
  },
  {
    id: "sans-bold-italic",
    name: "Sans Bold Italic",
    category: "Sans-Serif",
    preview: "𝘼𝙖",
    uppercase: "𝘼𝘽𝘾𝘿𝙀𝙁𝙂𝙃𝙄𝙅𝙆𝙇𝙈𝙉𝙊𝙋𝙌𝙍𝙎𝙏𝙐𝙑𝙒𝙓𝙔𝙕",
    lowercase: "𝙖𝙗𝙘𝙙𝙚𝙛𝙜𝙝𝙞𝙟𝙠𝙡𝗺𝙣𝙤𝙥𝙦𝙧𝙨𝙩𝙪𝙫𝙬𝙭𝙮𝙯",
    a11yRisk: "high",
    a11yNote: "Mathematical alphanumeric symbols are not indexed or read as normal words.",
  },

  // ── Serif ──
  {
    id: "serif-bold",
    name: "Serif Bold",
    category: "Serif",
    preview: "𝐀𝐚",
    uppercase: "𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙",
    lowercase: "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳",
    digits: "𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗",
    a11yRisk: "high",
    a11yNote: "Uses Mathematical Bold Serif codepoints (U+1D400–U+1D433).",
  },
  {
    id: "serif-italic",
    name: "Serif Italic",
    category: "Serif",
    preview: "𝐴𝑎",
    uppercase: "𝐴𝐵𝐶𝐷𝐸𝐹𝐺𝐻𝐼𝐽𝐾𝐿𝑀𝑁𝑂𝑃𝑄𝑅𝑆𝑇𝑈𝑉𝑊𝑋𝑌𝑍",
    lowercase: "𝑎𝑏𝑐𝑑𝑒𝑓𝑔ℎ𝑖𝑗𝑘𝑙𝑚𝑛𝑜𝑝𝑞𝑟𝑠𝑡𝑢𝑣𝑤𝑥𝑦𝑧",
    a11yRisk: "high",
    a11yNote: "Uses Mathematical Italic codepoints; screen readers spell each glyph individually.",
  },
  {
    id: "serif-bold-italic",
    name: "Serif Bold Italic",
    category: "Serif",
    preview: "𝑨𝒂",
    uppercase: "𝑨𝑩𝑪𝑫𝑬𝑭𝑮𝑯𝑰𝑱𝑲𝑳𝑴𝑵𝑶𝑷𝑸𝑹𝑺𝑻𝑼𝑽𝑾𝑿𝒀𝒁",
    lowercase: "𝒂𝒃𝒄𝒅𝒆𝒇𝒈𝒉𝒊𝒋𝒌𝒍𝒎𝒏𝒐𝒑𝒒𝒓𝒔𝒕𝒖𝒗𝒘𝒙𝒚𝒛",
    a11yRisk: "high",
    a11yNote: "Mathematical Bold Italic symbols are inaccessible to most screen readers.",
  },

  // ── Script ──
  {
    id: "script",
    name: "Cursive Script",
    category: "Script",
    preview: "𝒜𝒶",
    uppercase: "𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵",
    lowercase: "𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏",
    a11yRisk: "high",
    a11yNote: "Combines Letterlike and Math Script blocks; read aloud as math symbols.",
  },
  {
    id: "script-bold",
    name: "Bold Cursive",
    category: "Script",
    preview: "𝓐𝓪",
    uppercase: "𝓐𝓑𝓒𝓓𝓔𝓕𝓖𝓗𝓘𝓙𝓚𝓛𝓜𝓝𝓞𝓟𝓠𝓡𝓢𝓣𝓤𝓥𝓦𝓧𝓨𝓩",
    lowercase: "𝓪𝓫𝓬𝓭𝓮𝓯𝓰𝓱𝓲𝓳𝓴𝓵𝓶𝓷𝓸𝓹𝓺𝓻𝓼𝓽𝓾𝓿𝔀𝔁𝔂𝔃",
    a11yRisk: "high",
    a11yNote: "Avoid in email subjects, SEO headings, or critical UI labels.",
  },

  // ── Gothic / Fraktur ──
  {
    id: "fraktur",
    name: "Fraktur Gothic",
    category: "Gothic",
    preview: "𝔄𝔞",
    uppercase: "𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ",
    lowercase: "𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷",
    a11yRisk: "high",
    a11yNote: "Read as 'mathematical fraktur' per letter; hard to read on small displays.",
  },
  {
    id: "fraktur-bold",
    name: "Bold Fraktur",
    category: "Gothic",
    preview: "𝕬𝖆",
    uppercase: "𝕬𝕭𝕮𝕯𝕰𝕱𝕲𝕳𝕴𝕵𝕶𝕷𝕸𝕹𝕺𝕻𝕼𝕽𝕾𝕿𝖀𝖁𝖂𝖃𝖄𝖅",
    lowercase: "𝖆𝖇𝖈𝖉𝖊𝖋𝖌𝖍𝖎𝖏𝖐𝖑𝖒𝖓𝖔𝖕𝖖𝖗𝖘𝖙𝖚𝖛𝖜𝖝𝖞𝖟",
    a11yRisk: "high",
    a11yNote: "Decorative gothic block; not parsed as plain Latin letters by search engines.",
  },

  // ── Mono & Math ──
  {
    id: "monospace",
    name: "Monospace",
    category: "Mono & Math",
    preview: "𝙰𝚊",
    uppercase: "𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉",
    lowercase: "𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣",
    digits: "𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿",
    a11yRisk: "high",
    a11yNote: "Math monospace glyphs differ from CSS monospace fonts; read letter-by-letter.",
  },
  {
    id: "double-struck",
    name: "Double Struck",
    category: "Mono & Math",
    preview: "𝔸𝕒",
    uppercase: "𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ",
    lowercase: "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫",
    digits: "𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡",
    a11yRisk: "high",
    a11yNote: "Originally for math sets (ℝ, ℕ, ℂ). Screen readers announce 'double-struck'.",
  },
  {
    id: "superscript",
    name: "Superscript Tiny",
    category: "Mono & Math",
    preview: "ᴬᵃ",
    uppercase: "ᴬᴮᶜᴰᴱᶠᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᵠᴿˢᵀᵁⱽᵂˣʸᶻ",
    lowercase: "ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖᵠʳˢᵗᵘᵛʷˣʸᶻ",
    digits: "⁰¹²³⁴⁵⁶⁷⁸⁹",
    a11yRisk: "caution",
    a11yNote: "Mixed modifier letters; may drop or render unevenly across older fonts.",
  },
  {
    id: "subscript",
    name: "Subscript Low",
    category: "Mono & Math",
    preview: "ₐₑ",
    uppercase: "ₐᵦ𝒸𝒹ₑբ₉ₕᵢⱼₖₗₘₙₒₚᵩᵣₛₜᵤᵥ𝓌ₓᵧ𝓏",
    lowercase: "ₐᵦ𝒸𝒹ₑբ₉ₕᵢⱼₖₗₘₙₒₚᵩᵣₛₜᵤᵥ𝓌ₓᵧ𝓏",
    digits: "₀₁₂₃₄₅₆₇₈₉",
    a11yRisk: "caution",
    a11yNote: "Unicode lacks full Latin subscript letters, so similar approximations are used.",
  },

  // ── Enclosed / Bubbles / Squares ──
  {
    id: "circled",
    name: "Circled Bubble",
    category: "Enclosed",
    preview: "Ⓐⓐ",
    uppercase: "ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ",
    lowercase: "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ",
    digits: "⓪①②③④⑤⑥⑦⑧⑨",
    a11yRisk: "high",
    a11yNote: "Announced as 'circled latin letter ...' by screen readers.",
  },
  {
    id: "neg-circled",
    name: "Filled Bubble",
    category: "Enclosed",
    preview: "🅐🅑",
    uppercase: "🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩",
    lowercase: "🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩",
    digits: "⓿❶❷❸❹❺❻❼❽❾",
    a11yRisk: "high",
    a11yNote: "Negative circled symbols; may render as dark circles or tofu on legacy systems.",
  },
  {
    id: "squared",
    name: "Squared Outline",
    category: "Enclosed",
    preview: "🄰🄱",
    uppercase: "🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉",
    lowercase: "🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉",
    a11yRisk: "high",
    a11yNote: "Uses Enclosed Alphanumeric Supplement; uppercase only.",
  },
  {
    id: "neg-squared",
    name: "Filled Square",
    category: "Enclosed",
    preview: "🅰🅱",
    uppercase: "🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉",
    lowercase: "🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉",
    a11yRisk: "high",
    a11yNote: "Some letters (A, B, O, P) may trigger colorful emoji glyphs on iOS/Android.",
  },
  {
    id: "parenthesized",
    name: "Parenthesized",
    category: "Enclosed",
    preview: "⒜⒝",
    uppercase: "🄐🄑🄒🄓🄔🄕🄖🄗🄘🄙🄚🄛🄜🄝🄞🄟🄠🄡🄢🄣🄤🄥🄦🄧🄨🄩",
    lowercase: "⒜⒝⒞⒟⒠⒡⒢⒣⒤⒥⒦⒧⒨⒩⒪⒫⒬⒭⒮⒯⒰⒱⒲⒳⒴⒵",
    digits: "0⑴⑵⑶⑷⑸⑹⑺⑻⑼",
    a11yRisk: "caution",
    a11yNote: "Read aloud with 'parenthesized' prefix before every character.",
  },
  {
    id: "regional",
    name: "Blue Tile (Flag)",
    category: "Enclosed",
    preview: "🇦 🇧",
    transform: (t) =>
      [...t]
        .map((c) => {
          const code = c.toUpperCase().charCodeAt(0) - 65;
          if (code >= 0 && code < 26) return REGIONAL_UPPER[code] + "\u200B";
          return c;
        })
        .join(" "),
    a11yRisk: "high",
    a11yNote: "Uses Regional Indicator Symbols separated by zero-width spaces so pairs don't merge into country flags.",
  },

  // ── Aesthetic / Wide / Small-Caps ──
  {
    id: "small-caps",
    name: "Small Caps",
    category: "Aesthetic",
    preview: "ᴀʙ",
    uppercase: "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡxʏᴢ",
    lowercase: "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡxʏᴢ",
    a11yRisk: "caution",
    a11yNote: "Phonetic extensions mimic small caps; slightly better visually, still poor for screen readers.",
  },
  {
    id: "fullwidth",
    name: "Vaporwave Wide",
    category: "Aesthetic",
    preview: "Ａａ",
    uppercase: "ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ",
    lowercase: "ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ",
    digits: "０１２３４５６７８９",
    a11yRisk: "caution",
    a11yNote: "Fullwidth East-Asian compatibility glyphs; consumes extra horizontal width.",
  },
  {
    id: "spaced",
    name: "Letter Spaced",
    category: "Aesthetic",
    preview: "A B",
    transform: (t) => [...t].join(" "),
    a11yRisk: "caution",
    a11yNote: "Pure ASCII characters with spaces; screen readers spell each letter individually.",
  },
  {
    id: "dot-spaced",
    name: "Dot Separated",
    category: "Aesthetic",
    preview: "A·B",
    transform: (t) => [...t].filter((c) => c !== "\r").join("·"),
    a11yRisk: "caution",
    a11yNote: "Middle dots inserted between characters can sound noisy in speech synthesis.",
  },
  {
    id: "star-spaced",
    name: "Sparkle Spaced",
    category: "Aesthetic",
    preview: "A✦B",
    transform: (t) => [...t].map((c) => (c === " " ? "  " : c)).join("✦"),
    a11yRisk: "caution",
    a11yNote: "Pure decorative separator between glyphs.",
  },
  {
    id: "alternating",
    name: "Mocking Case",
    category: "Aesthetic",
    preview: "aBc",
    transform: (t) =>
      [...t]
        .map((c, i) => (i % 2 === 0 ? c.toLowerCase() : c.toUpperCase()))
        .join(""),
    a11yRisk: "safe",
    a11yNote: "Standard ASCII letters — fully accessible and searchable!",
  },
  {
    id: "leet",
    name: "1337 Speak",
    category: "Aesthetic",
    preview: "1337",
    transform: (t) => [...t].map((c) => LEET_MAP[c] ?? c).join(""),
    a11yRisk: "caution",
    a11yNote: "Replaces vowels/letters with digits; screen readers pronounce numbers.",
  },
  {
    id: "greek-style",
    name: "Faux Greek",
    category: "Aesthetic",
    preview: "Λβ",
    uppercase: "ΛƁȻĐɆFǤĦƗɈ₭ŁⱮ₦ØƤQɌSŦɄV₩ӾɎƵ",
    lowercase: "αɓƈɗҽƒɠɦιʝƙʅɱɳσρϙɾʂƭυʋɯxყȥ",
    a11yRisk: "high",
    a11yNote: "Mixes Greek, Cyrillic, and Latin extended glyphs; unreadable by assistive tech.",
  },
  {
    id: "curved-aesthetic",
    name: "Soft Aesthetic",
    category: "Aesthetic",
    preview: "卂乃",
    uppercase: "卂乃匚刀モ下ム卄工丁长乚爪几口尸㔿尺ち匕∪∨山メㄚ乙",
    lowercase: "卂乃匚刀モ下ム卄工丁长乚爪几口尸㔿尺ち匕∪∨山メㄚ乙",
    a11yRisk: "high",
    a11yNote: "CJK ideographs that visually resemble Latin letters; read as East Asian words by screen readers.",
  },
  {
    id: "morse",
    name: "Morse Code",
    category: "Aesthetic",
    preview: ".- -...",
    transform: (t) =>
      [...t.toUpperCase()].map((c) => MORSE_MAP[c] ?? c).join(" "),
    a11yRisk: "safe",
    a11yNote: "Uses standard dots, dashes, and slashes.",
  },

  // ── Flip & Mirror ──
  {
    id: "upside-down",
    name: "Upside Down",
    category: "Flip & Mirror",
    preview: "ɐq",
    transform: (t) =>
      [...t]
        .reverse()
        .map((c) => UPSIDE_DOWN_MAP[c] ?? c)
        .join(""),
    a11yRisk: "high",
    a11yNote: "Reversed character order plus turned phonetic glyphs; unreadable by screen readers.",
  },
  {
    id: "mirrored",
    name: "Mirrored",
    category: "Flip & Mirror",
    preview: "dɒ",
    transform: (t) =>
      [...t]
        .reverse()
        .map((c) => MIRROR_MAP[c] ?? c)
        .join(""),
    a11yRisk: "high",
    a11yNote: "Reversed order with horizontally flipped Unicode lookalikes.",
  },
  {
    id: "reversed",
    name: "Backwards",
    category: "Flip & Mirror",
    preview: "olleH",
    transform: (t) => [...t].reverse().join(""),
    a11yRisk: "caution",
    a11yNote: "Standard ASCII characters in reverse sequence.",
  },
  {
    id: "flipped-only",
    name: "Turned In-Place",
    category: "Flip & Mirror",
    preview: "pǝ",
    transform: (t) => [...t].map((c) => UPSIDE_DOWN_MAP[c] ?? c).join(""),
    a11yRisk: "high",
    a11yNote: "In-place upside-down glyphs without reversing string order.",
  },

  // ── Combining Marks & Lines ──
  {
    id: "underline",
    name: "Underline",
    category: "Marks",
    preview: "A̲a̲",
    transform: (t) => applyCombining(t, COMBINING_UNDERLINE),
    a11yRisk: "caution",
    a11yNote: "Adds U+0332 combining low line; may break keyword search.",
  },
  {
    id: "double-underline",
    name: "Double Underline",
    category: "Marks",
    preview: "A̳a̳",
    transform: (t) => applyCombining(t, COMBINING_DOUBLE_UNDERLINE),
    a11yRisk: "caution",
    a11yNote: "Adds U+0333 combining double low line.",
  },
  {
    id: "strikethrough",
    name: "Strikethrough",
    category: "Marks",
    preview: "A̶a̶",
    transform: (t) => applyCombining(t, COMBINING_STRIKE),
    a11yRisk: "caution",
    a11yNote: "Adds U+0336 combining long stroke overlay (visual only, not semantic <del>).",
  },
  {
    id: "slash-through",
    name: "Diagonal Slash",
    category: "Marks",
    preview: "A̷a̷",
    transform: (t) => applyCombining(t, COMBINING_SHORT_SLASH),
    a11yRisk: "caution",
    a11yNote: "Adds U+0337 combining short solidus overlay.",
  },
  {
    id: "long-slash",
    name: "Crossed Out",
    category: "Marks",
    preview: "A̸a̸",
    transform: (t) => applyCombining(t, COMBINING_LONG_SLASH),
    a11yRisk: "caution",
    a11yNote: "Adds U+0338 combining long solidus overlay.",
  },
  {
    id: "overline",
    name: "Overline",
    category: "Marks",
    preview: "A̅a̅",
    transform: (t) => applyCombining(t, COMBINING_OVERLINE),
    a11yRisk: "caution",
    a11yNote: "Adds U+0305 combining overline above each character.",
  },
  {
    id: "tilde-strike",
    name: "Wavy Strike",
    category: "Marks",
    preview: "A̴a̴",
    transform: (t) => applyCombining(t, COMBINING_TILDE_OVERLAY),
    a11yRisk: "caution",
    a11yNote: "Adds U+0334 combining tilde overlay.",
  },
  {
    id: "dotted-above",
    name: "Dotted Halo",
    category: "Marks",
    preview: "Ȧȧ",
    transform: (t) => applyCombining(t, COMBINING_DOT_ABOVE),
    a11yRisk: "caution",
    a11yNote: "Adds U+0307 combining dot above each character.",
  },
  {
    id: "cross-above",
    name: "X-Marked",
    category: "Marks",
    preview: "A̽a̽",
    transform: (t) => applyCombining(t, COMBINING_CROSS_X),
    a11yRisk: "caution",
    a11yNote: "Adds U+033D combining X above each character.",
  },
  {
    id: "arrow-above",
    name: "Vector Arrow",
    category: "Marks",
    preview: "A⃗a⃗",
    transform: (t) => applyCombining(t, COMBINING_ARROW_ABOVE),
    a11yRisk: "caution",
    a11yNote: "Adds U+20D7 combining right arrow above each glyph.",
  },
  {
    id: "asterisk-below",
    name: "Asterisk Base",
    category: "Marks",
    preview: "A͙a͙",
    transform: (t) => applyCombining(t, COMBINING_ASTERISK_BELOW),
    a11yRisk: "caution",
    a11yNote: "Adds U+0359 combining asterisk below each character.",
  },
];

export interface FontStyle {
  id: string;
  name: string;
  category: string;
  preview: string;
  a11yRisk: A11yRisk;
  a11yNote: string;
  convert: (text: string) => string;
}

function buildStyleConverter(def: FontStyleDef): (text: string) => string {
  if (def.transform) return def.transform;
  const map = new Map<string, string>();
  if (def.uppercase) {
    const chars = [...def.uppercase];
    [...UPPER].forEach((c, i) => {
      if (chars[i]) map.set(c, chars[i]);
    });
  }
  if (def.lowercase) {
    const chars = [...def.lowercase];
    [...LOWER].forEach((c, i) => {
      if (chars[i]) map.set(c, chars[i]);
    });
  }
  if (def.digits) {
    const chars = [...def.digits];
    [...DIGITS].forEach((c, i) => {
      if (chars[i]) map.set(c, chars[i]);
    });
  }
  return (text: string) => [...text].map((c) => map.get(c) ?? c).join("");
}

export const FONT_STYLES: FontStyle[] = RAW_FONTS.map((def) => ({
  id: def.id,
  name: def.name,
  category: def.category,
  preview: def.preview,
  a11yRisk: def.a11yRisk,
  a11yNote: def.a11yNote,
  convert: buildStyleConverter(def),
}));

export const CATEGORIES = Array.from(new Set(FONT_STYLES.map((f) => f.category)));

// Keep unused helper reference clean
void mapChars;

/* ─── Decorations & Combining-Mark Studio ────────────────────────────────── */
export type DecorationMark = "none" | "underline" | "double-underline" | "strike" | "overline";

export const DECORATION_MARKS: { id: DecorationMark; label: string; mark: string }[] = [
  { id: "none", label: "None", mark: "" },
  { id: "underline", label: "U̲n̲d̲e̲r̲", mark: COMBINING_UNDERLINE },
  { id: "double-underline", label: "D̳b̳l̳", mark: COMBINING_DOUBLE_UNDERLINE },
  { id: "strike", label: "S̶t̶r̶i̶k̶e̶", mark: COMBINING_STRIKE },
  { id: "overline", label: "O̅v̅e̅r̅", mark: COMBINING_OVERLINE },
];

export interface BorderFrame {
  id: string;
  label: string;
  prefix: string;
  suffix: string;
}

export const BORDER_FRAMES: BorderFrame[] = [
  { id: "none", label: "None", prefix: "", suffix: "" },
  { id: "sparkles", label: "Sparkles", prefix: "✨ ", suffix: " ✨" },
  { id: "stars", label: "Stars", prefix: "★·.·´¯`·.·★ ", suffix: " ★·.·´¯`·.·★" },
  { id: "brackets", label: "Brackets", prefix: "「 ", suffix: " 」" },
  { id: "waves", label: "Waves", prefix: "˜”*°•. ", suffix: " .•°*”˜" },
  { id: "hearts", label: "Hearts", prefix: "♡ ", suffix: " ♡" },
  { id: "arrows", label: "Arrows", prefix: "»——• ", suffix: " •——«" },
  { id: "code", label: "Comment", prefix: "/* ", suffix: " */" },
  { id: "minimal", label: "Line", prefix: "── ", suffix: " ──" },
];

const ZALGO_UP = ["\u0300", "\u0301", "\u0302", "\u0303", "\u0304", "\u0307", "\u0308", "\u030B", "\u030C", "\u0311"];
const ZALGO_MID = ["\u0334", "\u0335", "\u0336", "\u0337", "\u0338"];
const ZALGO_DOWN = ["\u0316", "\u0317", "\u0318", "\u0319", "\u031C", "\u0323", "\u0324", "\u0325", "\u032E", "\u0332"];

/** Deterministic Zalgo mark generator (pure function — safe inside React useMemo). */
function applyZalgo(text: string, intensity: number): string {
  if (intensity <= 0) return text;
  const chars = [...text];
  return chars
    .map((ch, idx) => {
      if (ch === " " || ch === "\n" || ch === "\t") return ch;
      const seedBase = (ch.codePointAt(0) ?? 0) * 31 + idx * 17;
      let out = ch;
      const upCount = Math.ceil(intensity * 0.75);
      const downCount = Math.ceil(intensity * 0.75);
      const midCount = intensity >= 3 ? 1 : 0;
      for (let i = 0; i < upCount; i++) {
        out += ZALGO_UP[(seedBase + i * 7) % ZALGO_UP.length];
      }
      for (let i = 0; i < midCount; i++) {
        out += ZALGO_MID[(seedBase + i * 11) % ZALGO_MID.length];
      }
      for (let i = 0; i < downCount; i++) {
        out += ZALGO_DOWN[(seedBase + i * 13) % ZALGO_DOWN.length];
      }
      return out;
    })
    .join("");
}

export function applyDecorations(
  text: string,
  markId: DecorationMark,
  zalgoIntensity: number,
  frameId: string
): string {
  if (!text) return "";
  let out = text;
  const markObj = DECORATION_MARKS.find((m) => m.id === markId);
  if (markObj && markObj.mark) {
    out = applyCombining(out, markObj.mark);
  }
  if (zalgoIntensity > 0) {
    out = applyZalgo(out, zalgoIntensity);
  }
  const frameObj = BORDER_FRAMES.find((f) => f.id === frameId);
  if (frameObj && (frameObj.prefix || frameObj.suffix)) {
    out = `${frameObj.prefix}${out}${frameObj.suffix}`;
  }
  return out;
}

/* ─── Codepoint Breakdown Helper ─────────────────────────────────────────── */
export interface CodepointInfo {
  glyph: string;
  hex: string;
  isAscii: boolean;
  isCombining: boolean;
}

export function inspectCodepoints(text: string, maxItems = 24): {
  items: CodepointInfo[];
  total: number;
  nonAsciiCount: number;
} {
  const chars = [...text];
  let nonAsciiCount = 0;
  for (const ch of chars) {
    if ((ch.codePointAt(0) ?? 0) > 0x7f) nonAsciiCount++;
  }
  const items: CodepointInfo[] = chars.slice(0, maxItems).map((ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    const isCombining =
      (cp >= 0x0300 && cp <= 0x036f) ||
      (cp >= 0x1ab0 && cp <= 0x1aff) ||
      (cp >= 0x20d0 && cp <= 0x20ff);
    return {
      glyph: isCombining ? `◌${ch}` : ch,
      hex: `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`,
      isAscii: cp <= 0x7f,
      isCombining,
    };
  });
  return { items, total: chars.length, nonAsciiCount };
}

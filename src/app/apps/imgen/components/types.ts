export interface ImageEntry {
  id: string;
  url: string;
  prompt: string;
  fullPrompt: string;
  negativePrompt?: string;
  style: string;
  styleValue?: string;
  model: string;
  modelValue?: string;
  seed: number;
  w: number;
  h: number;
  loading: boolean;
  error: boolean;
  timestamp: number;
}

export interface StyleOption {
  label: string;
  shortLabel: string;
  value: string;
  emoji: string;
  group: string;
}

export const SHAPES = [
  { id: "long", label: "Long", ratio: "9:16", w: 768, h: 1344, cls: "af-long" },
  { id: "portrait", label: "Portrait", ratio: "2:3", w: 768, h: 1152, cls: "af-portrait" },
  { id: "square", label: "Square", ratio: "1:1", w: 1024, h: 1024, cls: "af-square" },
  { id: "landscape", label: "Landscape", ratio: "3:2", w: 1152, h: 768, cls: "af-landscape" },
  { id: "wide", label: "Wide", ratio: "16:9", w: 1344, h: 768, cls: "af-wide" },
];

export const MODEL_OPTIONS = [
  { value: "flux", label: "Flux (Best Quality)" },
  { value: "flux-realism", label: "Flux Realism" },
  { value: "flux-anime", label: "Flux Anime" },
  { value: "flux-3d", label: "Flux 3D" },
  { value: "turbo", label: "Turbo (Ultra Fast)" },
];

export const STYLE_QUICK_PICKS: Array<{
  label: string;
  emoji: string;
  value: string;
  gradient: string;
}> = [
  {
    label: "Raw",
    emoji: "🎯",
    value: "",
    gradient: "linear-gradient(135deg, #64748b, #334155)",
  },
  {
    label: "Anime",
    emoji: "🌸",
    value:
      "anime style, detailed anime art, vibrant colors, makoto shinkai aesthetic",
    gradient: "linear-gradient(135deg, #ec4899, #8b5cf6)",
  },
  {
    label: "Ghibli",
    emoji: "🍃",
    value:
      "studio ghibli style, whimsical, soft hand-painted colors, detailed lush background, hayao miyazaki",
    gradient: "linear-gradient(135deg, #10b981, #06b6d4)",
  },
  {
    label: "Photo 8K",
    emoji: "📸",
    value:
      "photorealistic, 8k professional photography, high-end DSLR, 85mm lens, f/1.4 aperture, natural lighting",
    gradient: "linear-gradient(135deg, #0ea5e9, #1e40af)",
  },
  {
    label: "Cyberpunk",
    emoji: "🌃",
    value:
      "cyberpunk style, neon glow, wet asphalt reflections, futuristic city, blade runner aesthetic",
    gradient: "linear-gradient(135deg, #d946ef, #06b6d4)",
  },
  {
    label: "Oil Paint",
    emoji: "🎨",
    value:
      "oil painting style, rich impasto textured brushstrokes, classical oil on canvas",
    gradient: "linear-gradient(135deg, #f59e0b, #b45309)",
  },
  {
    label: "3D Diorama",
    emoji: "🧊",
    value:
      "isometric 3D style, clean geometry, miniature diorama, octane render, soft ambient shadows",
    gradient: "linear-gradient(135deg, #6366f1, #a855f7)",
  },
  {
    label: "Watercolor",
    emoji: "💧",
    value:
      "watercolor painting, soft washes, delicate bleeding colors, ethereal paper texture",
    gradient: "linear-gradient(135deg, #38bdf8, #f472b6)",
  },
];

export const STYLE_LABEL_TO_VALUE: Record<string, string> = {
  "None (Raw Prompt Only)": "",
  None: "",
  "Anime (Makoto Shinkai)":
    "anime style, detailed anime art, vibrant colors, makoto shinkai aesthetic",
  "Chibi (Kawaii)":
    "chibi style, cute chibi character, kawaii, vibrant pastel colors",
  "Manga (Monochrome Ink)":
    "manga style, black and white manga, ink drawing, cross-hatching, screentone",
  "90s Retro Anime (Cel Shaded)":
    "90s anime style, retro anime, cel shading, VHS aesthetic, vintage anime screencap",
  "Studio Ghibli (Hand-Painted)":
    "studio ghibli style, whimsical, soft hand-painted colors, detailed lush background, hayao miyazaki",
  "Oil Painting (Classical)":
    "oil painting style, rich impasto textured brushstrokes, classical oil on canvas",
  "Watercolor (Ethereal)":
    "watercolor painting, soft washes, delicate bleeding colors, ethereal paper texture",
  "Digital Art (Modern)":
    "digital art, highly detailed, sharp rendering, vibrant lighting, masterpiece illustration",
  "Concept Art (Production)":
    "concept art, professional production art, cinematic, atmospheric, trending on ArtStation",
  "Pixel Art (16-Bit)":
    "pixel art, retro 16-bit arcade game style, clean pixel grid, nostalgic palette",
  "Photorealistic (DSLR 8K)":
    "photorealistic, 8k professional photography, high-end DSLR, 85mm lens, f/1.4 aperture, natural lighting",
  "Cinematic Film (35mm)":
    "cinematic photography, 35mm film stock, anamorphic lens, dramatic chiaroscuro, film grain",
  "Studio Portrait Photo":
    "portrait photography, studio lighting, soft rim light, sharp focus, 85mm portraiture",
  "Dark Fantasy (Gothic)":
    "dark fantasy art, gothic, moody volumetric fog, eldritch ambiance, dark souls aesthetic",
  "Cyberpunk (Neon)":
    "cyberpunk style, neon glow, wet asphalt reflections, futuristic city, blade runner aesthetic",
  "Steampunk (Victorian)":
    "steampunk aesthetic, polished brass gears, copper steam pipes, Victorian industrial design",
  "Sci-Fi (Space Opera)":
    "space opera sci-fi art, cosmic nebula, futuristic starships, vast celestial scale",
  "Isometric 3D Diorama":
    "isometric 3D style, clean geometry, miniature diorama, octane render, soft ambient shadows",
  "Line Art (Minimalist)":
    "clean minimalist line art, vector illustration, precise outlines, monochrome simplicity",
  "Comic Book (Graphic Ink)":
    "comic book style, bold inked outlines, halftone dot pattern, dynamic superhero action",
};

export const MODEL_LABEL_TO_VALUE: Record<string, string> = Object.fromEntries(
  MODEL_OPTIONS.map((m) => [m.label, m.value])
);

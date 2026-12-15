import type { Metadata } from "next";
import {
  absoluteUrl,
  canonicalUrl,
  DEFAULT_ROBOTS,
  SITE_NAME,
} from "@/lib/seo";

export type AppSeoSlug =
  | "2048"
  | "ai-chatbot"
  | "base64"
  | "celestia"
  | "chess"
  | "earth-explorer"
  | "feynman-diagram"
  | "font-generator"
  | "fractal-explorer"
  | "graphing-calculator"
  | "hisab-jummal"
  | "image-editor"
  | "imgen"
  | "markdown-studio"
  | "markdown-studio/editor"
  | "media-tools"
  | "particle-physics"
  | "pdf-tools"
  | "periodic-table"
  | "plagiarism"
  | "qr-generator"
  | "sequences"
  | "stellarium"
  | "unicode"
  | "universe-sandbox"
  | "website-builder"
  | "website-builder/editor"
  | "wetex"
  | "wetex/editor";

export type SchemaAppCategory =
  | "EducationalApplication"
  | "UtilitiesApplication"
  | "DeveloperApplication"
  | "DesignApplication"
  | "MultimediaApplication"
  | "GameApplication";

export interface AppSeoEntry {
  slug: AppSeoSlug;
  path: string;
  name: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  applicationCategory: SchemaAppCategory;
  applicationSubCategory: string;
  category: string;
  classification: string;
  keywords: string[];
  featureList: string[];
  browserRequirements: string;
  inLanguage?: string[];
  extraSchemaTypes?: string[];
  isEditorSubroute?: boolean;
  parentAppName?: string;
  parentAppPath?: string;
  externalCreator?: {
    name: string;
    url: string;
  };
}

const DEFAULT_BROWSER_REQUIREMENTS =
  "Requires a modern HTML5 and JavaScript-enabled web browser.";
const WEBGL_BROWSER_REQUIREMENTS =
  "Requires a modern web browser with WebGL / WebGL2 and JavaScript enabled.";

export const APP_SEO_CATALOG: Record<AppSeoSlug, AppSeoEntry> = {
  "2048": {
    slug: "2048",
    path: "/apps/2048",
    name: "2048 Studio",
    title: "2048 Studio — Astro-Celestial Puzzle & Expectimax AI",
    description:
      "Play 2048 online for free with 3×3 to 6×6 boards, Classic, Fibonacci, Zen, and Singularity modes, seeded Daily Challenges, Expectimax AI hints, and 5 celestial themes.",
    image: "/images/apps_backgrounds/2048.jfif",
    imageAlt: "2048 Studio — Astro-Celestial Number Puzzle",
    applicationCategory: "GameApplication",
    applicationSubCategory: "Number & Logic Puzzle Game",
    category: "Games & Puzzles",
    classification: "Online Logic Puzzle Game",
    extraSchemaTypes: ["VideoGame"],
    keywords: [
      "2048",
      "play 2048 online",
      "free 2048 game",
      "fibonacci 2048",
      "2048 AI solver",
      "expectimax 2048",
      "daily 2048 challenge",
      "6x6 2048",
      "browser puzzle game",
      "number tile game",
    ],
    featureList: [
      "3×3, 4×4, 5×5, and 6×6 board sizes",
      "Classic, Fibonacci, Zen, and Singularity variants",
      "Deterministic Daily Challenge seed",
      "Expectimax AI coach hints and auto-play",
      "Undo, Swap, and Smash tactical power-ups",
      "Five themes with Web Audio harmonic synthesis",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "ai-chatbot": {
    slug: "ai-chatbot",
    path: "/apps/ai-chatbot",
    name: "AI Chatbot",
    title: "Free Multi-Model AI Chatbot — 20+ LLMs, Vision & Coding",
    description:
      "Free browser AI chatbot supporting 20+ LLMs for reasoning, coding, and writing, plus vision models for image understanding and AI image generation.",
    image: "/images/apps_backgrounds/ai-chatbot.jfif",
    imageAlt: "Multi-Model AI Chatbot Interface",
    applicationCategory: "UtilitiesApplication",
    applicationSubCategory: "Conversational AI & LLM Workspace",
    category: "Artificial Intelligence",
    classification: "Multi-Model AI Chat Assistant",
    keywords: [
      "free AI chatbot",
      "multi-model AI chat",
      "online LLM chat",
      "AI coding assistant",
      "OpenRouter chatbot",
      "vision AI chat",
      "GPT Llama Gemma chat",
      "browser AI assistant",
      "AI math and physics helper",
      "free AI chat without login",
    ],
    featureList: [
      "Access 20+ large language models for reasoning and coding",
      "Multimodal vision image understanding",
      "Integrated AI image generation via Pixazo",
      "Markdown and KaTeX equation rendering in responses",
      "Local conversation history and chat export",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  base64: {
    slug: "base64",
    path: "/apps/base64",
    name: "Multimedia Base64 Converter",
    title: "Online Multimedia Base64 Encoder & Decoder",
    description:
      "Free client-side Base64 encoder and decoder for images, audio, video, files, and text. Preview decoded media and generate data URLs privately in your browser.",
    image: "/images/apps_backgrounds/base64.jfif",
    imageAlt: "Multimedia Base64 Converter",
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: "Encoding & Data Conversion Utility",
    category: "Developer Utilities",
    classification: "Base64 Encoder and Decoder",
    keywords: [
      "base64 encoder",
      "base64 decoder",
      "image to base64",
      "base64 to image",
      "audio to base64",
      "video to base64",
      "data URL generator",
      "online base64 converter",
      "client-side base64 tool",
      "file to base64",
    ],
    featureList: [
      "Encode images, audio, video, text, and binary files to Base64",
      "Decode Base64 data URLs and raw Base64 with manual MIME selection",
      "Instant in-browser preview for decoded images, audio, and video",
      "Drag-and-drop file workflow with one-click copy and download",
      "100% client-side processing with zero file uploads",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  celestia: {
    slug: "celestia",
    path: "/apps/celestia",
    name: "Celestia 3D Space Simulation",
    title: "Celestia — Real-Time 3D Space Simulation",
    description:
      "Explore planets, moons, stars, nebulae, and galaxies in real-time 3D right in your browser with Celestia, the open-source space simulation.",
    image: "/images/apps_backgrounds/celestia.jfif",
    imageAlt: "Celestia 3D Space Simulation",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Astronomy & 3D Universe Simulation",
    category: "Astronomy & Space",
    classification: "3D Space Simulator",
    keywords: [
      "Celestia web",
      "3D space simulation",
      "online solar system explorer",
      "virtual universe simulator",
      "astronomy web app",
      "interactive planetarium",
      "explore stars and galaxies 3D",
      "open source space simulator",
      "browser astronomy tool",
      "solar system 3D",
    ],
    featureList: [
      "Real-time 3D flight across the solar system and deep space",
      "Accurate orbital positions for planets, moons, asteroids, and spacecraft",
      "Time-acceleration and spacecraft camera controls",
      "Catalog of stars, exoplanets, and galaxies",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
    externalCreator: {
      name: "Celestia Development Team",
      url: "https://celestiaproject.space/",
    },
  },
  chess: {
    slug: "chess",
    path: "/apps/chess",
    name: "Celestial Chess",
    title: "Celestial Chess — Free 3D & 2D Online Chess Game",
    description:
      "Play chess online for free in sculpted 3D or crisp 2D with four celestial themes, AI opponent, tactical hints, move replay, chess clocks, and PGN export.",
    image: "/images/apps_backgrounds/chess.jfif",
    imageAlt: "Celestial Chess 3D and 2D Board",
    applicationCategory: "GameApplication",
    applicationSubCategory: "Strategy & Board Game",
    category: "Games & Strategy",
    classification: "Online 3D and 2D Chess Game",
    extraSchemaTypes: ["VideoGame"],
    keywords: [
      "play chess online",
      "3D chess game",
      "free browser chess",
      "celestial chess",
      "chess AI opponent",
      "chess PGN export",
      "2D and 3D chess",
      "chess clocks",
      "chess tactical hints",
      "online board game",
    ],
    featureList: [
      "Switch seamlessly between sculpted 3D Staunton pieces and 2D board",
      "Built-in chess AI with tactical move hints",
      "Full chess rules including castling, en passant, and promotion",
      "Configurable chess clocks, move history replay, and PGN export",
      "Four handcrafted visual themes with Web Audio soundscape",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
  },
  "earth-explorer": {
    slug: "earth-explorer",
    path: "/apps/earth-explorer",
    name: "Earth Explorer",
    title: "Earth Explorer — Interactive 3D Satellite Globe",
    description:
      "Explore Earth in 3D right in your browser with satellite imagery, location search, fly-to camera animations, day/night lighting, and OpenStreetMap layers.",
    image: "/images/apps_backgrounds/earth-explorer.jfif",
    imageAlt: "Earth Explorer 3D Satellite Globe",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "3D GIS & Virtual Globe",
    category: "Geography & Earth Science",
    classification: "Interactive 3D Virtual Globe",
    keywords: [
      "3D globe online",
      "earth explorer",
      "Google Earth web alternative",
      "CesiumJS globe",
      "interactive satellite map",
      "OpenStreetMap 3D",
      "browser virtual globe",
      "day night terminator globe",
      "geography explorer",
      "fly-to world map",
    ],
    featureList: [
      "Interactive CesiumJS 3D globe with satellite and map layers",
      "Global location search and smooth fly-to camera transitions",
      "Real-time solar day/night lighting and atmosphere rendering",
      "Bookmarked world landmarks and coordinate inspection",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
  },
  "feynman-diagram": {
    slug: "feynman-diagram",
    path: "/apps/feynman-diagram",
    name: "Feynman Diagram Generator",
    title: "Feynman Diagram Generator & TikZ-Feynman LaTeX Studio",
    description:
      "Free online Feynman diagram editor for particle physics. Build QED, QCD, and Electroweak diagrams with Standard Model presets and export TikZ-Feynman LaTeX, SVG, or PNG.",
    image: "/images/apps_backgrounds/feynman-diagram.jfif",
    imageAlt: "Feynman Diagram Visualizer and LaTeX Studio",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Quantum Field Theory & Physics Diagramming",
    category: "Theoretical Physics & LaTeX",
    classification: "Feynman Diagram Editor",
    keywords: [
      "Feynman diagram generator",
      "online Feynman diagram maker",
      "TikZ-Feynman editor",
      "Feynman diagram LaTeX export",
      "QED QCD diagram tool",
      "particle physics diagram editor",
      "SVG Feynman diagram",
      "Standard Model scattering diagram",
      "quantum field theory tool",
      "physics paper figures",
    ],
    featureList: [
      "Interactive canvas for fermions, photons, gluons, and W/Z/Higgs bosons",
      "Standard Model QED, QCD, and Electroweak diagram presets",
      "Customizable vertex labels, momenta arrows, and propagator bend controls",
      "One-click export to TikZ-Feynman LaTeX code, SVG, and PNG",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "font-generator": {
    slug: "font-generator",
    path: "/apps/font-generator",
    name: "Unicode Font Generator",
    title: "Unicode Font Generator — Copy & Paste Fancy Text Styles",
    description:
      "Transform plain text into 17+ Unicode font styles including bold, italic, script, fraktur, monospace, and double-struck. Copy and paste anywhere online.",
    image: "/images/apps_backgrounds/font-generator.jfif",
    imageAlt: "Unicode Font Generator Styles",
    applicationCategory: "UtilitiesApplication",
    applicationSubCategory: "Typography & Unicode Text Formatter",
    category: "Text & Typography Utilities",
    classification: "Unicode Text Style Converter",
    keywords: [
      "Unicode font generator",
      "fancy text generator",
      "copy paste fonts",
      "bold italic text generator",
      "fraktur text generator",
      "double-struck math font",
      "cursive Unicode text",
      "Discord Instagram bio fonts",
      "stylish text converter",
      "Unicode math alphabets",
    ],
    featureList: [
      "17+ instant Unicode typography transformations",
      "Bold, italic, script, fraktur, monospace, circled, and blackboard styles",
      "One-click copy for social media bios, Discord, WhatsApp, and notes",
      "100% browser-based instant conversion",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "fractal-explorer": {
    slug: "fractal-explorer",
    path: "/apps/fractal-explorer",
    name: "Fractal Explorer",
    title: "Fractal Explorer — WebGL2 GPU Deep-Zoom Observatory",
    description:
      "Explore 10 complex fractals including Mandelbrot, Julia, Burning Ship, Newton, and Magnet I with WebGL2 GPU + DS64 deep zoom, 3D lighting, Lyapunov probes, and 4K export.",
    image: "/images/apps_backgrounds/fractal-explorer.jfif",
    imageAlt: "Fractal Explorer WebGL2 GPU Deep Zoom",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Complex Dynamics & Mathematical Visualization",
    category: "Mathematics & GPU Graphics",
    classification: "WebGL2 Fractal Visualizer",
    keywords: [
      "fractal explorer",
      "online Mandelbrot zoom",
      "WebGL2 fractal generator",
      "Julia set explorer",
      "Burning Ship fractal",
      "Newton basin fractal",
      "deep zoom Mandelbrot",
      "Lyapunov exponent fractal",
      "3D Blinn-Phong fractal",
      "complex dynamics visualizer",
    ],
    featureList: [
      "10 complex fractal families: Mandelbrot, Burning Ship, Tricorn, Celtic, Buffalo, Phoenix, Newton, Nova, Magnet I, Logistic",
      "WebGL2 F32 + DS64 double-single deep zoom and multi-core Float64 workers",
      "Live 50/50 split Mandelbrot–Julia coupling",
      "Orbit Probe with Lyapunov exponent analysis and 3D Blinn-Phong shading",
      "WebM animation recording and 4K PNG/WebP export",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
  },
  "graphing-calculator": {
    slug: "graphing-calculator",
    path: "/apps/graphing-calculator",
    name: "Graphing Calculator",
    title: "Online Graphing Calculator — Functions, Implicit Curves & Sliders",
    description:
      "Free Desmos-grade online graphing calculator for plotting explicit functions, implicit curves, inequalities, polar/parametric expressions, and interactive sliders.",
    image: "/images/apps_backgrounds/graphing-calculator.jfif",
    imageAlt: "Online Graphing Calculator",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Mathematics & Function Plotting",
    category: "Mathematics & Education",
    classification: "Interactive Graphing Calculator",
    keywords: [
      "online graphing calculator",
      "Desmos alternative",
      "implicit equation plotter",
      "function grapher",
      "inequality graphing calculator",
      "interactive math sliders",
      "calculus curve plotter",
      "free graphing tool",
      "math equation visualizer",
      "browser graphing calculator",
    ],
    featureList: [
      "Full-viewport interactive HiDPI graphing studio with Cartesian & Polar grids",
      "Explicit, implicit, polar, parametric, domain-restricted, and 2D inequality plotting",
      "Live KaTeX math typesetting, numerical derivatives f'(x), definite integrals, and series",
      "Data tables with Linear/Polynomial/Exponential/Power/Log regression (R²) and 4K PNG/SVG export",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "hisab-jummal": {
    slug: "hisab-jummal",
    path: "/apps/hisab-jummal",
    name: "Hisab Al-Jummal (حساب الجُمَّل)",
    title: "حساب الجُمَّل — Arabic Abjad Calculator & Gematria Analyzer",
    description:
      "حاسبة حساب الجُمَّل للكلمات والجمل العربية وفق الترتيبين المشرقي والمغربي، مع الجُمَّل الكبير والصغير واللفظي والجذور الرقمية ومساعد التأريخ الشعري.",
    image: "/images/apps_backgrounds/hisab-jummal.jfif",
    imageAlt: "Hisab Al-Jummal Arabic Abjad Calculator",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Arabic Numerology, Abjad & Chronogram Analysis",
    category: "Arabic Linguistics & Mathematics",
    classification: "Abjad Numerals & Gematria Calculator",
    inLanguage: ["ar", "en"],
    keywords: [
      "حساب الجمل",
      "حاسبة حساب الجمل",
      "Hisab al-Jummal",
      "Abjad calculator",
      "Arabic gematria calculator",
      "أبجد هوز",
      "التأريخ الشعري",
      "الجمل الكبير والصغير",
      "حساب الكلمات العربية",
      "الترتيب المشرقي والمغربي",
      "بسط الحروف",
    ],
    featureList: [
      "حساب الجُمَّل الكبير والصغير واللفظي وفق الترتيبين المشرقي والمغربي",
      "تحليل تفصيلي لكل حرف وكلمة مع الجذر الرقمي",
      "مساعد التأريخ الشعري وحساب الأبيات",
      "دليل تاريخي شامل لنشأة وتطبيقات حساب الجُمَّل",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "image-editor": {
    slug: "image-editor",
    path: "/apps/image-editor",
    name: "Image Editor",
    title: "Free Online Image Editor — Crop, Filters, Layers & Export",
    description:
      "Browser-based photo and image editor with crop, resize, rotate, 12 filters, 10 color adjustments, drawing tools, text overlays, and local PNG/JPEG/WebP export.",
    image: "/images/apps_backgrounds/image-editor.jfif",
    imageAlt: "Browser-Based Image and Photo Editor",
    applicationCategory: "MultimediaApplication",
    applicationSubCategory: "Raster Image & Photo Editing",
    category: "Design & Photography",
    classification: "Client-Side Image Editor",
    keywords: [
      "online image editor",
      "free browser photo editor",
      "crop and resize image online",
      "photo filters online",
      "client-side image editor",
      "no upload photo editor",
      "add text to image",
      "PNG JPEG WebP converter",
      "brightness contrast image tool",
      "draw on photo online",
    ],
    featureList: [
      "Crop, resize, rotate, and flip images directly in the browser",
      "12 visual filters and 10 precision color/tone adjustment sliders",
      "Freehand drawing brush, shapes, and customizable text overlays",
      "Private local export to PNG, JPEG, and WebP without server uploads",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  imgen: {
    slug: "imgen",
    path: "/apps/imgen",
    name: "ArtForge AI Image Generator",
    title: "ArtForge AI — Free Text-to-Image Generator",
    description:
      "Generate AI artwork from text prompts for free with 25+ styles including anime, photorealistic, and fantasy, custom aspect ratios, seeds, and Flux/Pollinations models.",
    image: "/images/apps_backgrounds/imgen.jfif",
    imageAlt: "ArtForge AI Text-to-Image Generator",
    applicationCategory: "DesignApplication",
    applicationSubCategory: "AI Text-to-Image Synthesis",
    category: "Artificial Intelligence & Art",
    classification: "AI Image Generator",
    keywords: [
      "free AI image generator",
      "text to image AI",
      "ArtForge AI",
      "Pollinations AI generator",
      "Flux image generator free",
      "AI art generator no signup",
      "anime AI art generator",
      "AI illustration tool",
      "prompt to image online",
      "browser AI image studio",
    ],
    featureList: [
      "Text-to-image generation powered by Flux and Pollinations models",
      "25+ curated artistic, anime, fantasy, and photographic styles",
      "Custom aspect ratios, negative prompts, and deterministic seeds",
      "Instant gallery preview and one-click high-resolution download",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "markdown-studio": {
    slug: "markdown-studio",
    path: "/apps/markdown-studio",
    name: "Markdown Studio",
    title: "Markdown Studio — Online Markdown IDE, KaTeX, Mermaid & Slides",
    description:
      "Write, lint, and preview multi-file Markdown online with live GFM rendering, KaTeX math, Mermaid diagrams, Chart SVGs, slide deck mode, and PDF/HTML/ZIP export.",
    image: "/images/apps_backgrounds/markdown-studio.jfif",
    imageAlt: "Markdown Studio IDE and Preview Suite",
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: "Markdown Editor & Technical Publishing",
    category: "Writing & Developer Tools",
    classification: "Online Markdown IDE",
    keywords: [
      "online markdown editor",
      "markdown studio",
      "live GFM markdown preview",
      "markdown with KaTeX math",
      "markdown Mermaid diagrams",
      "markdown slide deck maker",
      "markdown linter online",
      "markdown to PDF HTML",
      "multi-file markdown IDE",
      "HTML to markdown converter",
    ],
    featureList: [
      "Multi-file Markdown workspace with instant split GFM preview",
      "Built-in KaTeX math, Mermaid flowcharts, and inline chart SVGs",
      "13 Obsidian-style callouts and interactive task checklists",
      "Slide deck presentation mode, visual table/diagram builders, and linter",
      "Export cleanly to PDF, standalone HTML, and ZIP",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "markdown-studio/editor": {
    slug: "markdown-studio/editor",
    path: "/apps/markdown-studio/editor",
    name: "Markdown Studio Focus Editor",
    title: "Markdown Studio — Distraction-Free Focus Editor",
    description:
      "Launch the full-screen Markdown Studio IDE with live GFM preview, KaTeX equations, Mermaid diagrams, presentation slides, linting, and PDF/HTML/ZIP export.",
    image: "/images/apps_backgrounds/markdown-studio.jfif",
    imageAlt: "Markdown Studio Focus Editor",
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: "Markdown Editor & Technical Publishing",
    category: "Writing & Developer Tools",
    classification: "Online Markdown IDE",
    isEditorSubroute: true,
    parentAppName: "Markdown Studio",
    parentAppPath: "/apps/markdown-studio",
    keywords: [
      "markdown focus editor",
      "full screen markdown IDE",
      "markdown live preview",
      "katex mermaid markdown",
      "markdown presentation slides",
      "export markdown to PDF",
    ],
    featureList: [
      "Distraction-free full-viewport Markdown IDE",
      "Real-time GFM, KaTeX, Mermaid, and Chart SVG rendering",
      "Slide deck mode and visual markdown wizards",
      "PDF, HTML, and ZIP export",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "media-tools": {
    slug: "media-tools",
    path: "/apps/media-tools",
    name: "MediaForge — All-in-One Media Tools",
    title: "MediaForge — 108-Tool Online Video, Audio, Image & GIF Studio",
    description:
      "108-tool private browser multimedia studio: timeline video editor, screen & webcam recorders, 20+ video effects & LUTs, chroma key, audio EQ/8D/stem splitter, layered image editor, background & watermark remover, GIF optimizer, and media inspector with zero uploads.",
    image: "/images/apps_backgrounds/media-tools.jfif",
    imageAlt: "MediaForge All-in-One Multimedia Manipulation Studio",
    applicationCategory: "MultimediaApplication",
    applicationSubCategory: "Video, Audio, Image & GIF Manipulation Studio",
    category: "Multimedia & Creative Production",
    classification: "All-in-One Multimedia Toolkit",
    keywords: [
      "online video editor",
      "all in one media tools",
      "browser video converter",
      "screen recorder with webcam",
      "chroma key green screen online",
      "video LUTs and effects",
      "audio equalizer 8D stem splitter",
      "image background remover",
      "animated GIF maker and optimizer",
      "client-side ffmpeg studio",
    ],
    featureList: [
      "Video Studio: timeline editor, webcam & screen+webcam recorder, trim, split, merge, crop, resize, speed ramp, stabilize, compress & format conversion",
      "Video Effects: 3D .cube LUTs, color grading, chroma key, PiP, split-screen, transitions, VHS/CRT, glitch, privacy blur, Ken Burns & kaleidoscope",
      "Audio Studio: voice recorder, waveform trim/split/merge, pitch & speed, 10-band EQ, 8D audio, noise reduction, vocal/stem splitter, visualizer & speech-to-text",
      "Image Studio: multi-layer canvas editor, smart background & magic object eraser, curves, halftone/oil/sketch, mockups, collage/grid splitter, EXIF stripper & batch processor",
      "GIF & Utilities: video/images to GIF, GIF resize/compress/reverse/split, binary codec/EXIF inspector, QR & gradient studio, batch renamer & sprite sheet studio",
      "100% private client-side WebAudio, Canvas2D & lazy single-threaded FFmpeg.wasm processing",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "particle-physics": {
    slug: "particle-physics",
    path: "/apps/particle-physics",
    name: "Particle Physics Visualizer",
    title: "Particle Physics Visualizer — Standard Model, SUSY & 3D Quantum Chamber",
    description:
      "Explore quarks, leptons, gauge bosons, Higgs, hadrons, and SUSY partners in an interactive 3D Quantum Chamber, force-coupling matrix, and logarithmic mass spectrum.",
    image: "/images/apps_backgrounds/particle-physics.jfif",
    imageAlt: "Particle Physics Standard Model Visualizer",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "High-Energy Physics & Standard Model Education",
    category: "Physics & Science",
    classification: "Interactive Particle Physics Explorer",
    keywords: [
      "particle physics visualizer",
      "interactive Standard Model",
      "quarks leptons bosons chart",
      "3D particle physics",
      "QCD hadron confinement",
      "supersymmetry particles",
      "particle mass spectrum",
      "gauge bosons explorer",
      "physics education web app",
      "fundamental particles table",
    ],
    featureList: [
      "Interactive 3D Quantum Chamber for 49 Standard Model, hadron, and SUSY particles",
      "Search, filter, and sort by mass, charge, spin, and family",
      "Force-coupling Standard Model interaction matrix",
      "QCD hadron confinement visualizer and logarithmic mass scale",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
  },
  "pdf-tools": {
    slug: "pdf-tools",
    path: "/apps/pdf-tools",
    name: "PDF & Image Toolkit",
    title: "Free 30-Tool Online PDF Suite — Merge, Split, OCR, Edit, Sign & Convert",
    description:
      "Private 30-tool browser-based PDF suite to merge, split, organize, scan, compress, repair, OCR, convert Word/PowerPoint/Excel/HTML/JPG, edit, build forms, protect, unlock, sign, redact, and compare PDFs with zero uploads.",
    image: "/images/apps_backgrounds/pdf-tools.jfif",
    imageAlt: "Browser-Based 30-Tool PDF and Image Toolkit",
    applicationCategory: "UtilitiesApplication",
    applicationSubCategory: "PDF Manipulation & Document Conversion",
    category: "Document & PDF Utilities",
    classification: "Client-Side PDF Toolkit",
    keywords: [
      "free PDF tools online",
      "merge PDF in browser",
      "split and organize PDF",
      "compress and repair PDF",
      "OCR PDF browser",
      "Word PowerPoint Excel HTML to PDF",
      "PDF to Word PowerPoint Excel PDF/A",
      "edit rotate watermark crop PDF",
      "PDF forms sign redact compare",
      "protect unlock AES-256 PDF",
    ],
    featureList: [
      "Organize PDF: Merge, Split, Remove, Extract, Organize & Scan to PDF",
      "Optimize PDF: Compress, Repair & Tesseract.js OCR PDF",
      "Convert to & from PDF: JPG, Word, PowerPoint, Excel, HTML & ISO PDF/A",
      "Edit PDF: Rotate, Page Numbers, Watermark, Crop, Canvas Editor & AcroForm Builder",
      "PDF Security: Unlock, AES-256 Protect, Sign, Permanent Redact & Compare PDF",
      "100% private in-browser processing with no server uploads",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "periodic-table": {
    slug: "periodic-table",
    path: "/apps/periodic-table",
    name: "Interactive Periodic Table",
    title: "Interactive Periodic Table — 3D Atom Models, Orbitals & Spectra",
    description:
      "Explore all 118 chemical elements with 3D Bohr nuclei, 3D quantum orbital clouds, live 0–6500 K state simulation, emission spectra, cosmic origins, and periodic trends.",
    image: "/images/apps_backgrounds/periodic-table.jfif",
    imageAlt: "Interactive Periodic Table with 3D Quantum Orbitals",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Chemistry, Atomic Structure & Spectroscopy",
    category: "Chemistry & Physics",
    classification: "Interactive 3D Periodic Table",
    keywords: [
      "interactive periodic table",
      "3D periodic table",
      "3D quantum orbitals",
      "Bohr atom model 3D",
      "element emission spectrum",
      "118 elements properties",
      "periodic trends heatmap",
      "temperature state of matter simulator",
      "electron configuration visualizer",
      "chemistry web app",
    ],
    featureList: [
      "All 118 elements in 18-column and 32-column periodic layouts",
      "Interactive 3D packed-nucleon Bohr models and s/p/d/f quantum orbital clouds",
      "Live 0–6500 K temperature slider showing solid, liquid, and gas phases",
      "Optical atomic emission spectra, cosmic nucleosynthesis origins, and discovery timeline",
      "Property heatmaps, periodic trend plots, and side-by-side element comparison",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
  },
  plagiarism: {
    slug: "plagiarism",
    path: "/apps/plagiarism",
    name: "Plagiarism Checker",
    title: "Free Online Plagiarism Checker — Wikipedia, OpenAlex & Web Search",
    description:
      "Client-side multi-engine plagiarism and text similarity checker querying Wikipedia, OpenAlex academic papers, and web search engines locally from your browser.",
    image: "/images/apps_backgrounds/plagiarism-checker.jfif",
    imageAlt: "Multi-Engine Plagiarism and Originality Checker",
    applicationCategory: "UtilitiesApplication",
    applicationSubCategory: "Academic Integrity & Text Similarity Analysis",
    category: "Academic & Writing Tools",
    classification: "Text Similarity Checker",
    keywords: [
      "free plagiarism checker",
      "academic plagiarism detector",
      "OpenAlex paper similarity",
      "text originality checker",
      "browser plagiarism scanner",
      "Wikipedia similarity check",
      "research paper plagiarism tool",
      "no upload plagiarism checker",
      "sentence similarity analyzer",
      "writing originality tool",
    ],
    featureList: [
      "Multi-engine queries across Wikipedia, OpenAlex, SearXNG, DuckDuckGo, and Yahoo",
      "Checks academic journal abstracts alongside web sources",
      "Sentence-level similarity scoring and matched source links",
      "Runs locally in your browser without storing your text on third-party servers",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "qr-generator": {
    slug: "qr-generator",
    path: "/apps/qr-generator",
    name: "OmniQR — QR Code Generator",
    title: "OmniQR — Custom QR Code Generator with Logos, Gradients & SVG",
    description:
      "Create custom QR codes for URLs, WiFi, vCard contacts, email, and text with custom pixel shapes, gradients, frames, and center logos. Export SVG, PNG, or JPEG locally.",
    image: "/images/apps_backgrounds/qr-generator.jfif",
    imageAlt: "OmniQR Custom QR Code Studio",
    applicationCategory: "UtilitiesApplication",
    applicationSubCategory: "QR Code Design & Vector Generation",
    category: "Design & Utilities",
    classification: "Custom QR Code Generator",
    keywords: [
      "QR code generator",
      "custom QR code maker",
      "SVG QR code generator",
      "WiFi QR code generator",
      "vCard QR code",
      "QR code with logo",
      "gradient QR code",
      "free QR generator no signup",
      "PNG vector QR code",
      "OmniQR",
    ],
    featureList: [
      "Generate QR codes for URLs, WiFi credentials, vCards, email, and text",
      "Custom module shapes, eye styles, linear/radial gradients, and frames",
      "Embed custom center logos with automatic error correction tuning",
      "Local instant export to crisp vector SVG, PNG, or JPEG",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  sequences: {
    slug: "sequences",
    path: "/apps/sequences",
    name: "Sequences & Constants Studio",
    title: "Sequences & Constants Studio — Primes, Fibonacci, Pi & OEIS Lab",
    description:
      "Compute 19 mathematical sequences (Fibonacci, Segmented-Sieve Primes, Catalan, Partitions) and 15 arbitrary-precision constants (π, e, φ, ζ(3)) using BigInt Web Workers.",
    image: "/images/apps_backgrounds/fibonacci.jfif",
    imageAlt: "Sequences and Mathematical Constants Studio",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Number Theory & Arbitrary-Precision Computation",
    category: "Mathematics & Number Theory",
    classification: "Mathematical Sequence & Constant Calculator",
    keywords: [
      "mathematical sequences calculator",
      "Fibonacci BigInt generator",
      "segmented sieve prime generator",
      "arbitrary precision Pi digits",
      "OEIS sequences explorer",
      "Ulam spiral visualizer",
      "continued fractions calculator",
      "Catalan partition numbers",
      "golden ratio e digits",
      "number theory web app",
    ],
    featureList: [
      "19 classic sequences including Fibonacci, Lucas, Primes, Mersenne, Catalan, Partitions, and Recamán",
      "15 arbitrary-precision constants including π, τ, e, φ, √2, ln 2, ζ(3), G, and γ",
      "Non-blocking Web Worker BigInt algorithms",
      "Interactive Ulam spiral, growth charts, and continued fraction expansions",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  stellarium: {
    slug: "stellarium",
    path: "/apps/stellarium",
    name: "Stellarium Web Planetarium",
    title: "Stellarium Web — Free Online 3D Planetarium & Night Sky Map",
    description:
      "Explore stars, constellations, planets, nebulae, and deep-sky objects in a realistic 3D night sky planetarium directly in your web browser with Stellarium.",
    image: "/images/apps_backgrounds/stellarium.jfif",
    imageAlt: "Stellarium Web 3D Planetarium",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Astronomy & Interactive Sky Map",
    category: "Astronomy & Space",
    classification: "Online 3D Planetarium",
    keywords: [
      "Stellarium web",
      "online planetarium",
      "live night sky map",
      "3D star chart",
      "constellation finder online",
      "astronomy sky simulator",
      "deep sky objects viewer",
      "free stargazing web app",
      "planet position tracker",
      "open source planetarium",
    ],
    featureList: [
      "Realistic 3D sky rendering calibrated to location and time",
      "Constellation artwork, star catalogs, and deep-sky object search",
      "Real-time planet, moon, and satellite tracking",
      "Equatorial and azimuthal coordinate grids",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
    externalCreator: {
      name: "Stellarium Team",
      url: "https://stellarium.org/",
    },
  },
  unicode: {
    slug: "unicode",
    path: "/apps/unicode",
    name: "Unicode Explorer",
    title: "Unicode Explorer — Search 140,000+ Characters, Blocks & Symbols",
    description:
      "Browse and search over 140,000 Unicode characters by name or U+ code point. Filter by category and script block, inspect properties, and copy symbols or HTML entities.",
    image: "/images/apps_backgrounds/unicode.jfif",
    imageAlt: "Unicode Explorer Character Database",
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: "Unicode Character Database & Symbol Lookup",
    category: "Developer & Typography Utilities",
    classification: "Unicode Character Inspector",
    keywords: [
      "Unicode explorer",
      "Unicode character search",
      "U+ code point lookup",
      "Unicode blocks list",
      "UTF-8 symbol finder",
      "HTML entity lookup",
      "math symbols Unicode",
      "emoji character inspector",
      "Unicode category filter",
      "character database online",
    ],
    featureList: [
      "Search 140,000+ characters from the official Unicode Character Database",
      "Filter by General Category, Bidi class, and Unicode script blocks",
      "Inspect code point, UTF-8/UTF-16 hex, decomposition, and case mappings",
      "One-click copy for characters, HTML entities, and CSS/JS escapes",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "universe-sandbox": {
    slug: "universe-sandbox",
    path: "/apps/universe-sandbox",
    name: "Universe Sandbox",
    title: "Universe Sandbox — 3D Astrophysics, Gravity & Cosmology Simulator",
    description:
      "Interactive 3D astrophysics sandbox with Float64 N-Body + Barnes-Hut gravity, 1PN/2.5PN General Relativity, LIGO GW strain, SPH giant impacts, planetary climate & cutaway interiors, astrobiology evolution, Dyson swarms, wormholes, H-R diagram, and AI Co-Pilot.",
    image: "/images/apps_backgrounds/universe-sandbox.jfif",
    imageAlt: "Universe Sandbox 3D Astrophysics and Cosmology Simulator",
    applicationCategory: "EducationalApplication",
    applicationSubCategory: "Astrophysics, Orbital Mechanics & Cosmology Simulation",
    category: "Physics & Astronomy",
    classification: "3D Astrophysics Sandbox",
    keywords: [
      "universe sandbox online",
      "3D astrophysics simulator",
      "N-body gravity simulation",
      "general relativity simulator",
      "black hole gravitational waves",
      "exoplanet climate simulator",
      "planetary collision SPH",
      "astrobiology evolution simulator",
      "Dyson swarm simulator",
      "WebGL2 space sandbox",
    ],
    featureList: [
      "Real-time Float64 N-Body (Yoshida-4, RK4, Barnes-Hut) & 1PN/2.5PN General Relativity",
      "SPH giant impacts, procedural cratering, Roche limit ring formation & seismic waves",
      "Planetary climate, oceans, ice-albedo feedback, plate tectonics & 3D interior cutaways",
      "Multi-era astrobiology evolution, Kardashev civilizations, Dyson swarms & wormholes",
      "Interactive H-R diagram, LIGO GW waveforms, NASA Exoplanet sync & AI Science Co-Pilot",
    ],
    browserRequirements: WEBGL_BROWSER_REQUIREMENTS,
  },
  "website-builder": {
    slug: "website-builder",
    path: "/apps/website-builder",
    name: "Website Builder Pro",
    title: "Website Builder Pro — Visual Responsive Web Studio & ZIP Exporter",
    description:
      "Design multi-page responsive websites visually with a 12-column grid, rich-text editing, interactive widgets, built-in SEO auditing, and clean static HTML/ZIP export.",
    image: "/images/apps_backgrounds/website-builder.jfif",
    imageAlt: "Website Builder Pro Visual Studio",
    applicationCategory: "DesignApplication",
    applicationSubCategory: "Visual Web Design & Static Site Generator",
    category: "Web Design & Developer Tools",
    classification: "Visual Website Builder",
    keywords: [
      "visual website builder",
      "static HTML site builder",
      "drag and drop web studio",
      "responsive 12-column grid editor",
      "export website to ZIP",
      "browser website designer",
      "no-code HTML CSS builder",
      "SEO audit web builder",
      "free static site generator",
      "multi-page web editor",
    ],
    featureList: [
      "Multi-page visual canvas with responsive 12-column grid controls",
      "Rich-text formatting, reusable components, and interactive widgets",
      "Real-time desktop, tablet, and mobile viewport previews",
      "Built-in SEO analyzer and clean static HTML/CSS/ZIP export",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "website-builder/editor": {
    slug: "website-builder/editor",
    path: "/apps/website-builder/editor",
    name: "Website Builder Pro Editor",
    title: "Website Builder Pro — Visual Canvas Editor",
    description:
      "Open the full-screen Website Builder Pro visual editor to build responsive multi-page websites, inspect SEO readiness, and export clean static HTML/ZIP bundles.",
    image: "/images/apps_backgrounds/website-builder.jfif",
    imageAlt: "Website Builder Pro Canvas Editor",
    applicationCategory: "DesignApplication",
    applicationSubCategory: "Visual Web Design & Static Site Generator",
    category: "Web Design & Developer Tools",
    classification: "Visual Website Builder",
    isEditorSubroute: true,
    parentAppName: "Website Builder Pro",
    parentAppPath: "/apps/website-builder",
    keywords: [
      "website builder editor",
      "visual HTML canvas",
      "responsive grid web editor",
      "static HTML ZIP export",
      "drag and drop page editor",
    ],
    featureList: [
      "Full-screen responsive drag-and-drop web canvas",
      "Component inspector, theme tokens, and SEO checker",
      "Multi-page static HTML/CSS/ZIP export",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  wetex: {
    slug: "wetex",
    path: "/apps/wetex",
    name: "WeTeX — Online LaTeX Studio",
    title: "WeTeX — Free Online LaTeX Compiler, TeX Live PDF & TikZ Studio",
    description:
      "Write and compile multi-file LaTeX online for free with Real TeX Live 2026 PDF output, instant KaTeX preview, BibTeX & DOI citations, TikZ, SyncTeX, and 9 templates.",
    image: "/images/apps_backgrounds/wetex.jfif",
    imageAlt: "WeTeX Online LaTeX Studio and Compiler",
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: "Online LaTeX IDE & Academic Typesetting",
    category: "Academic Writing & LaTeX",
    classification: "Online LaTeX Compiler",
    keywords: [
      "online LaTeX compiler",
      "free LaTeX editor",
      "Overleaf alternative free",
      "TeX Live online compiler",
      "BibTeX DOI citation editor",
      "TikZ online preview",
      "SyncTeX LaTeX editor",
      "KaTeX live LaTeX",
      "academic paper LaTeX IDE",
      "WeTeX",
    ],
    featureList: [
      "Multi-file LaTeX project workspace with Real TeX Live 2026 PDF compilation",
      "Instant KaTeX preview, BibTeX & DOI citation lookup, and TikZ diagrams",
      "SyncTeX source-to-preview navigation and visual table/equation builders",
      "9 academic templates, local version history, and PDF/ZIP export",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
  "wetex/editor": {
    slug: "wetex/editor",
    path: "/apps/wetex/editor",
    name: "WeTeX Focus Editor",
    title: "WeTeX Studio — Distraction-Free LaTeX Compiler & IDE",
    description:
      "Full-viewport online LaTeX IDE with Real TeX Live 2026 PDF compilation, instant KaTeX & TikZ preview, BibTeX citations, SyncTeX navigation, and PDF/ZIP export.",
    image: "/images/apps_backgrounds/wetex.jfif",
    imageAlt: "WeTeX Focus LaTeX Editor",
    applicationCategory: "DeveloperApplication",
    applicationSubCategory: "Online LaTeX IDE & Academic Typesetting",
    category: "Academic Writing & LaTeX",
    classification: "Online LaTeX Compiler",
    isEditorSubroute: true,
    parentAppName: "WeTeX — Online LaTeX Studio",
    parentAppPath: "/apps/wetex",
    keywords: [
      "WeTeX editor",
      "distraction-free LaTeX IDE",
      "online TeX Live PDF compiler",
      "LaTeX SyncTeX TikZ editor",
      "multi-file LaTeX workspace",
    ],
    featureList: [
      "Full-screen multi-file LaTeX code editor and live PDF/KaTeX pane",
      "Real TeX Live 2026 compilation, BibTeX, and SyncTeX synchronization",
      "Visual equation/table builders and ZIP/PDF project export",
    ],
    browserRequirements: DEFAULT_BROWSER_REQUIREMENTS,
  },
};

/**
 * Generates comprehensive Next.js Metadata for an app route to maximize search & social discoverability.
 */
export function buildAppMetadata(slug: AppSeoSlug): Metadata {
  const entry = APP_SEO_CATALOG[slug];
  const url = canonicalUrl(entry.path);
  const fullTitle = `${entry.title} | ${SITE_NAME}`;

  return {
    title: entry.title,
    description: entry.description,
    keywords: entry.keywords,
    applicationName: entry.name,
    category: entry.category,
    classification: entry.classification,
    authors: [{ name: SITE_NAME, url: `${canonicalUrl("/")}` }],
    creator: entry.externalCreator?.name ?? SITE_NAME,
    publisher: SITE_NAME,
    robots: DEFAULT_ROBOTS,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url,
      title: fullTitle,
      description: entry.description,
      images: [
        {
          url: entry.image,
          alt: entry.imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: entry.description,
      images: [entry.image],
    },
    other: {
      "apple-mobile-web-app-title": entry.name,
      subject: entry.applicationSubCategory,
      topic: entry.category,
    },
  };
}

/**
 * Generates Schema.org `WebApplication` (+ optional `VideoGame`) and `BreadcrumbList` JSON-LD for an app route.
 */
export function getAppJsonLd(slug: AppSeoSlug): Record<string, unknown> {
  const entry = APP_SEO_CATALOG[slug];
  const url = canonicalUrl(entry.path);
  const imageUrl = absoluteUrl(entry.image);

  const schemaTypes = entry.extraSchemaTypes?.length
    ? ["WebApplication", ...entry.extraSchemaTypes]
    : "WebApplication";

  const breadcrumbItems: Array<Record<string, unknown>> = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: canonicalUrl("/"),
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Apps",
      item: canonicalUrl("/apps"),
    },
  ];

  if (entry.isEditorSubroute && entry.parentAppName && entry.parentAppPath) {
    breadcrumbItems.push(
      {
        "@type": "ListItem",
        position: 3,
        name: entry.parentAppName,
        item: canonicalUrl(entry.parentAppPath),
      },
      {
        "@type": "ListItem",
        position: 4,
        name: "Editor",
        item: url,
      },
    );
  } else {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: entry.name,
      item: url,
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": schemaTypes,
        "@id": `${url}#app`,
        name: entry.name,
        headline: entry.title,
        url,
        description: entry.description,
        image: imageUrl,
        screenshot: imageUrl,
        applicationCategory: entry.applicationCategory,
        applicationSubCategory: entry.applicationSubCategory,
        operatingSystem: "Any (Web Browser)",
        browserRequirements: entry.browserRequirements,
        isAccessibleForFree: true,
        inLanguage: entry.inLanguage ?? ["en"],
        keywords: entry.keywords.join(", "),
        featureList: entry.featureList,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "GBP",
          availability: "https://schema.org/InStock",
        },
        author: entry.externalCreator
          ? {
              "@type": "Organization",
              name: entry.externalCreator.name,
              url: entry.externalCreator.url,
            }
          : { "@id": `${canonicalUrl("/")}#person` },
        publisher: { "@id": `${canonicalUrl("/")}#person` },
        ...(entry.externalCreator ? { sameAs: entry.externalCreator.url } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems,
      },
    ],
  };
}

/**
 * Generates Schema.org `CollectionPage` + `ItemList` JSON-LD for the `/apps/` directory page.
 */
export function getAppsCollectionJsonLd(): Record<string, unknown> {
  const primaryApps = Object.values(APP_SEO_CATALOG).filter(
    (entry) => !entry.isEditorSubroute,
  );
  const appsUrl = canonicalUrl("/apps");

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${appsUrl}#collection`,
        name: "Interactive Scientific, AI & Developer Web Apps",
        url: appsUrl,
        description:
          "26 browser-based applications spanning theoretical physics, astrophysics simulation, chemistry, fractal mathematics, LaTeX typesetting, multimedia studio, AI tools, utilities, and strategy games.",
        isPartOf: { "@id": `${canonicalUrl("/")}#website` },
        author: { "@id": `${canonicalUrl("/")}#person` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: primaryApps.length,
          itemListElement: primaryApps.map((entry, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: entry.name,
            url: canonicalUrl(entry.path),
            description: entry.description,
            image: absoluteUrl(entry.image),
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: canonicalUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Apps",
            item: appsUrl,
          },
        ],
      },
    ],
  };
}

/**
 * Shared types and 108-tool registry for MediaForge — All-in-One Media Tools.
 */

export type ToolCategory =
  | "video"
  | "video-effects"
  | "audio"
  | "image"
  | "gif-utility";

export type MediaKind =
  | "video"
  | "audio"
  | "image"
  | "gif"
  | "pdf"
  | "any"
  | "none";

export type ToolId =
  | "select"
  // ── Video Editing (31) ─────────────────────────────────────────────────
  | "video-editor"
  | "video-recorder"
  | "screen-recorder"
  | "trim-video"
  | "split-video"
  | "merge-videos"
  | "crop-video"
  | "resize-video"
  | "rotate-video"
  | "flip-video"
  | "loop-video"
  | "reverse-video"
  | "boomerang-maker"
  | "video-speed"
  | "freeze-frame"
  | "video-volume"
  | "mute-video"
  | "stabilize-video"
  | "compress-video"
  | "convert-video"
  | "add-audio-video"
  | "extract-audio"
  | "extract-frames"
  | "video-logo-overlay"
  | "video-text-titles"
  | "video-subtitles"
  | "video-remove-watermark"
  | "video-tts"
  | "video-thumbnail"
  | "video-to-gif"
  | "video-safe-zones"
  // ── Video Effects (20) ─────────────────────────────────────────────────
  | "video-color-grading"
  | "video-luts"
  | "video-color-adjust"
  | "video-bw-duotone"
  | "video-blur"
  | "video-privacy-blur"
  | "video-vignette-grain"
  | "video-vhs-crt"
  | "video-glitch-rgb"
  | "video-sharpen-denoise"
  | "video-chroma-key"
  | "video-pip"
  | "video-split-screen"
  | "video-transitions"
  | "video-fade"
  | "video-motion-effects"
  | "video-kaleidoscope"
  | "video-light-leaks"
  | "video-stickers-progress"
  | "video-borders-frames"
  // ── Audio Studio (21) ──────────────────────────────────────────────────
  | "voice-recorder"
  | "trim-audio"
  | "split-audio"
  | "merge-audio"
  | "audio-volume"
  | "audio-normalize"
  | "audio-speed"
  | "audio-pitch"
  | "audio-equalizer"
  | "audio-effects"
  | "reverse-audio"
  | "audio-fade"
  | "audio-remove-silence"
  | "audio-noise-reducer"
  | "vocal-remover"
  | "audio-visualizer"
  | "compress-audio"
  | "convert-audio"
  | "speech-to-text"
  | "ringtone-maker"
  | "audio-spectrogram"
  // ── Image Studio (26) ──────────────────────────────────────────────────
  | "image-editor-layers"
  | "crop-image"
  | "resize-image"
  | "compress-image"
  | "rotate-image"
  | "flip-image"
  | "convert-image"
  | "remove-background"
  | "upscale-image"
  | "image-filters-curves"
  | "image-visual-effects"
  | "image-censor-blur"
  | "image-annotate"
  | "image-text-templates"
  | "image-watermark"
  | "image-magic-eraser"
  | "image-collage-grid"
  | "image-mockups-frames"
  | "image-bw-color-replace"
  | "image-color-palette"
  | "meme-generator"
  | "image-pdf-bridge"
  | "image-exif-stripper"
  | "batch-image-studio"
  | "favicon-icon-pack"
  | "color-blindness-sim"
  // ── GIF & Utilities (10) ───────────────────────────────────────────────
  | "gif-maker"
  | "gif-optimize"
  | "gif-speed-reverse"
  | "gif-text-filters"
  | "gif-split-frames"
  | "media-inspector"
  | "qr-gradient-studio"
  | "batch-renamer-converter"
  | "sprite-sheet-studio"
  | "media-compare-base64";

export type ActiveToolId = Exclude<ToolId, "select">;

export interface CategoryMeta {
  id: ToolCategory;
  label: string;
  shortLabel: string;
  tagline: string;
  iconBg: string;
  iconText: string;
  iconBorder: string;
  cardHoverBorder: string;
  badgeCls: string;
  activeTabCls: string;
}

export const CATEGORY_ORDER: ToolCategory[] = [
  "video",
  "video-effects",
  "audio",
  "image",
  "gif-utility",
];

export const CATEGORY_META: Record<ToolCategory, CategoryMeta> = {
  video: {
    id: "video",
    label: "Video Tools",
    shortLabel: "Video",
    tagline: "Timeline editing, webcam & screen capture, trim, split, merge, speed, convert & titles.",
    iconBg: "bg-quantum/12",
    iconText: "text-quantum",
    iconBorder: "border-quantum/25",
    cardHoverBorder: "hover:border-quantum/45 hover:shadow-[0_0_24px_rgba(0,195,245,0.14)]",
    badgeCls: "bg-quantum/10 text-quantum border-quantum/25",
    activeTabCls: "bg-quantum/15 text-quantum border-quantum/40 shadow-[0_0_16px_rgba(0,195,245,0.16)]",
  },
  "video-effects": {
    id: "video-effects",
    label: "Video Effects",
    shortLabel: "Effects",
    tagline: "3D LUTs, color grading, chroma key, PiP, split-screen, VHS/CRT, glitch & motion.",
    iconBg: "bg-nebula/12",
    iconText: "text-nebula-600 dark:text-nebula-300",
    iconBorder: "border-nebula/25",
    cardHoverBorder: "hover:border-nebula/45 hover:shadow-[0_0_24px_rgba(147,51,234,0.14)]",
    badgeCls: "bg-nebula/10 text-nebula-600 dark:text-nebula-300 border-nebula/25",
    activeTabCls: "bg-nebula/15 text-nebula-600 dark:text-nebula-300 border-nebula/40 shadow-[0_0_16px_rgba(147,51,234,0.16)]",
  },
  audio: {
    id: "audio",
    label: "Audio Studio",
    shortLabel: "Audio",
    tagline: "Voice recorder, waveform trim/merge, 10-band EQ, 8D spatial, noise removal, stems & STT.",
    iconBg: "bg-olive/12",
    iconText: "text-olive-600 dark:text-olive-400",
    iconBorder: "border-olive/25",
    cardHoverBorder: "hover:border-olive/45 hover:shadow-[0_0_24px_rgba(107,143,39,0.14)]",
    badgeCls: "bg-olive/10 text-olive-600 dark:text-olive-400 border-olive/25",
    activeTabCls: "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/40 shadow-[0_0_16px_rgba(107,143,39,0.16)]",
  },
  image: {
    id: "image",
    label: "Image Studio",
    shortLabel: "Image",
    tagline: "Layered editor, cutout, magic eraser, curves, halftone, mockups, collage, EXIF & batch.",
    iconBg: "bg-amber-500/12",
    iconText: "text-amber-600 dark:text-solar-300",
    iconBorder: "border-amber-500/25",
    cardHoverBorder: "hover:border-amber-500/45 hover:shadow-[0_0_24px_rgba(245,158,11,0.14)]",
    badgeCls: "bg-amber-500/10 text-amber-600 dark:text-solar-300 border-amber-500/25",
    activeTabCls: "bg-amber-500/15 text-amber-600 dark:text-solar-300 border-amber-500/40 shadow-[0_0_16px_rgba(245,158,11,0.16)]",
  },
  "gif-utility": {
    id: "gif-utility",
    label: "GIF & Utilities",
    shortLabel: "GIF & Utils",
    tagline: "Animated GIF maker, optimizer, frame splitter, codec inspector, QR/gradients & batch renamer.",
    iconBg: "bg-crimson/12",
    iconText: "text-crimson",
    iconBorder: "border-crimson/25",
    cardHoverBorder: "hover:border-crimson/45 hover:shadow-[0_0_24px_rgba(220,20,60,0.14)]",
    badgeCls: "bg-crimson/10 text-crimson border-crimson/25",
    activeTabCls: "bg-crimson/15 text-crimson border-crimson/40 shadow-[0_0_16px_rgba(220,20,60,0.16)]",
  },
};

export interface ToolDefinition {
  id: ActiveToolId;
  title: string;
  shortTitle: string;
  description: string;
  category: ToolCategory;
  badge?: string;
  keywords: string[];
  acceptsMedia: MediaKind[];
  recommendedHandoffs: ActiveToolId[];
}

export const TOOL_REGISTRY: ToolDefinition[] = [
  // ════════════════════════════════════════════════════════════════════════
  // VIDEO TOOLS (31)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "video-editor",
    title: "CapCut-Style Video Studio (Drag & Drop NLE)",
    shortTitle: "CapCut Studio",
    description: "Drag-and-drop multi-track V1/O1/T1/A1 studio: Keyframes, Speed Ramps, Reverse, Freeze, Scene Split, Auto Reframe, AI Cutout & Chroma Key, LUTs, Color Wheels, Curves, Beat Sync, Stock/Music/SFX, TTS & Auto Captions.",
    category: "video",
    badge: "CapCut Studio",
    keywords: ["timeline", "capcut", "nle", "multitrack", "drag", "keyframes", "speed ramp", "chroma key", "cutout", "lut", "color wheels", "beat sync", "auto captions", "pip", "tts"],
    acceptsMedia: ["video", "audio", "image"],
    recommendedHandoffs: ["compress-video", "convert-video", "video-to-gif"],
  },
  {
    id: "video-recorder",
    title: "Video Recorder (Webcam)",
    shortTitle: "Webcam Rec",
    description: "Record webcam video with camera/mic selector, mirror flip, countdown, live filters & instant save.",
    category: "video",
    badge: "Live Cam",
    keywords: ["camera", "webcam", "record", "selfie", "capture"],
    acceptsMedia: ["none"],
    recommendedHandoffs: ["trim-video", "compress-video", "video-subtitles"],
  },
  {
    id: "screen-recorder",
    title: "Screen Recorder (Screen + Audio + Webcam)",
    shortTitle: "Screen Rec",
    description: "Capture screen/tab + system/mic audio with a draggable live webcam PiP bubble overlay.",
    category: "video",
    badge: "PiP Cam",
    keywords: ["screen", "capture", "tutorial", "desktop", "webcam", "mic"],
    acceptsMedia: ["none"],
    recommendedHandoffs: ["trim-video", "video-speed", "compress-video"],
  },
  {
    id: "trim-video",
    title: "Trim & Cut Video",
    shortTitle: "Trim Video",
    description: "Trim start/end points or cut out an unwanted middle segment with frame-accurate preview.",
    category: "video",
    keywords: ["cut", "clip", "shorten", "slice", "in", "out"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["compress-video", "resize-video", "video-to-gif"],
  },
  {
    id: "split-video",
    title: "Split Video (Multiple Clips)",
    shortTitle: "Split Video",
    description: "Split a video at custom time markers or into equal duration parts and export as a ZIP.",
    category: "video",
    keywords: ["divide", "parts", "segments", "chapters", "zip"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["merge-videos", "compress-video", "video-transitions"],
  },
  {
    id: "merge-videos",
    title: "Merge / Join Videos",
    shortTitle: "Merge Videos",
    description: "Combine multiple video clips with full mixed audio, background music, transitions, preview playback & combined MP4/WebM export.",
    category: "video",
    keywords: ["join", "combine", "concatenate", "stitch", "audio", "sound"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-editor", "compress-video", "convert-video"],
  },
  {
    id: "crop-video",
    title: "Crop Video",
    shortTitle: "Crop Video",
    description: "Drag a visual crop box or pick aspect presets (16:9, 9:16, 1:1, 4:5) to crop any video.",
    category: "video",
    keywords: ["frame", "cutout", "aspect", "region"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["resize-video", "compress-video", "video-to-gif"],
  },
  {
    id: "resize-video",
    title: "Resize Video & Social Aspect Presets",
    shortTitle: "Resize Video",
    description: "Resize for YouTube 16:9, TikTok/Reels 9:16, Square 1:1, or 4:5 with blurred-bg or letterbox fill.",
    category: "video",
    badge: "16:9 · 9:16 · 1:1",
    keywords: ["tiktok", "reels", "shorts", "instagram", "scale", "resolution", "4:5"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-safe-zones", "video-subtitles", "compress-video"],
  },
  {
    id: "rotate-video",
    title: "Rotate Video",
    shortTitle: "Rotate Video",
    description: "Rotate video by 90°, 180°, 270°, or any custom straightening angle with live preview.",
    category: "video",
    keywords: ["turn", "orientation", "portrait", "landscape", "90"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["crop-video", "compress-video"],
  },
  {
    id: "flip-video",
    title: "Flip / Mirror Video",
    shortTitle: "Flip Video",
    description: "Mirror video horizontally, vertically, or both axes to fix inverted webcam footage.",
    category: "video",
    keywords: ["mirror", "horizontal", "vertical", "invert"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["trim-video", "compress-video"],
  },
  {
    id: "loop-video",
    title: "Loop Video",
    shortTitle: "Loop Video",
    description: "Repeat a clip 2×–20× or to a target duration with optional seamless loop crossfade.",
    category: "video",
    keywords: ["repeat", "infinite", "seamless", "cycle"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["add-audio-video", "video-to-gif"],
  },
  {
    id: "reverse-video",
    title: "Reverse Video",
    shortTitle: "Reverse Video",
    description: "Play video frames backward from end to start with optional reversed audio track.",
    category: "video",
    keywords: ["backward", "rewind", "backwards"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["boomerang-maker", "video-speed", "video-to-gif"],
  },
  {
    id: "boomerang-maker",
    title: "Boomerang Maker",
    shortTitle: "Boomerang",
    description: "Create snappy forward-then-reverse Instagram/TikTok boomerang loops with speed control.",
    category: "video",
    keywords: ["bounce", "pingpong", "loop", "instagram"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-to-gif", "video-stickers-progress"],
  },
  {
    id: "video-speed",
    title: "Change Video Speed & Speed Ramp",
    shortTitle: "Speed & Ramp",
    description: "Slow-motion (0.25×), time-lapse (up to 8×), or piecewise multi-keyframe Speed Ramp curves.",
    category: "video",
    badge: "Speed Ramp",
    keywords: ["slowmo", "timelapse", "fast", "velocity", "curve", "ramp"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-motion-effects", "compress-video"],
  },
  {
    id: "freeze-frame",
    title: "Freeze Frame Tool",
    shortTitle: "Freeze Frame",
    description: "Pause action at any timestamp for 0.5–10s with optional dramatic zoom & caption overlay.",
    category: "video",
    keywords: ["pause", "still", "hold", "dramatic"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-text-titles", "video-sfx" as never].filter(
      (x): x is ActiveToolId => x !== ("video-sfx" as never)
    ),
  },
  {
    id: "video-volume",
    title: "Change Video Volume",
    shortTitle: "Video Volume",
    description: "Boost quiet videos up to 400% with soft-clipping limiter, normalize, or soften volume.",
    category: "video",
    keywords: ["gain", "louder", "boost", "quiet", "audio"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["add-audio-video", "compress-video"],
  },
  {
    id: "mute-video",
    title: "Mute Video",
    shortTitle: "Mute Video",
    description: "Strip the entire audio track or silence specific time ranges from any video.",
    category: "video",
    keywords: ["silence", "remove audio", "no sound"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["add-audio-video", "video-to-gif"],
  },
  {
    id: "stabilize-video",
    title: "Stabilize Video",
    shortTitle: "Stabilize",
    description: "Reduce handheld camera shake with block-matching motion smoothing and edge crop.",
    category: "video",
    badge: "Motion Track",
    keywords: ["deshake", "steady", "gimbal", "smooth", "anti-shake"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-color-grading", "compress-video"],
  },
  {
    id: "compress-video",
    title: "Compress Video (Target Size / Quality)",
    shortTitle: "Compress Video",
    description: "Shrink videos to target MB sizes (Discord 8MB, WhatsApp 16MB, Web) with bitrate control.",
    category: "video",
    keywords: ["shrink", "reduce", "size", "mb", "discord", "bitrate"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["convert-video", "media-inspector"],
  },
  {
    id: "convert-video",
    title: "Convert Video Format",
    shortTitle: "Convert Video",
    description: "Convert between MP4, MOV, WEBM, MKV, and AVI locally with single-threaded FFmpeg.wasm.",
    category: "video",
    badge: "FFmpeg Core",
    keywords: ["mp4", "mov", "webm", "mkv", "avi", "transcode"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["compress-video", "media-inspector"],
  },
  {
    id: "add-audio-video",
    title: "Add Audio / Music to Video",
    shortTitle: "Add Music",
    description: "Layer background music or voiceovers with independent video/music volumes, offset & loop.",
    category: "video",
    keywords: ["soundtrack", "bgm", "music", "mix", "dub"],
    acceptsMedia: ["video", "audio"],
    recommendedHandoffs: ["video-fade", "compress-video"],
  },
  {
    id: "extract-audio",
    title: "Extract Audio from Video",
    shortTitle: "Extract Audio",
    description: "Rip clean audio tracks from any video and export as WAV, MP3, OGG, M4A, or FLAC.",
    category: "video",
    keywords: ["rip", "mp3", "wav", "audio track", "demux"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["trim-audio", "audio-noise-reducer", "speech-to-text"],
  },
  {
    id: "extract-frames",
    title: "Extract Frames from Video",
    shortTitle: "Extract Frames",
    description: "Capture single PNG/JPG snapshots or batch-extract frames by FPS/interval into a ZIP.",
    category: "video",
    keywords: ["frames", "screenshots", "png", "jpg", "stills", "zip"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["image-collage-grid", "gif-maker"],
  },
  {
    id: "video-logo-overlay",
    title: "Add Image / Logo Overlay to Video",
    shortTitle: "Logo Overlay",
    description: "Place a draggable, resizable watermark or brand logo with opacity and start/end timing.",
    category: "video",
    keywords: ["watermark", "brand", "png", "stamp", "overlay"],
    acceptsMedia: ["video", "image"],
    recommendedHandoffs: ["video-text-titles", "compress-video"],
  },
  {
    id: "video-text-titles",
    title: "Add Text & Animated Titles to Video",
    shortTitle: "Animated Titles",
    description: "Add timed kinetic titles (Fade, Slide, Typewriter, Pop, Lower Third) with custom typography.",
    category: "video",
    keywords: ["text", "captions", "lower third", "kinetic", "title"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-subtitles", "compress-video"],
  },
  {
    id: "video-subtitles",
    title: "Auto Subtitles / Captions & SRT Burner",
    shortTitle: "Subtitles & SRT",
    description: "Import/edit SRT or VTT cues, capture live captions via Web Speech, and hard-burn styled subtitles.",
    category: "video",
    badge: "SRT / VTT",
    keywords: ["captions", "srt", "vtt", "burn", "karaoke", "auto captions"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["resize-video", "compress-video"],
  },
  {
    id: "video-remove-watermark",
    title: "Remove Logo / Watermark from Video",
    shortTitle: "Delogo Video",
    description: "Mask static logos or corner watermarks and blend them cleanly with boundary interpolation.",
    category: "video",
    keywords: ["delogo", "erase", "watermark", "clean"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-sharpen-denoise", "compress-video"],
  },
  {
    id: "video-tts",
    title: "Text to Speech (AI Voiceover for Video)",
    shortTitle: "TTS Voiceover",
    description: "Preview OS neural voices, synthesize downloadable WAV voiceovers, and mix onto your video.",
    category: "video",
    keywords: ["tts", "voiceover", "narration", "speech", "wav"],
    acceptsMedia: ["video", "none"],
    recommendedHandoffs: ["add-audio-video", "video-subtitles"],
  },
  {
    id: "video-thumbnail",
    title: "Video Thumbnail Maker",
    shortTitle: "Thumbnail Maker",
    description: "Pick peak frames from your video and design bold YouTube/social thumbnails with badges.",
    category: "video",
    keywords: ["youtube", "cover", "poster", "frame", "click"],
    acceptsMedia: ["video", "image"],
    recommendedHandoffs: ["compress-image", "image-text-templates"],
  },
  {
    id: "video-to-gif",
    title: "Video to GIF",
    shortTitle: "Video → GIF",
    description: "Convert video clips into crisp, loop-ready animated GIFs with FPS, width & palette tuning.",
    category: "video",
    keywords: ["gif", "animated", "loop", "clip"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["gif-optimize", "gif-text-filters"],
  },
  {
    id: "video-safe-zones",
    title: "Social Safe-Zone Previewer (Bonus)",
    shortTitle: "Safe Zones",
    description: "Preview and auto-reframe clips against TikTok, Instagram Reels & YouTube Shorts UI overlays.",
    category: "video",
    badge: "Bonus",
    keywords: ["tiktok", "reels", "shorts", "hud", "margins", "reframe"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["resize-video", "video-subtitles"],
  },

  // ════════════════════════════════════════════════════════════════════════
  // VIDEO EFFECT TOOLS (20)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "video-color-grading",
    title: "Video Color Grading & Presets",
    shortTitle: "Color Grading",
    description: "One-click Cinematic, Vintage, Retro, Warm, Cool, Cyberpunk & Teal-Orange grades with intensity.",
    category: "video-effects",
    keywords: ["cinematic", "cyberpunk", "vintage", "retro", "film", "look"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-vignette-grain", "compress-video"],
  },
  {
    id: "video-luts",
    title: "3D LUTs Importer & Preset Pack",
    shortTitle: "3D LUTs",
    description: "Load custom .cube 3D Lookup Tables or apply studio Kodak/Fujifilm/Noir LUT packs.",
    category: "video-effects",
    badge: ".cube LUT",
    keywords: ["lut", "cube", "kodak", "cinema", "color"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-color-adjust", "video-vignette-grain"],
  },
  {
    id: "video-color-adjust",
    title: "Color & Light Adjustments",
    shortTitle: "Color & Light",
    description: "Fine-tune Brightness, Contrast, Saturation, Exposure, Highlights, Shadows, Temp & Hue.",
    category: "video-effects",
    keywords: ["brightness", "contrast", "exposure", "highlights", "shadows", "histogram"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-sharpen-denoise", "compress-video"],
  },
  {
    id: "video-bw-duotone",
    title: "Black & White / Sepia / Duotone Video",
    shortTitle: "B&W / Duotone",
    description: "Convert video to rich silver-gelatin B&W, warm archival Sepia, or 2-color Duotone gradients.",
    category: "video-effects",
    keywords: ["monochrome", "grayscale", "sepia", "duotone", "noir"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-vignette-grain", "video-fade"],
  },
  {
    id: "video-blur",
    title: "Blur Video & Gaussian Background",
    shortTitle: "Blur Video",
    description: "Apply full Gaussian blur, radial tilt-shift focus, or blurred background vertical framing.",
    category: "video-effects",
    keywords: ["gaussian", "bokeh", "tilt shift", "soften", "background"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["resize-video", "video-text-titles"],
  },
  {
    id: "video-privacy-blur",
    title: "Face / License Plate Blur (Privacy Mosaic)",
    shortTitle: "Privacy Blur",
    description: "Draw keyframed pixelate, blur, or blackout masks over faces, plates, or private info.",
    category: "video-effects",
    badge: "Privacy",
    keywords: ["censor", "pixelate", "mosaic", "face", "license plate", "redact"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["trim-video", "compress-video"],
  },
  {
    id: "video-vignette-grain",
    title: "Vignette & Film Grain / Dust Overlay",
    shortTitle: "Film Grain",
    description: "Add optical edge vignette, animated 35mm film grain, and subtle celluloid dust & scratches.",
    category: "video-effects",
    keywords: ["35mm", "analog", "dust", "scratches", "vignette"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-color-grading", "video-borders-frames"],
  },
  {
    id: "video-vhs-crt",
    title: "VHS / CRT / Retro Camcorder Effect",
    shortTitle: "VHS / CRT",
    description: "Simulate analog VHS tape wobble, CRT scanlines, phosphor bloom & camcorder REC timestamp.",
    category: "video-effects",
    badge: "Analog FX",
    keywords: ["vhs", "crt", "camcorder", "90s", "scanlines", "tape"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-glitch-rgb", "audio-effects"],
  },
  {
    id: "video-glitch-rgb",
    title: "Glitch & RGB Split (Chromatic Aberration)",
    shortTitle: "Glitch / RGB",
    description: "Create RGB channel separation, digital slice displacement, scan jitter & pulse intensity.",
    category: "video-effects",
    keywords: ["chromatic aberration", "cyber", "rgb", "glitch", "distortion"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-vhs-crt", "video-to-gif"],
  },
  {
    id: "video-sharpen-denoise",
    title: "Sharpen & Denoise Video",
    shortTitle: "Sharpen/Denoise",
    description: "Enhance crisp edge detail with unsharp masking while smoothing noisy low-light footage.",
    category: "video-effects",
    keywords: ["clarity", "crisp", "denoise", "clean", "enhance"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-color-adjust", "compress-video"],
  },
  {
    id: "video-chroma-key",
    title: "Chroma Key / Green Screen Remover",
    shortTitle: "Chroma Key",
    description: "Key out green/blue/custom screens with spill suppression and replace with image, gradient, or video.",
    category: "video-effects",
    badge: "Green Screen",
    keywords: ["green screen", "blue screen", "keying", "background"],
    acceptsMedia: ["video", "image"],
    recommendedHandoffs: ["video-pip", "compress-video"],
  },
  {
    id: "video-pip",
    title: "Picture-in-Picture (PiP) Overlay",
    shortTitle: "PiP Overlay",
    description: "Layer a reaction or secondary clip in a rounded, shadowed corner window with audio mix.",
    category: "video-effects",
    keywords: ["reaction", "overlay", "corner", "dual video"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-borders-frames", "compress-video"],
  },
  {
    id: "video-split-screen",
    title: "Split Screen / Video Collage",
    shortTitle: "Split Screen",
    description: "Arrange 2 to 4 videos side-by-side, stacked, or 2×2 grid with custom gaps and borders.",
    category: "video-effects",
    keywords: ["collage", "side by side", "grid", "compare", "multi-cam"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["add-audio-video", "compress-video"],
  },
  {
    id: "video-transitions",
    title: "Transitions Pack",
    shortTitle: "Transitions",
    description: "Join clips with smooth Fade, Cross-Dissolve, Wipe, Slide, Zoom, Glitch & Circle transitions.",
    category: "video-effects",
    keywords: ["dissolve", "wipe", "slide", "zoom", "glitch", "fade"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["add-audio-video", "compress-video"],
  },
  {
    id: "video-fade",
    title: "Fade In / Fade Out Video",
    shortTitle: "Video Fades",
    description: "Smoothly fade video and audio in from and out to black, white, or any custom color.",
    category: "video-effects",
    keywords: ["intro", "outro", "black", "smooth", "fade"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-text-titles", "compress-video"],
  },
  {
    id: "video-motion-effects",
    title: "Motion Effects (Ken Burns, Shake, Echo)",
    shortTitle: "Motion FX",
    description: "Add smooth Ken Burns pan & zoom, energetic camera shake, or dreamy motion echo trails.",
    category: "video-effects",
    keywords: ["ken burns", "pan", "zoom", "shake", "trail", "echo"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-speed", "video-to-gif"],
  },
  {
    id: "video-kaleidoscope",
    title: "Mirror / Kaleidoscope Effect",
    shortTitle: "Kaleidoscope",
    description: "Create symmetrical half/quad mirrors or animated 6, 8, and 12-fold kaleidoscope visuals.",
    category: "video-effects",
    keywords: ["symmetry", "trippy", "fractal", "mirror", "music video"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-light-leaks", "video-to-gif"],
  },
  {
    id: "video-light-leaks",
    title: "Light Leaks, Bokeh & Lens Flare",
    shortTitle: "Light Leaks",
    description: "Blend warm optical light leaks, drifting bokeh orbs & anamorphic lens flares over footage.",
    category: "video-effects",
    keywords: ["flare", "bokeh", "glow", "cinematic", "optical"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-color-grading", "compress-video"],
  },
  {
    id: "video-stickers-progress",
    title: "Animated Stickers, Emojis & Progress Bar",
    shortTitle: "Stickers & Bar",
    description: "Place bouncing emoji stickers and a customizable viral bottom/top progress bar overlay.",
    category: "video-effects",
    keywords: ["emoji", "sticker", "progress bar", "viral", "social"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["video-subtitles", "compress-video"],
  },
  {
    id: "video-borders-frames",
    title: "Custom Borders, Frames & Rounded Corners",
    shortTitle: "Video Frames",
    description: "Wrap videos in rounded corners, Polaroid, Cinema 2.39:1, Neon, or Phone mockup frames.",
    category: "video-effects",
    keywords: ["rounded", "border", "polaroid", "letterbox", "frame"],
    acceptsMedia: ["video"],
    recommendedHandoffs: ["resize-video", "compress-video"],
  },

  // ════════════════════════════════════════════════════════════════════════
  // AUDIO TOOLS (21)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "voice-recorder",
    title: "Voice Recorder",
    shortTitle: "Voice Rec",
    description: "Record crystal-clear mic audio with live waveform, dB meter, pause/resume & WAV/WebM export.",
    category: "audio",
    badge: "Live Mic",
    keywords: ["microphone", "podcast", "record", "voice", "memo"],
    acceptsMedia: ["none"],
    recommendedHandoffs: ["audio-noise-reducer", "audio-normalize", "trim-audio"],
  },
  {
    id: "trim-audio",
    title: "Trim & Cut Audio",
    shortTitle: "Trim Audio",
    description: "Visual waveform trimmer with Keep Selection or Cut Middle mode and lossless WAV export.",
    category: "audio",
    keywords: ["cut", "clip", "waveform", "shorten", "crop"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-fade", "ringtone-maker", "convert-audio"],
  },
  {
    id: "split-audio",
    title: "Split Audio",
    shortTitle: "Split Audio",
    description: "Split tracks at custom markers, fixed intervals, or detected pauses and export as ZIP.",
    category: "audio",
    keywords: ["divide", "chapters", "tracks", "silence split", "zip"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["merge-audio", "convert-audio"],
  },
  {
    id: "merge-audio",
    title: "Audio Joiner / Merge Audio",
    shortTitle: "Merge Audio",
    description: "Stitch multiple audio clips together with reorderable queue, gap control & smooth crossfades.",
    category: "audio",
    keywords: ["join", "combine", "podcast", "mix", "crossfade"],
    acceptsMedia: ["audio"],
    recommendedHandoffs: ["audio-normalize", "convert-audio"],
  },
  {
    id: "audio-volume",
    title: "Change Volume & Volume Booster",
    shortTitle: "Volume Boost",
    description: "Amplify audio up to 500% with soft-clipping brickwall limiter and live peak/RMS meter.",
    category: "audio",
    keywords: ["gain", "amplify", "loud", "quiet", "limiter"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-normalize", "convert-audio"],
  },
  {
    id: "audio-normalize",
    title: "Normalize Audio Loudness",
    shortTitle: "Normalize LUFS",
    description: "Match Peak dBFS or Streaming Loudness targets (-14 LUFS Spotify/YouTube, -16 Podcast, -23 EBU).",
    category: "audio",
    badge: "-14 LUFS",
    keywords: ["lufs", "loudness", "peak", "mastering", "podcast"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["convert-audio", "compress-audio"],
  },
  {
    id: "audio-speed",
    title: "Change Audio Speed",
    shortTitle: "Audio Speed",
    description: "Speed up or slow down audio (0.25×–4×) with pitch-preserving WSOLA or vinyl tape mode.",
    category: "audio",
    keywords: ["tempo", "bpm", "slow", "fast", "nightcore"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-pitch", "convert-audio"],
  },
  {
    id: "audio-pitch",
    title: "Change Audio Pitch",
    shortTitle: "Pitch Shifter",
    description: "Shift pitch by -12 to +12 semitones and fine cents while preserving original duration.",
    category: "audio",
    keywords: ["semitones", "transpose", "key", "voice", "tune"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-effects", "convert-audio"],
  },
  {
    id: "audio-equalizer",
    title: "Equalizer (10-Band EQ + Presets)",
    shortTitle: "10-Band EQ",
    description: "Shape 32Hz–16kHz frequencies with 10 interactive sliders, 12 genre presets & live preview.",
    category: "audio",
    badge: "10-Band DSP",
    keywords: ["eq", "bass", "treble", "vocal clarity", "mastering"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-normalize", "convert-audio"],
  },
  {
    id: "audio-effects",
    title: "Audio Effects (Reverb, 8D, Bass, Lo-Fi)",
    shortTitle: "Audio Effects",
    description: "Apply Reverb, Echo, Bass Boost, 8D Spatial Orbit, Robot, Radio, or Lo-Fi Vinyl FX.",
    category: "audio",
    badge: "8D & FX",
    keywords: ["reverb", "echo", "8d audio", "robot", "radio", "lofi", "bass boost"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-visualizer", "convert-audio"],
  },
  {
    id: "reverse-audio",
    title: "Reverse Audio",
    shortTitle: "Reverse Audio",
    description: "Invert audio sample buffers backward for creative sound design and reverse cymbals.",
    category: "audio",
    keywords: ["backward", "rewind", "sound design"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-effects", "convert-audio"],
  },
  {
    id: "audio-fade",
    title: "Fade In / Fade Out Audio",
    shortTitle: "Audio Fades",
    description: "Apply Linear, Exponential, Logarithmic, or S-Curve fade-in and fade-out envelopes.",
    category: "audio",
    keywords: ["envelope", "smooth", "intro", "outro"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["ringtone-maker", "convert-audio"],
  },
  {
    id: "audio-remove-silence",
    title: "Auto Remove Silence / Dead Air",
    shortTitle: "Remove Silence",
    description: "Automatically detect and trim awkward pauses and dead air from podcasts and lectures.",
    category: "audio",
    badge: "Podcast",
    keywords: ["dead air", "pauses", "podcast", "truncate silence"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-noise-reducer", "audio-normalize"],
  },
  {
    id: "audio-noise-reducer",
    title: "Noise Reducer / Background Removal",
    shortTitle: "Noise Reducer",
    description: "Suppress hiss, fan hum, and 50/60Hz buzz with adaptive spectral gating & rumble HPF.",
    category: "audio",
    keywords: ["denoise", "clean", "hum", "hiss", "background noise"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-normalize", "speech-to-text"],
  },
  {
    id: "vocal-remover",
    title: "Vocal Remover & 4-Band Stem Splitter",
    shortTitle: "Vocal / Stems",
    description: "Isolate or cancel center vocals (Mid/Side) and solo/export Bass, Vocals, Mids & Highs stems.",
    category: "audio",
    badge: "4-Stem Mix",
    keywords: ["karaoke", "instrumental", "acapella", "stems", "vocals"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-visualizer", "convert-audio"],
  },
  {
    id: "audio-visualizer",
    title: "Audio Visualizer / Waveform Video",
    shortTitle: "Audio Visualizer",
    description: "Render animated Bars, Circular Spectrum, Oscilloscope & Dual-Wave MP4/WebM music videos.",
    category: "audio",
    badge: "Video Export",
    keywords: ["spectrum", "waveform", "music video", "youtube", "bars", "circle"],
    acceptsMedia: ["audio"],
    recommendedHandoffs: ["compress-video", "convert-video"],
  },
  {
    id: "compress-audio",
    title: "Compress Audio",
    shortTitle: "Compress Audio",
    description: "Shrink audio files by adjusting bitrate, sample rate, mono downmix, and dynamic range.",
    category: "audio",
    keywords: ["shrink", "bitrate", "mono", "size"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["convert-audio", "media-inspector"],
  },
  {
    id: "convert-audio",
    title: "Convert Audio Format",
    shortTitle: "Convert Audio",
    description: "Convert between MP3, WAV, M4A, OGG, FLAC, and AAC locally via WebAudio & FFmpeg.wasm.",
    category: "audio",
    badge: "6 Formats",
    keywords: ["mp3", "wav", "m4a", "ogg", "flac", "aac", "transcode"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["media-inspector", "audio-normalize"],
  },
  {
    id: "speech-to-text",
    title: "Speech to Text / Audio Transcription",
    shortTitle: "Speech → Text",
    description: "Transcribe live mic speech via Web Speech API or craft timestamped transcripts & SRT/VTT.",
    category: "audio",
    keywords: ["transcribe", "stt", "dictation", "srt", "vtt", "notes"],
    acceptsMedia: ["audio", "video", "none"],
    recommendedHandoffs: ["video-subtitles", "video-tts"],
  },
  {
    id: "ringtone-maker",
    title: "Ringtone Maker",
    shortTitle: "Ringtone",
    description: "Select a 15s–40s hook with smooth fade-in/out and export ready-to-use M4R, MP3, or WAV.",
    category: "audio",
    keywords: ["iphone", "m4r", "android", "alarm", "clip"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["convert-audio"],
  },
  {
    id: "audio-spectrogram",
    title: "Spectrogram & Loudness Analyzer (Bonus)",
    shortTitle: "Spectrogram",
    description: "Inspect high-resolution FFT waterfall spectrogram, peak/RMS/LUFS & stereo phase correlation.",
    category: "audio",
    badge: "Bonus",
    keywords: ["fft", "frequency", "waterfall", "lufs", "phase", "diagnostics"],
    acceptsMedia: ["audio", "video"],
    recommendedHandoffs: ["audio-equalizer", "audio-noise-reducer"],
  },

  // ════════════════════════════════════════════════════════════════════════
  // IMAGE TOOLS (26)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "image-editor-layers",
    title: "Image Editor (All-in-One Layer Canvas)",
    shortTitle: "Layer Editor",
    description: "Multi-layer canvas studio with Image, Text, Shape & Brush layers, blend modes, undo/redo & export.",
    category: "image",
    badge: "Layers",
    keywords: ["photoshop", "layers", "blend", "canvas", "composite"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "convert-image", "image-mockups-frames"],
  },
  {
    id: "crop-image",
    title: "Crop Image & Aspect Ratio Presets",
    shortTitle: "Crop Image",
    description: "Interactive draggable crop box with rule-of-thirds grid and 1:1, 4:5, 16:9, 3:2, A4 presets.",
    category: "image",
    keywords: ["trim", "cut", "aspect", "square", "instagram"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["resize-image", "compress-image"],
  },
  {
    id: "resize-image",
    title: "Resize Image (Pixels, % & Social)",
    shortTitle: "Resize Image",
    description: "Scale by exact pixels, percentage, or social media dimensions with aspect-ratio lock.",
    category: "image",
    keywords: ["scale", "dimensions", "width", "height", "social"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "convert-image"],
  },
  {
    id: "compress-image",
    title: "Compress Image (Lossless & Target KB)",
    shortTitle: "Compress Image",
    description: "Compress images to an exact target KB/MB size or quality slider with live before/after wipe.",
    category: "image",
    keywords: ["optimize", "shrink", "kb", "webp", "jpeg"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["convert-image", "image-exif-stripper"],
  },
  {
    id: "rotate-image",
    title: "Rotate & Straighten Image",
    shortTitle: "Rotate Image",
    description: "Rotate 90°/180° or straighten crooked horizons (-45° to +45°) with alignment grid & auto-crop.",
    category: "image",
    keywords: ["straighten", "horizon", "angle", "tilt", "90"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["crop-image", "compress-image"],
  },
  {
    id: "flip-image",
    title: "Flip / Mirror Image",
    shortTitle: "Flip Image",
    description: "Mirror horizontally, vertically, or create artistic kaleidoscope split-mirror reflections.",
    category: "image",
    keywords: ["mirror", "horizontal", "vertical", "reflection"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["crop-image", "compress-image"],
  },
  {
    id: "convert-image",
    title: "Convert Image Format",
    shortTitle: "Convert Image",
    description: "Convert JPG, PNG, WEBP, AVIF, HEIC, SVG & multi-size Windows ICO locally in browser.",
    category: "image",
    badge: "7 Formats",
    keywords: ["jpg", "png", "webp", "avif", "heic", "svg", "ico"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "favicon-icon-pack"],
  },
  {
    id: "remove-background",
    title: "Remove Background (Smart Cutout)",
    shortTitle: "Remove BG",
    description: "Automatic edge-aware background removal with tolerance/feather, manual refine brush & new backdrop.",
    category: "image",
    badge: "Cutout",
    keywords: ["transparent", "png", "cutout", "background", "alpha"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["image-mockups-frames", "image-editor-layers"],
  },
  {
    id: "upscale-image",
    title: "Image Upscaler / Enhance & Sharpen",
    shortTitle: "Upscale 4×",
    description: "Upscale 2×/3×/4× with multi-pass detail sharpening, local clarity & noise smoothing.",
    category: "image",
    badge: "2× – 4×",
    keywords: ["enhance", "hd", "4k", "sharpen", "clarity", "super resolution"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "image-filters-curves"],
  },
  {
    id: "image-filters-curves",
    title: "Filters, Tone Curves & 3D LUTs",
    shortTitle: "Filters & Curves",
    description: "Interactive RGB/Master Bezier Tone Curves, 8 sliders, .cube LUT importer & 20+ photo filters.",
    category: "image",
    badge: "RGB Curves",
    keywords: ["curves", "lut", "presets", "lightroom", "color", "exposure"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["image-visual-effects", "compress-image"],
  },
  {
    id: "image-visual-effects",
    title: "Visual Effects (Halftone, Oil, Sketch, Glitch)",
    shortTitle: "Visual Effects",
    description: "Transform photos with Vignette, Film Grain, Glitch, Duotone, Halftone Dots, Oil Paint & Sketch.",
    category: "image",
    keywords: ["halftone", "oil paint", "pencil sketch", "glitch", "duotone", "grain"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["image-mockups-frames", "compress-image"],
  },
  {
    id: "image-censor-blur",
    title: "Blur / Pixelate / Censor Tool",
    shortTitle: "Censor & Blur",
    description: "Redact sensitive faces, emails, or documents with draggable/brush Blur, Mosaic, or Blackout.",
    category: "image",
    keywords: ["pixelate", "mosaic", "redact", "face blur", "privacy"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["image-exif-stripper", "compress-image"],
  },
  {
    id: "image-annotate",
    title: "Drawing, Shapes & Annotation Tool",
    shortTitle: "Annotate",
    description: "Annotate screenshots with Arrows, Highlights, Callouts, Shapes, Freehand & Numbered Step Badges.",
    category: "image",
    keywords: ["arrows", "highlight", "callout", "steps", "screenshot", "draw"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["image-mockups-frames", "compress-image"],
  },
  {
    id: "image-text-templates",
    title: "Add Text & Typography Templates",
    shortTitle: "Typography",
    description: "Style headlines, badges & social quotes with preset typography templates, shadows & outlines.",
    category: "image",
    keywords: ["font", "poster", "quote", "headline", "typography"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["resize-image", "compress-image"],
  },
  {
    id: "image-watermark",
    title: "Add Watermark / Logo to Image",
    shortTitle: "Watermark",
    description: "Stamp text or logo watermarks at 9 anchor positions or across a diagonal tiled security grid.",
    category: "image",
    keywords: ["copyright", "logo", "tile", "brand", "stamp"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["batch-image-studio", "compress-image"],
  },
  {
    id: "image-magic-eraser",
    title: "Remove Watermark / Magic Object Eraser",
    shortTitle: "Magic Eraser",
    description: "Paint over unwanted objects, blemishes, or watermarks and heal via patch-diffusion inpainting.",
    category: "image",
    badge: "Inpaint",
    keywords: ["object removal", "heal", "clean", "watermark", "eraser"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["upscale-image", "compress-image"],
  },
  {
    id: "image-collage-grid",
    title: "Collage Maker & Instagram Grid Splitter",
    shortTitle: "Collage & Grid",
    description: "Build 2–9 photo collages or slice panoramas into 3×1 / 3×3 Instagram grids & carousels (ZIP).",
    category: "image",
    keywords: ["collage", "instagram grid", "carousel", "split", "tiles"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "image-mockups-frames"],
  },
  {
    id: "image-mockups-frames",
    title: "Round Corners, Circle Crop & Device Mockups",
    shortTitle: "Mockups & Frames",
    description: "Apply rounded/circle/squircle masks, shadows & macOS/Browser/iPhone/Polaroid mockup frames.",
    category: "image",
    badge: "Mockups",
    keywords: ["rounded", "circle", "avatar", "iphone", "browser", "shadow"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "qr-gradient-studio"],
  },
  {
    id: "image-bw-color-replace",
    title: "B&W / Grayscale & Color Replace Tool",
    shortTitle: "Color Replace",
    description: "Channel-mix B&W, create selective Color Splash, or swap any picked hue while keeping shading.",
    category: "image",
    keywords: ["grayscale", "recolor", "hue swap", "color splash", "bw"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["image-filters-curves", "compress-image"],
  },
  {
    id: "image-color-palette",
    title: "Color Picker & Palette Extractor",
    shortTitle: "Palette Picker",
    description: "Pick pixel-exact HEX/RGB/HSL/CMYK colors and extract dominant K-Means palettes as CSS/JSON/PNG.",
    category: "image",
    keywords: ["eyedropper", "hex", "swatch", "theme", "dominant colors"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["qr-gradient-studio", "color-blindness-sim"],
  },
  {
    id: "meme-generator",
    title: "Meme Generator",
    shortTitle: "Meme Maker",
    description: "Create Classic Impact, Modern White-Bar Caption, or Multi-Panel memes and copy straight to clipboard.",
    category: "image",
    keywords: ["meme", "impact", "caption", "funny", "social"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "gif-text-filters"],
  },
  {
    id: "image-pdf-bridge",
    title: "Image to PDF / PDF to Image",
    shortTitle: "Image ↔ PDF",
    description: "Combine images into A4/Letter/Fit PDFs or render PDF pages into crisp PNG/JPG/WEBP ZIPs.",
    category: "image",
    keywords: ["pdf", "jpg to pdf", "pdf to png", "convert", "pages"],
    acceptsMedia: ["image", "pdf"],
    recommendedHandoffs: ["compress-image", "batch-image-studio"],
  },
  {
    id: "image-exif-stripper",
    title: "EXIF Metadata Viewer & Stripper",
    shortTitle: "EXIF Stripper",
    description: "Inspect camera, lens & GPS location tags hidden in photos and wipe them completely for privacy.",
    category: "image",
    badge: "Privacy",
    keywords: ["exif", "gps", "camera", "privacy", "strip", "metadata"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["compress-image", "media-inspector"],
  },
  {
    id: "batch-image-studio",
    title: "Batch Image Resizer, Watermarker & Converter",
    shortTitle: "Batch Images",
    description: "Process dozens of images at once — resize, watermark, strip EXIF, convert format & download ZIP.",
    category: "image",
    badge: "Bulk ZIP",
    keywords: ["bulk", "multiple", "zip", "resize", "watermark", "convert"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["batch-renamer-converter"],
  },
  {
    id: "favicon-icon-pack",
    title: "Favicon & PWA App Icon Pack (Bonus)",
    shortTitle: "Favicon Pack",
    description: "Generate multi-res favicon.ico, Apple Touch, Android 192/512 PNGs, site.webmanifest & HTML tags.",
    category: "image",
    badge: "Bonus",
    keywords: ["favicon", "ico", "pwa", "manifest", "app icon", "web"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["convert-image", "compress-image"],
  },
  {
    id: "color-blindness-sim",
    title: "Color Blindness & WCAG Checker (Bonus)",
    shortTitle: "Accessibility",
    description: "Preview images under Protanopia, Deuteranopia, Tritanopia & Achromatopsia + WCAG contrast check.",
    category: "image",
    badge: "Bonus",
    keywords: ["accessibility", "wcag", "daltonism", "contrast", "a11y"],
    acceptsMedia: ["image"],
    recommendedHandoffs: ["image-color-palette", "image-bw-color-replace"],
  },

  // ════════════════════════════════════════════════════════════════════════
  // GIF & UTILITY TOOLS (10)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "gif-maker",
    title: "GIF Maker (Video & Images to GIF)",
    shortTitle: "GIF Maker",
    description: "Build animated GIFs from video clips or ordered image sequences with custom FPS, delay & palette.",
    category: "gif-utility",
    badge: "Animator",
    keywords: ["gif", "create", "frames", "slideshow", "animation"],
    acceptsMedia: ["video", "image"],
    recommendedHandoffs: ["gif-optimize", "gif-text-filters", "gif-speed-reverse"],
  },
  {
    id: "gif-optimize",
    title: "Crop, Resize, Rotate & Compress GIF",
    shortTitle: "Optimize GIF",
    description: "Shrink heavy GIFs via color quantization, frame decimation, cropping, resizing & rotation.",
    category: "gif-utility",
    keywords: ["compress", "crop", "resize", "rotate", "smaller gif"],
    acceptsMedia: ["gif"],
    recommendedHandoffs: ["gif-speed-reverse", "gif-text-filters"],
  },
  {
    id: "gif-speed-reverse",
    title: "Change GIF Speed, Loop & Reverse",
    shortTitle: "GIF Speed/Loop",
    description: "Adjust playback speed (0.25×–4×), finite or infinite loop count, reverse & boomerang bounce.",
    category: "gif-utility",
    keywords: ["speed", "reverse", "boomerang", "loop count", "fast"],
    acceptsMedia: ["gif"],
    recommendedHandoffs: ["gif-optimize", "gif-split-frames"],
  },
  {
    id: "gif-text-filters",
    title: "Add Text & Filters to GIF",
    shortTitle: "GIF Text & FX",
    description: "Burn animated meme captions, stickers & color grading filters across every frame of a GIF.",
    category: "gif-utility",
    keywords: ["caption", "meme gif", "filters", "text"],
    acceptsMedia: ["gif"],
    recommendedHandoffs: ["gif-optimize", "gif-speed-reverse"],
  },
  {
    id: "gif-split-frames",
    title: "Split GIF into Individual Frames",
    shortTitle: "Split GIF",
    description: "Extract every frame of an animated GIF with frame delays and download individual PNGs or ZIP.",
    category: "gif-utility",
    keywords: ["extract", "frames", "png", "unpack", "zip"],
    acceptsMedia: ["gif"],
    recommendedHandoffs: ["sprite-sheet-studio", "gif-maker"],
  },
  {
    id: "media-inspector",
    title: "Media Metadata & Codec Inspector",
    shortTitle: "Codec Inspector",
    description: "Deep binary inspector for MP4/MOV atoms, WebM EBML, EXIF/GPS, ID3, FLAC, codecs & SHA-256.",
    category: "gif-utility",
    badge: "Deep Scan",
    keywords: ["metadata", "codec", "exif", "id3", "mp4", "sha256", "probe"],
    acceptsMedia: ["any"],
    recommendedHandoffs: ["image-exif-stripper", "convert-video", "convert-audio"],
  },
  {
    id: "qr-gradient-studio",
    title: "QR Code & Gradient Background Studio",
    shortTitle: "QR & Gradients",
    description: "Design custom QR codes with embedded logos (PNG/SVG) & procedural mesh/radial gradient wallpapers.",
    category: "gif-utility",
    keywords: ["qr", "wallpaper", "gradient", "mesh", "background", "svg"],
    acceptsMedia: ["image", "none"],
    recommendedHandoffs: ["image-mockups-frames", "remove-background"],
  },
  {
    id: "batch-renamer-converter",
    title: "Batch File Renamer & Converter",
    shortTitle: "Batch Renamer",
    description: "Rename dozens of files with regex, prefix/suffix, numbering & case rules + format conversion ZIP.",
    category: "gif-utility",
    keywords: ["rename", "regex", "bulk", "numbering", "zip"],
    acceptsMedia: ["any"],
    recommendedHandoffs: ["batch-image-studio"],
  },
  {
    id: "sprite-sheet-studio",
    title: "Sprite Sheet Packer & Slicer (Bonus)",
    shortTitle: "Sprite Sheet",
    description: "Pack animation frames or GIFs into a 2D game sprite sheet (+ JSON/CSS atlas) or slice one back.",
    category: "gif-utility",
    badge: "Bonus",
    keywords: ["spritesheet", "gamedev", "atlas", "tiles", "animation"],
    acceptsMedia: ["image", "gif"],
    recommendedHandoffs: ["gif-maker", "gif-split-frames"],
  },
  {
    id: "media-compare-base64",
    title: "Media Diff Slider & Base64 Tool (Bonus)",
    shortTitle: "Compare & B64",
    description: "Interactive A/B wipe comparator for images/videos plus instant Media ↔ Base64 Data URI converter.",
    category: "gif-utility",
    badge: "Bonus",
    keywords: ["compare", "diff", "before after", "base64", "data uri"],
    acceptsMedia: ["any"],
    recommendedHandoffs: ["compress-image", "media-inspector"],
  },
];

export function detectMediaKind(file: File): MediaKind {
  const mime = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();
  if (mime === "image/gif" || name.endsWith(".gif")) return "gif";
  if (mime.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(name)) {
    return "video";
  }
  if (mime.startsWith("audio/") || /\.(mp3|wav|m4a|m4r|ogg|flac|aac|opus)$/i.test(name)) {
    return "audio";
  }
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (
    mime.startsWith("image/") ||
    /\.(png|jpe?g|webp|avif|heic|heif|svg|ico|bmp)$/i.test(name)
  ) {
    return "image";
  }
  return "any";
}

export function getToolById(id: ToolId): ToolDefinition | undefined {
  if (id === "select") return undefined;
  return TOOL_REGISTRY.find((t) => t.id === id);
}

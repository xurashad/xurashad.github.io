# Thematic Image Generation Guide

## General Targets (Apps, Datasets, Blogs, Science Projects, etc.)

A thematic background image for a standard target (app/dataset/blog/... etc.) is generated as follows:
1. Image dimensions: 16:9.
2. Prompt: Describe the target in some sentences.
3. Theme: blue-to-violet gradient cosmic celestial colours.
4. Enhance the prompt and make it elegant.
5. Make sure that the background is correct and makes sense.
6. Rename the generated image as the title of the target.
7. Put the image in the specific folder in `public\images`.

---

## Palestine-Related Targets

Images for Palestine and its subpages (e.g., `/projects/palestine` and everything inside it) use a dedicated cultural heritage theme **instead of** the default blue-to-violet cosmic celestial palette.

1. **Image dimensions:** 16:9 widescreen.
2. **Prompt:** Describe the specific subject in a few clear, evocative sentences rooted in Palestinian history, craft, geography, or scholarship.
3. **Color palette (NOT cosmic blue-violet):** Anchor the scene in authentic Palestinian heritage tones:
   - **Pomegranate Crimson:** `#A8202A`
   - **Olive Grove Green:** `#4A5D3F`
   - **Antique Bethlehem Gold:** `#C49238`
   - **Obsidian Charcoal:** `#1B1815`
   - **Heritage Indigo:** `#1E283A`
   - **Warm Hand-Woven Ivory Linen:** `#F7F3EC`
   - *(Optional dark-mode accents for moody or low-key backdrops: `#110D0C` obsidian ground, `#E04550` crimson, `#7CA064` olive, `#E0B45A` gold, `#F5EFE6` ivory.)*
4. **Visual vocabulary & motifs:** Draw from museum-editorial craft and authentic cultural imagery, such as:
   - Tatreez geometric cross-stitch diamonds, eight-pointed Bethlehem stars, and Ramallah cypress motifs.
   - Carved Jerusalem limestone arches, sunlit courtyards, and historic stonework.
   - Terraced ancient olive groves, silver-green leaves, and Mediterranean coastal or hillside horizons.
   - Hand-woven linen, silk embroidery threads, antique brass artisan tools, leather-bound volumes, calligraphy reed pens, and aged parchment cartography (without legible writing).
5. **Lighting & atmosphere:** Use golden-hour Mediterranean sunlight, warm gallery lantern lighting, or soft directional museum lighting with rich natural textures and balanced negative space so overlaid card typography stays legible.
6. **Strict exclusions (no text or clutter):** Strictly **no** text, Arabic or English letters, readable place names, numbers, dates, slogans, watermarks, logos, signatures, or UI elements anywhere in the image.
7. **Enhance & refine:** Polish the prompt so it reads as refined, respectful, cohesive, and museum-quality—avoid clichés or modern stock-photo aesthetics.
8. **Verify visually:** Inspect the generated image before saving to confirm accurate aspect ratio (16:9), authentic heritage palette, clean cultural representation, and zero stray text or artifacts.
9. **Naming:** Save as `.jpg` using the lowercase kebab-case (slugified) title of the target (for example: `palestine.jpg`, `palestinian-embroidery-tatreez.jpg`, `palestine-in-literature.jpg`, `historical-maps-of-palestine.jpg`).
10. **Placement:** Place project backdrops in `public\images\projects_backgrounds\` (or the target's corresponding folder under `public\images`).

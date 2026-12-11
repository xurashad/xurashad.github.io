# Rashad Hamidi — Personal Website

Personal website and academic portfolio of **Rashad Hamidi**, PhD researcher in Mathematical and Theoretical Physics at Durham University, hosted at [xurashad.github.io](https://xurashad.github.io/).

## Highlights

- **Academic & Research**: Interactive CV (with full and short PDFs generated automatically from [`public/cv/cv.json`](public/cv/cv.json)), documents, datasets, and curated physics and mathematics resources.
- **Web Apps (`/apps`)**: Over 25 interactive browser tools across:
  - *Science & Math*: WeTeX, Graphing Calculator, Fractal Explorer, Feynman Diagram, Particle Physics, Periodic Table, Sequences, Earth Explorer, Stellarium, and Celestia.
  - *Productivity & Creative*: Markdown Studio, Website Builder, PDF Tools, Media Tools, Image Editor, AI Chatbot, Image Generator, Unicode, QR Generator, Base64, Plagiarism Checker, Font Generator, and Hisab al-Jummal.
  - *Games*: Chess and 2048.
- **Writing & Creative**: Blog, AI art and music galleries, Palestine, personal, and contact pages.
- **Accounts**: Optional authentication and user account features powered by Supabase.

## Tech Stack

Next.js (App Router, static export deployed to GitHub Pages), React, TypeScript, Tailwind CSS, Framer Motion, Three.js / React Three Fiber, KaTeX, and Supabase.

## Local Development

```bash
npm install
npm run dev
```

Available scripts:

- `npm run dev` — generates CV PDFs and starts the local development server at [http://localhost:3000](http://localhost:3000).
- `npm run build` — generates CV PDFs and builds the static export in `out/`.
- `npm run lint` — runs ESLint.

For optional authentication, database, and image generation setup, see [`docs/AUTH_DATABASE_GUIDE.md`](docs/AUTH_DATABASE_GUIDE.md) and [`docs/IMG_GEN_GUIDE.md`](docs/IMG_GEN_GUIDE.md).

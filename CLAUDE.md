# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build Commands

All commands must be run from the `src/` directory (not project root):

```bash
cd src
npm run dev      # Start dev server at http://localhost:4321
npm run build    # Build production site to src/dist/
npm run preview  # Preview built site locally
```

## Architecture

**Stack:** Astro 5 static site generator with Tailwind CSS and TypeScript (strict mode)

**Project Layout:**
- `src/` - Application root containing package.json and Astro config
- `src/src/pages/` - File-based routing (`.astro` files become routes automatically)
- `src/src/pages/golden-sword/` - Part One (June 2026). Call it "Part One" on the site, not "archive". Keep the text as is; pages pass `archive` to BaseLayout
- `src/src/components/` - Reusable Astro components; `components/golden-sword/` is only for the archive
- `src/src/layouts/` - BaseLayout wraps all pages
- `src/src/data/event.json` - Event name, date, price, venue and what's included. Change these here, not in pages
- `src/src/data/nav.json` - Page groups used by the menu dropdowns and the footer
- `src/src/data/theaters.json` - Acts and theaters for Part Two (`golden-sword.json` is Part One)
- `src/src/styles/global.css` - Stone texture, Tailwind directives and shared classes
- `src/scripts/build-photos.mjs` - Regenerates `public/photos/`, gallery thumbnails, illustrations, transparent logo and share image (`node scripts/build-photos.mjs`)
- `src/scripts/build-lore.mjs` - Draws the ink-on-parchment pictures for `/lore` in `public/lore/` (needs Chrome; pass scene names to redraw only those)
- `src/scripts/build-maps.mjs` - Draws the two story maps in `public/maps/` (needs Chrome; edit labels and positions in the script)

**Routing:** File structure maps to URLs (e.g., `pages/theaters/[id].astro` → `/theaters/the-wall`). Old URLs are redirected in `astro.config.mjs`.

## Tailwind Theme

Weathered slate palette defined in `src/tailwind.config.mjs`:
- `dnd-bg`, `dnd-bg-secondary` - Slate backgrounds
- `dnd-primary` - Gold accent
- `dnd-secondary` - Soft red, readable as text on slate
- `theater-pass`, `theater-wall`, `theater-east`, `theater-west` - Theater colors (the other `theater-*` colors belong to the archive)

Custom fonts: Cinzel (headings), Source Sans Pro (body)

## Deployment

AWS Amplify auto-deploys from main branch. Config in `amplify.yml`:
- Node 22, builds from src/ directory
- Output: `src/dist/`

## Campaign Context

Legendary DnD runs multi-table D&D events. The current event is "The Siege of Alandor Keep" (Part Two), a 3-act fortress defence with 4 theaters: Mountain Pass, The Wall, East Keep and West Keep. The fortress is beside Athkatla, across from the Alandor River. Lore is in `siege-of-alandor-keep.md`. Part One, "Operation Golden Sword", is in `story-outline.md` and `enemies-guide.md`.

## Content Style

- Plain language for people new to D&D. No emoji. Avoid AI-sounding copy. The exception is `/lore`, which is written as a traditional fantasy chronicle.
- Prefer real event photos. The only AI art outside the archive is the hero banner, the Athkatla city view and the enemy portraits. The two `alandor-keep-*` photos show the real model with an added landscape, so say so in the caption. Several terrain pictures in `public/images/` are AI-edited, so keep them in the archive.
- The live domain is https://legendarydnd.ca. The fortress model is about 14' wide, 6' deep and 3' tall, with a mountain backdrop about 5' tall planned. Don't state size records as fact.
- No Tolkien names or phrases (Hornburg, Helm's Deep, Deeping Wall).

# TNAMECH — Catalog grid and video patch

This patch intentionally contains only three files from the existing GitHub Pages site:

- `index.html`
- `commerce.css`
- `experience.js`

## Install

1. Open the existing repository `cyxval/tnamech-commercial-website`.
2. In the repository root, replace these three files with the files from this patch.
3. Do not replace or delete any other files.
4. Commit the changes to `main` and wait for GitHub Pages to publish.
5. Open the site with a cache-busting query, for example `https://cyxval.github.io/tnamech-commercial-website/?v=catalog-video-5`.

## What this patch changes

- Product grid: 2 columns on phones (including 320px-wide layouts), 3 columns on tablets / medium screens, 4 columns on desktop.
- Product cards use consistent image ratios, card structure, text area and add-to-cart button placement.
- Floating order button hides while the product catalog is on screen, then returns after leaving the catalog.
- Replaces the stuck atelier-film video with a Pexels clip showing a pastry chef decorating chocolate cookies.
- Improves video playback handling: one active video at a time on smaller screens, pauses offscreen videos, and falls back to the poster if playback stalls or frames stop rendering.

No product data, prices, category definitions, cart logic, translations, Supabase settings, admin files, visual brand palette, fonts or other page sections are changed by this patch.

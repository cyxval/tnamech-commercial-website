# TNAMECH catalog + hero video patch

This patch is intentionally small and must be applied to the **repository root**.

## Replace / upload only these files

1. Replace the existing root `index.html` with the `index.html` in this patch.
2. Upload the new root file `catalog-grid-final.css` beside `index.html`.

Do not replace `config.js`, `backend.js`, `app.js`, `studio-room.html`, `studio.js`, `commerce.css`, `experience.js`, SQL migrations, or any Supabase secrets/configuration.

The new stylesheet is linked after all existing stylesheets with a fresh version query. This explicitly forces the product grid to use 2 columns on phones (including 320px widths), 3 columns on 761–1199px screens, and 4 columns from 1200px upwards. It does not alter product data or catalog behavior.

The hero media block now uses Pexels video 5453499 (Fabi Arts): 720 × 1456, 15 seconds, 29.97 FPS. The static poster comes from the clip preview; the prior local GIF remains a fallback if the poster cannot load. The existing `.scene-video` playback controller in `experience.js` is retained.

After upload, use a hard refresh on the phone (Safari: close the tab, reopen the URL; if the old CSS persists, clear website data/cache once). The new CSS URL contains a new cache-busting version.

# TNAMECH × AVERO PROJECT — Commercial GitHub Pages build

Premium Armenian / English artisan bakery storefront for TNAMECH, with a mobile-first catalogue and a separate AVERO control room. The repository is static and publishes directly from GitHub Pages. The production backend is integrated as a ready-to-configure Supabase service; credentials are intentionally not included.

## Publish the website

1. Create/open the GitHub repository.
2. Upload **all contents of this folder** into the repository root. `index.html` must be at root.
3. Commit to `main`.
4. In **Settings → Pages**, select **Deploy from a branch → main → /(root)**.
5. The site will be available at `https://OWNER.github.io/REPOSITORY/`.

No VPS, npm build, Node hosting or custom domain is required for the public storefront. The shared database, authentication, Edge Function and media bucket are hosted as managed Supabase services; this is a cloud backend, not a self-managed VPS.

## Storefront

- Editorial TNAMECH floral/patisserie design and motion details.
- Armenian / English language switch.
- Responsive desktop, tablet and mobile layouts.
- Product catalogue with filters, search, sort, favorites, quick-view and basket.
- Each product card has a full-width **Ավելացնել / Add** action underneath its name, category and price; controls remain within their own card on mobile.
- Individual and corporate order requests.
- Six viewport-aware video scenes with posters/fallbacks and reduced-motion handling.
- Clickable AVERO Instagram signature in the footer.

## Cloud backend (ready; activate after the owner creates the project)

The frontend includes `backend.js`, which connects to Supabase when `config.js → backend.url` and `backend.publishableKey` are filled in. Before those credentials and the Edge Function are deployed, the site is in showcase mode; test requests are not delivered to the bakery. After setup, all visitors share the same catalogue and every accepted request is inserted into the shared database. Email alerts are enabled by configuring Resend secrets.

Supabase integration includes:

- Shared Postgres catalogue and order database.
- Supabase Auth for the admin account.
- RLS policies that expose active products publicly but restrict order records and catalogue changes to admin users.
- Shared Storage bucket `product-media` for centrally stored product images.
- Edge Function `submit-order` for validated public order submission, honeypot, rate-limit check and server-side insert.
- Order persistence to the shared database and real-time admin delivery. For direct email alerts, configure the Resend secrets described in `SUPABASE-SETUP.md`; without Resend, orders remain stored in the shared database and appear in the admin panel.
- Realtime updates for products/orders in the admin panel.

See `SUPABASE-SETUP.md` and the `supabase/` folder. Supabase URL + publishable key are public client configuration. Never commit a service-role key, secret key, Resend key or database password.

## AVERO Control Room

Open `studio-room.html` directly after backend activation. It is not linked in public navigation and uses `noindex`. It remains locked until Supabase is configured; no demo password or legacy local-session bypass is shipped in the public source. After setup, login uses email/password and checks the server-issued `app_metadata.role = admin` claim. Database RLS enforces access even if someone discovers the direct URL.

Features include dashboard, shared catalogue CRUD, image upload to Storage, order status management, CSV/JSON exports, backup and restore. The initial catalogue can be uploaded to Storage from the **Загрузить стартовый каталог в облако** button after the database is configured and the admin account is signed in.

## Key files

- `index.html`, `app.js` — storefront.
- `studio-room.html`, `studio.js`, `studio.css` — separate control room.
- `backend.js` — Supabase browser adapter.
- `config.js` — public configuration placeholders. Only the publishable key belongs here.
- `catalog-data.js` — starting catalogue (13 preview items; confirm real product details with TNAMECH).
- `supabase/migrations/` — schema, RLS, Storage and seed SQL.
- `supabase/functions/submit-order/index.ts` — server-side order endpoint.
- `SUPABASE-SETUP.md` — step-by-step backend activation.
- `ASSET-SOURCES.md` — asset source and licence notes.

## Before production

Replace stock photos/videos with TNAMECH-approved originals. Confirm real product details, prices, phone/email, delivery/pickup terms, payment methods, ingredient/allergen information and privacy text. Configure the Supabase project, admin user, Edge Function secrets, and Resend email alert. Test a real order end-to-end and delete test records before accepting customer data.

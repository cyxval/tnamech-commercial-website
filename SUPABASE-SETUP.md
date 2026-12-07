# TNAMECH backend activation (Supabase)

This repository stays hosted on GitHub Pages. The managed backend is Supabase (Postgres + Auth + Storage + Edge Functions); no VPS or custom domain is required. The backend is fully integrated in the frontend code, but it remains inactive until a real Supabase project is created and its public URL/key are added to `config.js`.

## 1. Create a Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Save the database password in a password manager.
3. Open **Project Settings → API** (or API Keys) and copy the Project URL and the **publishable** key (legacy `anon` key is also supported).
4. Do not copy a `secret` or `service_role` key into the GitHub repository.

A default `https://OWNER.github.io/REPOSITORY/` address is enough; no custom domain is needed.

## 2. Create the database and policies

In **SQL Editor**, run these files in order:

1. `supabase/migrations/20261207000100_tnamech_schema.sql`
2. `supabase/migrations/20261207000200_seed_catalog.sql`

The first migration creates:

- `products` — shared TNAMECH catalogue;
- `orders` — shared customer enquiries and status tracking;
- Row Level Security policies;
- the public-read / admin-write `product-media` Storage bucket;
- Realtime publication for the catalogue and orders.

The second migration inserts the 13 starting product records. It does not set real prices; prices remain “by request”.

## 3. Create the administrator login

1. Open **Authentication → Users → Add user** and create the owner's email/password.
2. Copy the email used for the new account.
3. In SQL Editor, run the command below after replacing the email:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'OWNER_EMAIL_HERE';
```

4. Turn off public sign-ups in **Authentication → Settings**. Only the account created by the owner should be able to log in.
5. Sign in again after assigning the role. Admin permissions are read from the server-issued `app_metadata.role` claim and enforced by RLS; users cannot grant this role to themselves from the browser.

## 4. Deploy the order endpoint

The function lives in `supabase/functions/submit-order/index.ts`. It validates the form, checks consent, validates the current product IDs/availability and quantities against the database, applies a basic per-IP rate limit and honeypot check, saves the order with a server-only key, and optionally sends an email alert through Resend.

Install the Supabase CLI, then run from the repository root:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy submit-order
```

`supabase/config.toml` sets `verify_jwt = false` for this public customer endpoint. The function still validates the allowed website Origin, payload, products, consent, honeypot and request rate. Admin database access remains protected by Auth + RLS.

In **Project Settings → Edge Functions → Secrets** (or with `supabase secrets set`), configure:

| Secret | Required | Value |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` | Yes | Server-only key from Supabase API settings. Never put it in `config.js` or GitHub. |
| `ALLOWED_ORIGINS` | Yes | Exact GitHub Pages origin, e.g. `https://OWNER.github.io` (origin only; no repository path). |
| `RATE_LIMIT_SALT` | **Required** | Random secret string, at least 32 characters. The endpoint fails closed if rate-limit protection is not configured. |
| `RESEND_API_KEY` | Recommended for email alerts | Resend API key. |
| `ORDER_NOTIFICATION_EMAIL` | Recommended for email alerts | Inbox where new order alerts should arrive. |
| `RESEND_FROM` | Recommended for email alerts | Verified sender, e.g. `TNAMECH Orders <orders@your-verified-domain>`. |

Every accepted order is saved to the shared database and appears in the authenticated admin panel. For immediate email delivery to the bakery inbox, configure `RESEND_API_KEY`, `ORDER_NOTIFICATION_EMAIL` and a verified sender in `RESEND_FROM`. Without Resend, the order is still safely stored in the shared database, but no email alert is sent. The `notification_status` field records the delivery state.

## 5. Connect the GitHub Pages frontend

Edit only the `backend` object in `config.js`:

```js
backend: {
  provider: "supabase",
  url: "https://dgnwvdiyleorebwnjeqf.supabase.co",
  publishableKey: "YOUR_SUPABASE_PUBLISHABLE_KEY",
  storageBucket: "product-media",
  orderFunction: "submit-order"
}
```

The publishable/anon key is intended for browser use **only with the RLS policies from this repository**. Do not add service-role/secret keys to any frontend file.

Commit the files to the GitHub repository and keep GitHub Pages on `main → /(root)`. When the frontend reloads, it reads the catalogue from Supabase. Customer orders are submitted to the Edge Function and inserted into the shared `orders` table.

## 6. Move all initial product photos into shared Storage

After connecting Supabase and signing into `studio-room.html` as an administrator:

1. Open **Каталог**.
2. Click **Загрузить стартовый каталог в облако**.
3. The panel uploads the local starting product images to `product-media` and updates each matching product row with its public Storage URL/path.

If the database is empty, this action creates the initial catalogue and uploads images. If the SQL seed has already been run, it only migrates matching `assets/...` image paths to Storage; existing product titles, descriptions, prices and availability are not overwritten.

New images added from the control room are resized in the browser and uploaded directly to the same shared Storage bucket. Their public URL is written to the product row.

## 7. Verify before accepting customer data

- Open the public website on a phone and desktop; product cards should show the Add button below each product.
- Add a product to the basket and submit a test request using a test phone number.
- Confirm the row appears in **Table Editor → orders**.
- Sign into `studio-room.html`; the same request should appear in the control room on any device with the admin account.
- Change the order status and confirm it persists after refresh.
- Upload a test product image and confirm the Storage object and product URL are created.
- Configure Resend and verify the email alert before using it for live orders.

Delete test customer records before launch. Confirm the bakery's real prices, phone number, email, delivery/pickup rules, ingredient/allergen information and privacy notice with TNAMECH.

## Security model

- Public visitors can read only active products.
- Public visitors cannot directly read, update or insert orders.
- Orders are inserted by the Edge Function using a server-only key.
- Only authenticated users with `app_metadata.role = admin` can read/manage orders, edit products or upload/delete product images.
- Storage images are public-read because product photos are public assets; upload and delete remain admin-only.
- The admin URL is not linked from the storefront and is marked `noindex`, but the real barrier is Supabase Auth + database RLS, not URL secrecy.

## Cost / no VPS requirement

Supabase Free can be used for initial wiring and acceptance testing, within its current quotas. At the time this project was prepared, its Free plan includes 500 MB database, 1 GB file storage and 50,000 monthly active users, but inactive Free projects can pause after one week. Supabase Pro starts at $25/month and avoids that Free inactivity pause; check the live pricing page before commercial production. The static GitHub Pages frontend does not require a VPS or custom domain, but the shared database and order endpoint still run on the managed Supabase cloud service. No traditional VPS is required for this architecture.

Official references:
- https://supabase.com/pricing
- https://supabase.com/docs/guides/database/secure-data
- https://supabase.com/docs/guides/functions/quickstart
- https://supabase.com/docs/guides/functions/secrets

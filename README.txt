TNAMECH ADMIN CONNECTION PATCH

Replace ONLY these four files in the root of your GitHub repository:
- config.js
- studio-room.html
- studio.js
- backend.js

Keep all other files and folders unchanged.
Commit the changes to branch main.

config.js contains only the Supabase Project URL and public publishable key.
It does NOT contain the Supabase secret/service_role key or database password.

After the GitHub Pages deployment finishes, open:
https://cyxval.github.io/tnamech-commercial-website/studio-room.html?v=login-fix-1
Use the Supabase Auth account email and password. If role was assigned after the user had already signed in, sign out and sign in again to obtain a fresh access token.

If sign-in then reports a database/RLS/Edge Function error, copy the exact message. Do not share passwords, secret keys, or service_role keys.

# BBO ONLINE: setup on Android (use Chrome)
All files sit in one folder (no subfolders, no build step).

| File | Purpose |
|---|---|
| index.html, style.css, app.js | Website, player, ticker, Azan |
| admin.html, admin.js | Admin dashboard |
| config.js | Your Supabase URL and public key |
| supabase.sql | Database, security rules, storage |
| sw.js | Azan notification |
| logo.png | Logo cropped from your reference |

## 1. Supabase
1. supabase.com → New project (Free).
2. SQL Editor → paste all of supabase.sql → Run (once only).
3. Authentication → Users → Add user (your email, strong password, auto-confirm). Copy its User UID.
4. SQL Editor → run: `insert into admins values ('YOUR-USER-UID');`
5. Authentication → Sign In / Providers → turn off "Allow new users to sign up".
6. Project Settings → API (Keys): copy the Project URL and the anon/publishable key.

## 2. GitHub
1. Extract the ZIP with the Files app.
2. github.com → + → New repository → bbo-online → Create.
3. Tap "uploading an existing file" → select ALL extracted files → Commit changes. (Use Chrome's "Desktop site" if the button is missing.)
4. Open config.js → pencil icon → paste URL and key between the quotes → Commit.

## 3. Cloudflare Pages
1. dash.cloudflare.com → Workers & Pages → Create → choose **Pages** → Connect to Git → bbo-online.
2. Framework preset: None. Build command: empty. Build output directory: `/`.
3. Save and Deploy. Your site is https://PROJECT.pages.dev, admin is /admin.html.

## 4. First use
1. Admin → Channels → add your authorised https .m3u8 links.
2. Admin → Azan → upload a full Azan MP3 (none is included).
3. On the website tap **আজান চালু করুন** each time you open it.

## Good to know
- Azan works only while the site is open. Keep the screen on; Android may pause background tabs.
- Web Push for a closed browser is not included (it needs a push server). Notifications work while the site is open.
- A stream must be https and allow CORS, or the browser blocks it.
- Compare prayer times with your local mosque.
- Free Supabase projects pause after about a week without activity; restore from the dashboard.
- The test stream shows only until config.js is filled in.

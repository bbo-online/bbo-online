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

## 4. Website menu and automatic refresh
- The three-dot (⋮) menu contains the channel categories and the Admin login link.
- Bangladesh date/time and the scrolling ticker are already part of the page.
- The page refreshes channel/headline data from Supabase every 60 seconds. Add or edit ticker headlines in Admin → headlines.
- Important: this refresh does NOT generate AI news. Automatic AI headline generation and source verification need a separately deployed secure server function and an AI API key; do not put an AI secret key in app.js or config.js.

## 5. First use
1. Admin → Channels → add a channel/video name and either a direct video URL or an authorised https .m3u8 URL. YouTube, Facebook (public/embed-enabled videos), Vimeo, MP4 and M3U8/HLS URLs are supported. Platform privacy, region and embed restrictions may prevent some videos from playing.
2. To upload from your phone, choose an MP4 file in the optional “Upload MP4” field. Upload size is governed by your Supabase project/storage plan settings. Removing the browser-side 50 MB check does not increase the server-side limit. Supabase Free storage and bandwidth are limited; for larger uploads, configure an external object-storage service such as Cloudflare R2 first.
2. Admin → Azan → upload a full Azan MP3 (none is included).
3. On the website tap **আজান চালু করুন** each time you open it.

## 6. Good to know
- Azan works only while the site is open. Keep the screen on; Android may pause background tabs.
- Web Push for a closed browser is not included (it needs a push server). Notifications work while the site is open.
- A stream must be https and allow CORS, or the browser blocks it.
- Compare prayer times with your local mosque.
- Free Supabase projects pause after about a week without activity; restore from the dashboard.
- The test stream shows only until config.js is filled in.

## 7. AI headline automation (new)
The AI news feature is an optional secure server function. It does NOT run in `app.js` and the OpenAI key must never be placed in `config.js`.

1. In Supabase SQL Editor, run the original `supabase.sql` first if this is a new project.
2. Run the schema part of `ai-news-setup.sql`. Before running its final scheduler section, replace `YOUR_PROJECT_REF` and the cron secret placeholders with your own values. Use the same long random value for `BBO_CRON_SECRET` in the Edge Function secrets and in Vault. Do not run the placeholder lines unchanged.
3. In Supabase → Edge Functions, create a function named `ai-news` and paste `supabase/functions/ai-news/index.ts`. Set secrets: `OPENAI_API_KEY`, `BBO_CRON_SECRET`, and optionally `OPENAI_MODEL` (default: `gpt-6.3-astra`). Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions.
4. Deploy the function. Keep `verify_jwt = false` for this function because it authenticates the scheduled call using the private `x-cron-secret` header instead.
5. In `ai-news-setup.sql`, replace the project URL and cron secret placeholders, then run the Vault + `cron.schedule` section once. It calls the function every 15 minutes.
6. In Admin → headlines, review rows marked `pending`; change Status to `published` to approve or `rejected` to discard. Public visitors only see `published` headlines.

The first version uses BBC বাংলা, DW বাংলা and VOA বাংলা RSS endpoints. RSS availability/format can change. Automatic publishing requires at least two distinct source domains and AI confidence of 0.85; otherwise the headline waits for Admin review. This is a cautious corroboration rule, not a guarantee of truth. Check original source links before approving sensitive or breaking claims. OpenAI API usage may incur charges; set a usage limit in your API billing dashboard.

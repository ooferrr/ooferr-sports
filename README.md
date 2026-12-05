# Ooferr Sports website

A Next.js site with Roblox sign-in, leagues, fixtures, standings, stats, news, a Plus hub (YouTube), a Staff hub with News, Broadcaster and Head roles, and an Owner hub. The supplied JLeague Sans font family is bundled locally in `public/fonts`.

**What you need (all free):** a computer, a GitHub account, a Supabase account, a Netlify account, and a Roblox account that is ID-verified.

---

## Part 1: Run it on your own computer

### 1. Install the tools
1. Install **Node.js** (the "LTS" version) from nodejs.org.
2. Install **Visual Studio Code** from code.visualstudio.com.
3. Unzip this project, then in VS Code choose **File > Open Folder** and pick the `ooferr-sports` folder.
4. Open the built-in terminal: **Terminal > New Terminal**.
5. Type `npm install` and press Enter. Wait until it finishes.

### 2. Create the database (Supabase)
1. Make a free project at supabase.com. Save the database password somewhere safe.
2. Check whether the tables and enum types in `database/schema.sql` already exist in your project. **Do not run this schema again on an already initialized database**: it contains non-idempotent `CREATE TYPE` and `CREATE TABLE` statements plus sample data. Only run it on a new/empty project, or compare it carefully with your existing schema first.
4. Click **Connect** at the top, choose **Transaction pooler**, and copy the connection string. Replace `[YOUR-PASSWORD]` with your password. If the password has symbols like `@` or `#`, ask a friend or use a plain letters-and-numbers password.

### 3. Register your Roblox login
1. Go to the Roblox Creator Hub, then **Credentials > OAuth 2.0 apps** and create an app.
2. Add this redirect URL: `http://localhost:3000/api/auth/callback/roblox`
3. Scopes: `openid` and `profile`.
4. Copy the **Client ID** and **Client Secret**.
5. Find your Roblox user ID: open your profile on roblox.com; the number in the web address is your ID.

### 4. Fill in your settings
1. In VS Code, copy the file `.env.example` and name the copy `.env.local`.
2. Fill in each value (the file explains each one):
   - `DATABASE_URL` from step 2.
   - `AUTH_ROBLOX_ID` and `AUTH_ROBLOX_SECRET` from step 3.
   - `AUTH_SECRET`: type `npx auth secret` in the terminal, or use any 32+ random characters.
   - `OWNER_ROBLOX_ID`: your Roblox user ID. Signing in with this ID makes you the Owner.
   - `SITE_TIMEZONE`, for example `Asia/Tokyo` or `America/Los_Angeles`.
3. Leave `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` blank for now (they are only for crest uploads).

### 5. Start the site
Type `npm run dev`, then open http://localhost:3000. Click the person icon at the top right and choose **Sign in with Roblox**. You should now see "Owner hub" and the Admin links in that menu.

---

## Part 2: Put it online for free (Vercel)

1. Create a GitHub account and a new repository. Upload the files **from inside this folder** so that `package.json` and the `src` folder are at the very top of the repository (not inside an extra folder).
2. On vercel.com choose **Add New > Project**, import the repository, and leave **Framework Preset** as Next.js and **Root Directory** empty.
3. Open **Environment Variables** and add each value from your `.env.local`: `DATABASE_URL`, `AUTH_ROBLOX_ID`, `AUTH_ROBLOX_SECRET`, `AUTH_SECRET`, `OWNER_ROBLOX_ID`, `SITE_TIMEZONE` (and the two Supabase values if you use crest uploads).
4. Press **Deploy**. When it finishes Vercel gives you an address like `something.vercel.app`.
5. In your Roblox OAuth app add this redirect URL (use your real address): `https://something.vercel.app/api/auth/callback/roblox`. Roblox only accepts redirect URLs you have registered, so sign-in will not work on Vercel's temporary preview links.
6. Roblox must approve your app before people other than you can sign in.
7. Vercel's free Hobby plan is for personal, non-commercial use. Check their terms again if you ever add sponsors, ads or payments.

If the build fails, the first lines of the build log now say which folder is being built and what is missing.

## Roblox review checklist
- **Entry Link:** your site address, for example `https://ooferr-sports.vercel.app`
- **Privacy Terms URL:** `https://ooferr-sports.vercel.app/privacy`
- **Terms of Service URL:** `https://ooferr-sports.vercel.app/terms`
- Set `CONTACT_EMAIL` in Vercel so the contact line on both pages shows a real address, then redeploy.
- Request only the `openid` and `profile` scopes.
- Record a demo video (1 minute or less) that starts signed out, shows you clicking "Sign in with Roblox", the Roblox consent screen, and the site after you are sent back.

To delete a person's data on request, run this in the Supabase SQL Editor with their Roblox user ID:
`delete from users where roblox_id = 123456789;`

## Updating an existing site to the game hub version
1. **First**, in the Supabase SQL Editor run `database/003_features.sql` (one run; safe to repeat). The new code reads the new columns, so the site errors if you deploy before this.
2. Copy this folder's files over your repository, then commit and push.
3. Open `/api/health`. `migration003` should say `installed`.

What is new: game hub pages (`/game/...`) with Summary, Table, Stats and Last 5 games tabs; club colours and league logos; news images and a news showcase on the home page; a redesigned Fixtures & Results page; fixture import from files and Google Sheets; matchweeks; assigning Sports+ broadcasts to a game; Roblox avatars in the account menu; the Sports+ rename; animated menus; and league colours in the top menu.

## Staff roles
Sign in as the Owner, open **Owner hub**, and add staff by their Roblox user ID and username:
- **News**: post and delete news.
- **Broadcaster**: add and remove Plus broadcasts.
- **Head**: news, broadcasts, and leagues, fixtures, standings, crests and spreadsheet imports.
- **Owner**: everything, plus the Owner hub. Set with `OWNER_ROBLOX_ID`.

On an existing database, run `database/002_roles.sql` once (step 1, then step 2 as a separate query).

## Crest uploads (optional)
1. In Supabase open **Storage**, create a bucket named `crests`, and make it **public**.
2. Put your Supabase project URL in `SUPABASE_URL` and the **service role** key in `SUPABASE_SERVICE_ROLE_KEY`. This key is a secret. Never share it.
3. In **Admin > Leagues & data**, each club has an "Upload crest" button (PNG, JPG, WebP or SVG, under 400 KB).

## If crest uploads fail
Open `/api/health` on your site; the `crestStorage` section says what is wrong. Common causes:
- `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is missing, or you did not redeploy after adding them.
- `SUPABASE_URL` must be the Project URL (`https://yourproject.supabase.co`), found in Project Settings > API. Not the database address.
- The key must be a **secret** key (`sb_secret_...`) or the legacy `service_role` key, never the publishable/anon key.
- The storage bucket must be named exactly `crests` (lowercase) and be set to **Public**.
- Images must be PNG, JPG, WebP or SVG and under 400 KB.

## Importing standings
In **Staff hub > Leagues & data > Import** you can upload a `.csv` or `.xlsx`, or paste a Google Sheets link.
For a Google Sheet use the guided card: it lists the tabs, suggests which column is which, shows a preview and checks the numbers before importing. Press Share and set General access to "Anyone with the link" (Viewer). If the link points at a particular tab (the address ends in `#gid=...`), that tab is used. If an import or a fixture fails, the reason is shown in the Owner hub under Recent activity.

## Things to know
- Supabase's free plan pauses the project after 7 days with no activity. If the site shows errors after a quiet week, open Supabase and press **Restore**.
- Spreadsheet import: `.csv` or `.xlsx` with a header row and columns Team, Pl, W, D, L, GF, GA, GD, Pts.
- The Roblox login gives no email address, so there is no password reset or email. Roblox is the only way in.
- If `npm run dev` says it cannot find `next-auth/providers/roblox`, run `npm install next-auth@beta` and try again.
- The project should be tested against your own Supabase schema and Roblox OAuth app before production. Keep `.env.local` and all production secrets private.

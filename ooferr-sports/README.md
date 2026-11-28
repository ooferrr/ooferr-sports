# Ooferr Sports website

A Next.js site with Roblox sign-in, leagues, fixtures, standings, stats, news, member articles, a Plus hub (YouTube), an Admin hub and an Owner hub. The supplied JLeague Sans font family is bundled locally in `public/fonts`.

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

## Part 2: Put it online for free (Netlify)

1. Create a free GitHub account and upload this project as a new repository (GitHub Desktop is the easiest way). `.env.local` is ignored automatically, so your secrets stay private.
2. On netlify.com choose **Add new site > Import an existing project**, pick your repository, and accept the defaults.
3. Before deploying, open **Site configuration > Environment variables** and add every value from your `.env.local`, but leave `AUTH_TRUST_HOST=true` in as well.
4. Deploy. Netlify gives you an address like `something.netlify.app`.
5. Go back to your Roblox OAuth app and add a second redirect URL: `https://something.netlify.app/api/auth/callback/roblox` (use your real address).
6. Roblox must approve your app before people other than you can sign in. Until then only you can test it.

## Crest uploads (optional)
1. In Supabase open **Storage**, create a bucket named `crests`, and make it **public**.
2. Put your Supabase project URL in `SUPABASE_URL` and the **service role** key in `SUPABASE_SERVICE_ROLE_KEY`. This key is a secret. Never share it.
3. In **Admin > Leagues & data**, each club has an "Upload crest" button (PNG, JPG, WebP or SVG, under 400 KB).

## Things to know
- Supabase's free plan pauses the project after 7 days with no activity. If the site shows errors after a quiet week, open Supabase and press **Restore**.
- Spreadsheet import: `.csv` or `.xlsx` with a header row and columns Team, Pl, W, D, L, GF, GA, GD, Pts.
- The Roblox login gives no email address, so there is no password reset or email. Roblox is the only way in.
- If `npm run dev` says it cannot find `next-auth/providers/roblox`, run `npm install next-auth@beta` and try again.
- The project should be tested against your own Supabase schema and Roblox OAuth app before production. Keep `.env.local` and all production secrets private.

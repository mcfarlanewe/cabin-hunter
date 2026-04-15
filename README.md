# 🏕️ Cabin Hunter

A private property search and tracking app for finding your dream cabin near Sydney, Australia. Built for two users (a couple) who want to collaboratively track, score, and vote on listings from Domain and REA.

---

## Features

- **Listing Tracker** — save and manage cabins with status tracking (Watching → Enquired → Visited → Offer Made / Passed)
- **Scoring engine** — automatic score out of 100 based on price, drive time, bedrooms, fireplace, wooded setting, and proximity to water
- **Vote mechanic** — both users vote independently; the combined result is only revealed once both have voted (prevents anchoring)
- **Due Diligence Checklist** — 11-item shared checklist per property (water, septic, BAL rating, flood zone, etc.)
- **Map view** — Leaflet map with all saved listings, colour-coded by status or score, with approximate 2-hour drive radius
- **Domain API search** — search listings directly from Domain.com.au (requires API key)
- **Side-by-side comparison** — compare up to 4 listings on a single table with best/worst value highlighting
- **Notes** — timestamped collaborative notes per listing with real-time updates
- **Bookmarklet** — one-click "Save to Cabin Hunter" from any Domain or REA listing page
- **Real-time sync** — Supabase Realtime keeps both users in sync automatically

---

## Budget

Budget cap: **AUD $500,000**. The scoring engine penalises anything over $500k and hard-blocks the form at $600k.

---

## Prerequisites

- Node.js 18+ and npm
- A [Supabase](https://supabase.com) account (free tier is sufficient)
- Optional: Domain API key (for live search)
- Optional: Google Maps API key (for drive time fetching)

---

## 1. Supabase Setup

### 1a. Create a project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Note your project URL and `anon` key from **Project Settings → API**.

### 1b. Run the schema

1. In the Supabase Dashboard, go to **SQL Editor**.
2. Open `supabase/schema.sql` from this repo and paste the entire contents.
3. Click **Run**. All four tables, RLS policies, triggers, indexes and realtime publication will be created.

### 1c. Create two user accounts

Registration is not exposed in the app UI — accounts must be created manually.

1. In Supabase Dashboard, go to **Authentication → Users**.
2. Click **Add user** and create both user accounts (email + password).
3. Share the credentials with each person.

### 1d. Enable email auth

1. Go to **Authentication → Providers**.
2. Ensure **Email** is enabled (it is by default).

---

## 2. Local Development Setup

```bash
# Clone or copy this folder, then open a PowerShell or Command Prompt window and run:
cd cabin-hunter
npm install

# Copy the env template
cp .env.example .env
# Edit .env and fill in your keys (see API Keys section below)

npm run dev
# App runs at http://localhost:5173
```

> **Windows note:** Run `npm install` from a regular PowerShell or Command Prompt window (not a restricted shell). On first install Windows Defender may scan the esbuild binary — if you see an `EPERM` error on `npm run dev`, wait 30 seconds and try again, or run `npm install` once more from a normal terminal window.

---

## 3. Developing in the Browser (Codespaces or StackBlitz)

No local Node.js required — you can develop and run the app entirely in the browser.

### Option A — GitHub Codespaces

> Codespaces gives you a full VS Code environment in the browser with a real Linux container. **Free tier includes 60 core-hours/month** (plenty for personal use).

1. Push this folder to a GitHub repository (public or private).
2. On the repo page click **Code → Codespaces → Create codespace on main**.
3. GitHub spins up the container, runs `npm install` automatically, and opens VS Code in your browser.
4. In the VS Code terminal run:
   ```bash
   npm run dev
   ```
5. A notification pops up: *"Your application running on port 5173 is available."* — click **Open in Browser**.

**Setting environment variables in Codespaces**

Instead of a `.env` file, use **Codespace Secrets**:

1. GitHub → your profile → **Settings → Codespaces → Secrets → New secret**.
2. Add each variable (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, etc.).
3. Grant the secret access to your Cabin Hunter repository.
4. Restart or rebuild the Codespace — secrets are injected automatically as environment variables.

Vite picks up environment variables that are prefixed `VITE_` automatically, so no extra config is needed.

---

### Option B — StackBlitz

> StackBlitz runs Vite apps directly in the browser using WebContainers — no server needed. Instant start, no sign-in required.

**Open from GitHub:**

```
https://stackblitz.com/github/YOUR_GITHUB_USERNAME/cabin-hunter
```

Replace `YOUR_GITHUB_USERNAME` with your actual GitHub username. StackBlitz clones the repo, installs deps, and starts `npm run dev` automatically (configured via `.stackblitzrc`).

**Setting environment variables in StackBlitz:**

StackBlitz doesn't read `.env` files from the filesystem for security. Instead:

1. Once the project is open, click the **gear icon (⚙)** in the left sidebar.
2. Select **Environment Variables**.
3. Add each variable (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, etc.) and click **Save**.
4. The dev server restarts automatically.

> **Note:** StackBlitz environment variables are stored per-session. You'll need to re-enter them if you open a fresh session. For a permanent setup, use Codespaces instead.

---

## 4. API Keys

### Supabase

In your Supabase Dashboard → **Project Settings → API**:

- **VITE_SUPABASE_URL** — the "Project URL" (e.g. `https://abcxyz.supabase.co`)
- **VITE_SUPABASE_ANON_KEY** — the `anon` / `public` key under "Project API Keys"

### Domain API

1. Go to [developer.domain.com.au](https://developer.domain.com.au/) and register for an API key.
2. Note: approval may take a few days.
3. Set `VITE_DOMAIN_API_KEY` in `.env`.

Without this key the Search tab will show a notice but all other features work normally.

### Google Maps Distance Matrix API

1. Go to [console.cloud.google.com](https://console.cloud.google.com/).
2. Create or select a project.
3. Enable the **Distance Matrix API**.
4. Create an API key under **APIs & Services → Credentials**.
5. Restrict the key to **HTTP referrers**: `localhost:5173/*` and your production domain.
6. Set `VITE_GOOGLE_MAPS_API_KEY` in `.env`.

> **Production note:** The Distance Matrix API does not support browser-side CORS requests by default. For a production deployment, proxy the call through a Supabase Edge Function or a small server-side route. For personal/private use on localhost this call works fine.

Without this key the "Fetch Drive Time" button in the listing form will not work — you can enter drive times manually.

---

## 5. Bookmarklet Installation

The bookmarklet lets you save a listing to Cabin Hunter in one click while browsing Domain or REA.

1. Open `bookmarklet/bookmarklet.js` in a text editor.
2. Copy the entire `javascript: void function(){ ... }();` line.
3. In your browser, create a new bookmark and paste that code as the URL.
   - In Chrome: Bookmarks Bar → right-click → "Add page…" → paste as URL
   - In Safari: Bookmarks → Edit Bookmarks → New Bookmark → paste as URL
4. When you're on a Domain or REA listing page, click the bookmarklet.
5. A new tab opens in Cabin Hunter at `/add` with the URL, address, and price pre-filled.

> Before using the bookmarklet, edit the `APP_URL` variable at the top of the bookmarklet code to match wherever you're running Cabin Hunter (default is `http://localhost:5173`).

---

## 6. Project Structure

```
src/
  lib/
    supabase.js       — Supabase client
    scoring.js        — Scoring engine (100-point system)
    domainApi.js      — Domain API search + response parser
    googleMaps.js     — Drive time via Distance Matrix API
    urlParser.js      — Extract listing data from Domain/REA URLs
  hooks/
    useAuth.js        — Auth context + sign-in/out
    useListings.js    — CRUD + realtime for listings
    useVotes.js       — Vote casting + reveal logic
  components/
    Auth/             — Login form
    Layout/           — Header with nav
    Listings/         — Tracker, cards, filters, form, detail, notes
    Map/              — Leaflet map view
    Comparison/       — Side-by-side comparison table
    Voting/           — Vote buttons with reveal logic
    Search/           — Domain API search UI
    Checklist/        — Due diligence checklist
supabase/
  schema.sql          — Complete DB schema, RLS policies, triggers
bookmarklet/
  bookmarklet.js      — Browser bookmarklet
```

---

## 7. Scoring System

Each listing is automatically scored out of 100:

| Criterion | Points |
|-----------|--------|
| Drive time < 60 min | 10 |
| Drive time 60–90 min | 8 |
| Drive time 90–120 min | 5 |
| Drive time > 120 min or unknown | 0 |
| 2+ bedrooms | 20 |
| 1 bedroom | 10 |
| Fireplace | 15 |
| Wooded / bush setting | 15 |
| Near river or lake | 15 |
| Price ≤ $500,000 | 15 |
| Price ≤ $525,000 | 5 |
| Price > $525,000 | 0 |
| **Both users voted "Love"** | **+10 bonus** |
| **Maximum total** | **100** |

Score badges: 🟢 80+ (great) | 🟡 60–79 (ok) | 🔴 < 60 (weak)

---

## 8. Vote Reveal Mechanic

To prevent one person's enthusiasm (or pessimism) from anchoring the other's opinion:

1. Each person votes independently: ❤️ Love / 👍 Like / 👎 Pass.
2. You can always see **your own** vote.
3. You **cannot** see your partner's vote until both have voted.
4. Once both have voted, the combined result is revealed:

| Combination | Result |
|-------------|--------|
| Love + Love | 🔥 Strong yes |
| Love + Like, or Like + Like | ✅ Worth a visit |
| Any vote + Pass | 🤔 Discuss |
| Pass + Pass | ❌ Probably not |

---

## 9. Regions Covered

The app is optimised for these Sydney-region weekend getaway areas:

- **Blue Mountains** — Katoomba, Leura, Blackheath, Wentworth Falls
- **Southern Highlands** — Bowral, Mittagong, Bundanoon, Robertson
- **Kangaroo Valley** — Kangaroo Valley, Berry, Fitzroy Falls
- **Hunter Valley** — Pokolbin, Cessnock, Broke, Lovedale
- **Central Coast** — Pearl Beach, Patonga, Terrigal
- **Snowy Mountains** — Jindabyne, Cooma, Adaminaby

---

## 10. Tips for Use

- **Near water is a first-class field** — use the 💧 filter in the tracker to show only riverfront or lakeside properties immediately.
- **Use the bookmarklet** — it's the fastest workflow: browse Domain, click bookmarklet, details are pre-filled.
- **Check the Drive Time** — click "Fetch" in the listing form to call Google Maps. The drive time from Sydney CBD is a key scoring criterion.
- **Vote before discussing** — the reveal mechanic works best if you each vote before talking about a property. Open the listing independently and cast your vote.
- **Due Diligence Checklist** — for any property you're seriously considering (status: Visited or better), work through the 11-item checklist. BAL ratings and flood zones catch many rural properties out.
- **Compare shortlist** — use the Compare tab to put your top 3–4 on a single screen for a final decision.

---

## 11. Supabase RPCs (Optional)

The `useVotes` hook calls two Postgres functions to safely handle the vote reveal without exposing the partner's vote via RLS:

```sql
-- Returns the total number of votes for a listing (regardless of user)
create or replace function get_listing_vote_count(p_listing_id uuid)
returns integer language sql security definer as $$
  select count(*)::integer from votes where listing_id = p_listing_id;
$$;

-- Returns the other user's vote value, ONLY if both have voted
create or replace function get_other_vote(p_listing_id uuid, p_user_id uuid)
returns text language sql security definer as $$
  select vote from votes
  where listing_id = p_listing_id
    and user_id != p_user_id
    and (select count(*) from votes where listing_id = p_listing_id) >= 2
  limit 1;
$$;

-- Returns vote counts for all listings (used on tracker page)
create or replace function get_all_vote_counts()
returns table(listing_id uuid, vote_count integer) language sql security definer as $$
  select listing_id, count(*)::integer as vote_count from votes group by listing_id;
$$;
```

Add these in the **Supabase SQL Editor** after running `schema.sql`. The app degrades gracefully if they don't exist (vote reveal only works in the full detail view, not on cards).

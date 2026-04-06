# NY Civic Tracker

Track what your New York State legislators are voting on — explained in plain English.

Enter your NY address → see your senator and assembly member → read AI-summarized bills → contact your rep in one click.

---

## What It Does

- Resolves any NY address to its Senate and Assembly district
- Fetches active bills sponsored by both of your reps
- Summarizes each bill using Claude AI (cached so it's fast and cheap)
- Shows how your rep voted on each bill
- Drafts a personalized contact email for any bill

**Data scope:** NY State Senate (63 districts) and Assembly (150 districts) only. Does not cover NYC Council or local government.

---

## Tech Stack

| Layer | Tool |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Database / Cache | Supabase (Postgres) |
| Legislative Data | NY Senate Open Legislation API |
| Address Lookup | Google Civic Information API |
| AI Summaries | Anthropic Claude (Haiku) |
| Deployment | Vercel |

---

## Setup

### 1. Get API Keys

**NY Open Legislation API (free)**
- Go to https://legislation.nysenate.gov
- Register for a free API key
- No approval needed, instant access

**Google Civic Information API (free)**
- Go to https://console.cloud.google.com
- Create a project → Enable "Civic Information API"
- Create credentials → API Key
- Free tier: 25,000 requests/day (more than enough)

**Anthropic Claude API**
- Go to https://console.anthropic.com
- Create an API key
- You'll use Claude Haiku — roughly $0.001 per bill summary
- Because summaries are cached, total cost is minimal (pennies per month)

**Supabase (free tier)**
- Go to https://supabase.com → create a new project
- Go to Settings → API
- Copy: Project URL and service_role key (keep this secret)

### 2. Set Up Supabase Schema

In your Supabase project → SQL Editor, paste and run the entire contents of `supabase-schema.sql`.

This creates 5 tables:
- `members` — all NY legislators
- `bills` — bill metadata
- `bill_summaries` — cached AI summaries
- `votes` — vote records
- `address_cache` — resolved district lookups

### 3. Configure Environment Variables

```bash
cp .env.local.example .env.local
```

Fill in all 5 values in `.env.local`:

```
OPEN_LEG_API_KEY=...
GOOGLE_CIVIC_API_KEY=...
ANTHROPIC_API_KEY=...
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...
```

### 4. Install and Run

```bash
npm install
npm run dev
```

Open http://localhost:3000

### 5. Deploy to Vercel

```bash
npm install -g vercel
vercel
```

Add all 5 environment variables in your Vercel project settings.

---

## Project Structure

```
src/
  app/
    api/
      district/route.ts   # Address → districts + reps
      bills/route.ts      # Bills + AI summaries for a member
      contact/route.ts    # Email draft generator
    page.tsx              # Main app page
    layout.tsx
    globals.css
  components/
    AddressForm.tsx        # Address input
    RepPanel.tsx           # Rep info + bill list
    BillCard.tsx           # Individual bill with expand/contact
    ContactModal.tsx       # Email draft UI
  lib/
    openleg.ts             # NY Open Legislation API client
    civic.ts               # Google Civic API + address caching
    summarize.ts           # Claude summarizer + Supabase cache
    supabase.ts            # Supabase client
supabase-schema.sql        # Run this in Supabase SQL Editor
```

---

## How the Caching Works

This is important to understand — it keeps the app fast and costs minimal.

| Data | Cached Where | TTL | Reason |
|---|---|---|---|
| Bill summaries | Supabase `bill_summaries` | Until bill amended | Claude is called once per bill ever |
| Address → district | Supabase `address_cache` | 30 days | Districts don't change |
| API responses | Next.js `fetch` cache | 1 hour | Reduces Open Legislation calls |

The first user from a given address takes ~3s (hits Google Civic API). Every subsequent user with the same address gets cached results in <100ms.

The first time a bill is summarized, it calls Claude. Every subsequent user viewing that bill gets the cached summary instantly.

---

## Key Design Decisions

**Why sponsor memo, not raw bill text?**
Every NY bill has a sponsor memo — a plain-English explanation written by the legislator. It's already summarized for humans. Passing this to Claude produces dramatically better output than the raw legal text.

**Why Haiku, not Sonnet?**
Haiku is fast (~1s) and costs ~$0.001 per call. For a summarization task with a short, well-structured input (the memo), it performs identically to Sonnet. Save Sonnet for tasks that need reasoning.

**Why not NYC Council?**
NYC Council uses a separate Legistar system. It's a natural v2 feature but a different API integration entirely. Scope creep kills projects — stay focused on Albany.

---

## Known Limitations

- Assembly vote records are less complete than Senate records in the Open Legislation API
- The Open Legislation API uses odd session years (2025 = 2025-2026 session)
- Rep email addresses are not always available in the API — the contact feature falls back to their official website
- Google Civic API occasionally misidentifies district for very new addresses; if a user reports wrong results, advise them to check nysenate.gov directly

---

## Extending This Project

**Natural v2 features:**
- Weekly email digest (Supabase cron + Resend/SendGrid)
- Bill search by topic
- NYC Council integration (Legistar API)
- Vote history over time per rep
- Bill category filtering (housing, education, etc.)

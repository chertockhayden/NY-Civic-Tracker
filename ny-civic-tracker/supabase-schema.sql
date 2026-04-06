-- ── NY Civic Tracker: Supabase Schema ────────────────────────────────────────
-- Run this in your Supabase project → SQL Editor

-- Stores all NY legislators (refreshed nightly)
CREATE TABLE IF NOT EXISTS members (
  id            TEXT PRIMARY KEY,          -- e.g. "NYS-SEN-034"
  full_name     TEXT NOT NULL,
  party         TEXT,
  chamber       TEXT NOT NULL,             -- 'senate' | 'assembly'
  district      INTEGER NOT NULL,
  email         TEXT,
  url           TEXT,
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Stores bill metadata (refreshed nightly)
CREATE TABLE IF NOT EXISTS bills (
  id            TEXT PRIMARY KEY,          -- e.g. "2025-S1234"
  session_year  INTEGER NOT NULL,
  print_no      TEXT NOT NULL,             -- e.g. "S1234"
  chamber       TEXT NOT NULL,
  title         TEXT,
  memo          TEXT,                      -- sponsor memo (plain English source)
  status        TEXT,
  sponsor_id    TEXT REFERENCES members(id),
  last_vote_date DATE,
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Caches Claude AI summaries — one row per bill, never re-generated unless bill is amended
CREATE TABLE IF NOT EXISTS bill_summaries (
  bill_id       TEXT PRIMARY KEY REFERENCES bills(id),
  summary       TEXT NOT NULL,             -- 3-sentence plain English summary
  impact_line   TEXT NOT NULL,             -- "What this means for you" 1-liner
  generated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Caches vote records per bill
CREATE TABLE IF NOT EXISTS votes (
  id            SERIAL PRIMARY KEY,
  bill_id       TEXT REFERENCES bills(id),
  member_id     TEXT REFERENCES members(id),
  vote          TEXT NOT NULL,             -- 'yea' | 'nay' | 'abstain' | 'absent'
  vote_date     DATE,
  UNIQUE(bill_id, member_id)
);

-- Caches address → district resolution (avoids re-hitting Google Civic API)
CREATE TABLE IF NOT EXISTS address_cache (
  address_hash  TEXT PRIMARY KEY,          -- SHA-256 of normalized address
  senate_district   INTEGER,
  assembly_district INTEGER,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_bills_sponsor ON bills(sponsor_id);
CREATE INDEX IF NOT EXISTS idx_votes_bill    ON votes(bill_id);
CREATE INDEX IF NOT EXISTS idx_votes_member  ON votes(member_id);
CREATE INDEX IF NOT EXISTS idx_members_district_chamber ON members(district, chamber);

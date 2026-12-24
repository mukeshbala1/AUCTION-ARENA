-- ══════════════════════════════════════════════════════════════
-- AUCTION ARENA — GREATEST IPL PLAYERS (ipl_legends) MIGRATION
-- 100% NON-DESTRUCTIVE & BACKWARD COMPATIBLE
-- DO NOT RUN ON PRODUCTION UNTIL REVIEWED & APPROVED
--
-- Keeps existing public.players (235 IPL players) 100% UNCHANGED.
-- Creates independent public.ipl_legends_players table (150 legends).
-- ══════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Independent table for the 150 Greatest IPL Players
CREATE TABLE IF NOT EXISTS public.ipl_legends_players (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_player_id TEXT UNIQUE,                 -- Original CSV player ID for idempotent re-imports
  sport            TEXT NOT NULL DEFAULT 'ipl_legends' CHECK (sport = 'ipl_legends'),
  name             TEXT NOT NULL,
  country          TEXT NOT NULL,
  is_overseas      BOOLEAN NOT NULL DEFAULT false,
  is_capped        BOOLEAN NOT NULL DEFAULT true,
  role             TEXT NOT NULL CHECK (role IN ('batsman','bowler','allrounder','wicketkeeper')),
  batting_style    TEXT,
  bowling_style    TEXT,
  base_price_lakhs INT  NOT NULL DEFAULT 100 CHECK (base_price_lakhs > 0),
  previous_team    TEXT,
  is_active        BOOLEAN NOT NULL DEFAULT true,
  stats_last_ipl   JSONB NOT NULL DEFAULT '{}'::jsonb,
  stats_total_ipl  JSONB NOT NULL DEFAULT '{}'::jsonb,
  stats_total_t20  JSONB NOT NULL DEFAULT '{}'::jsonb,
  photo_url        TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Allow 'ipl_legends' on public.rooms while keeping legacy values safe
DO $$
DECLARE
  c RECORD;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.rooms'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%sport%'
  LOOP
    EXECUTE format('ALTER TABLE public.rooms DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.rooms
  ADD CONSTRAINT rooms_sport_check
  CHECK (sport IN ('ipl', 'ipl_legends', 'kabaddi', 'football'));

-- 3. Add nullable FK columns for complete dataset isolation in lots & picks
-- Existing public.auction_lots.player_id and public.squad_picks.player_id stay untouched for 'ipl' rooms.
ALTER TABLE public.auction_lots
  ADD COLUMN IF NOT EXISTS legend_player_id UUID REFERENCES public.ipl_legends_players(id);

ALTER TABLE public.squad_picks
  ADD COLUMN IF NOT EXISTS legend_player_id UUID REFERENCES public.ipl_legends_players(id);

-- Enforce mutually exclusive player reference (either normal players OR ipl_legends_players)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'auction_lots_single_player_source_check'
      AND conrelid = 'public.auction_lots'::regclass
  ) THEN
    ALTER TABLE public.auction_lots
      ADD CONSTRAINT auction_lots_single_player_source_check
      CHECK (
        (player_id IS NOT NULL AND legend_player_id IS NULL) OR
        (player_id IS NULL AND legend_player_id IS NOT NULL)
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'squad_picks_single_player_source_check'
      AND conrelid = 'public.squad_picks'::regclass
  ) THEN
    ALTER TABLE public.squad_picks
      ADD CONSTRAINT squad_picks_single_player_source_check
      CHECK (
        (player_id IS NOT NULL AND legend_player_id IS NULL) OR
        (player_id IS NULL AND legend_player_id IS NOT NULL)
      ) NOT VALID;
  END IF;
END $$;

-- 4. Indexes
CREATE INDEX IF NOT EXISTS idx_ipl_legends_players_active
  ON public.ipl_legends_players(is_active);
CREATE INDEX IF NOT EXISTS idx_ipl_legends_players_overseas
  ON public.ipl_legends_players(is_overseas);
CREATE INDEX IF NOT EXISTS idx_auction_lots_legend_player_id
  ON public.auction_lots(legend_player_id);
CREATE INDEX IF NOT EXISTS idx_squad_picks_legend_player_id
  ON public.squad_picks(legend_player_id);

-- 5. Row-Level Security (matches public.players: authenticated read-only)
ALTER TABLE public.ipl_legends_players ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ipl_legends_players_select" ON public.ipl_legends_players;
CREATE POLICY "ipl_legends_players_select"
  ON public.ipl_legends_players
  FOR SELECT
  TO authenticated
  USING (true);

-- 6. Verification queries (run after CSV import)
-- SELECT COUNT(*) AS normal_ipl_count FROM public.players WHERE sport = 'ipl' AND is_active = true;      -- Expect: 235
-- SELECT COUNT(*) AS legends_total FROM public.ipl_legends_players WHERE is_active = true;              -- Expect: 150
-- SELECT COUNT(*) AS legends_indian FROM public.ipl_legends_players WHERE is_overseas = false;          -- Expect: 80
-- SELECT COUNT(*) AS legends_overseas FROM public.ipl_legends_players WHERE is_overseas = true;         -- Expect: 70
-- SELECT COUNT(*) AS missing_photos FROM public.ipl_legends_players WHERE photo_url IS NULL OR trim(photo_url) = ''; -- Expect: 0
-- SELECT role, COUNT(*) FROM public.ipl_legends_players GROUP BY role ORDER BY role;

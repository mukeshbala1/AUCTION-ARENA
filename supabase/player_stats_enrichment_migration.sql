-- ══════════════════════════════════════════════════════════════
-- AUCTION ARENA — PLAYER STATS ENRICHMENT CACHE MIGRATION
-- 100% NON-DESTRUCTIVE · TRANSACTIONAL · ₹0 ZERO-COST CRICSHEET
-- DO NOT RUN ON PRODUCTION UNTIL REVIEWED & APPROVED
--
-- Leaves public.players (235 Normal IPL) and
-- public.ipl_legends_players (150 Legends) 100% UNCHANGED.
-- ══════════════════════════════════════════════════════════════

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Separate persistent enrichment cache table
CREATE TABLE IF NOT EXISTS public.player_stats_enrichment (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_mode          TEXT NOT NULL CHECK (auction_mode IN ('ipl', 'ipl_legends')),
  source_player_id      TEXT NOT NULL,
  player_name           TEXT NOT NULL,
  stats_scope           TEXT NOT NULL CHECK (stats_scope IN ('total_ipl', 'last_ipl', 'total_t20', 'recent_t20')),
  verified_stats        JSONB NOT NULL DEFAULT '{}'::jsonb,
  opener_classification TEXT CHECK (opener_classification IN ('primary', 'secondary', 'non_qualifying', 'unknown')),
  opening_innings       INT CHECK (opening_innings IS NULL OR opening_innings >= 0),
  batting_innings       INT CHECK (batting_innings IS NULL OR batting_innings >= 0),
  opening_pct           NUMERIC(5, 2) CHECK (opening_pct IS NULL OR (opening_pct >= 0 AND opening_pct <= 100)),
  opening_runs          INT CHECK (opening_runs IS NULL OR opening_runs >= 0),
  opening_strike_rate   NUMERIC(6, 2) CHECK (opening_strike_rate IS NULL OR opening_strike_rate >= 0),
  batting_position      TEXT,
  bowling_role          TEXT,
  source_name           TEXT NOT NULL DEFAULT 'cricsheet',
  source_urls           JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_status   TEXT NOT NULL DEFAULT 'verified'
                        CHECK (verification_status IN ('verified', 'partial', 'unverified', 'conflict')),
  data_cutoff_date      DATE,
  last_verified_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  scoring_version       TEXT NOT NULL DEFAULT '2.0.0',
  UNIQUE (auction_mode, source_player_id, stats_scope)
);

CREATE INDEX IF NOT EXISTS idx_player_stats_enrichment_mode_name
  ON public.player_stats_enrichment(auction_mode, lower(player_name));

CREATE INDEX IF NOT EXISTS idx_player_stats_enrichment_scope
  ON public.player_stats_enrichment(auction_mode, stats_scope);

-- 2. One immutable final analysis snapshot per finished room
CREATE TABLE IF NOT EXISTS public.room_analysis_snapshots (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id             UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  room_code           TEXT NOT NULL,
  auction_mode        TEXT NOT NULL CHECK (auction_mode IN ('ipl', 'ipl_legends')),
  scoring_version     TEXT NOT NULL,
  data_cutoff_date    DATE,
  enrichment_source   TEXT,
  analysis_payload    JSONB NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT room_analysis_snapshots_room_id_key UNIQUE (room_id)
);

CREATE INDEX IF NOT EXISTS idx_room_analysis_snapshots_room_code
  ON public.room_analysis_snapshots(room_code);

-- Enforce DB-level immutability: block UPDATE on frozen analysis snapshots
-- (DELETE via ON DELETE CASCADE when parent room is deleted remains allowed.)
CREATE OR REPLACE FUNCTION public.prevent_analysis_snapshot_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'room_analysis_snapshots rows are immutable and cannot be updated';
END;
$$;

DROP TRIGGER IF EXISTS trg_room_analysis_snapshots_immutable ON public.room_analysis_snapshots;
CREATE TRIGGER trg_room_analysis_snapshots_immutable
  BEFORE UPDATE ON public.room_analysis_snapshots
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_analysis_snapshot_update();

-- 3. Row-Level Security (backend service role writes only)
ALTER TABLE public.player_stats_enrichment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_analysis_snapshots ENABLE ROW LEVEL SECURITY;

-- Public player stats enrichment metadata (non-sensitive public cricket stats)
DROP POLICY IF EXISTS "player_stats_enrichment_select" ON public.player_stats_enrichment;
CREATE POLICY "player_stats_enrichment_select"
  ON public.player_stats_enrichment
  FOR SELECT
  TO authenticated
  USING (true);

-- Restricted snapshot access: room admin OR authenticated participant in that room ONLY
DROP POLICY IF EXISTS "room_analysis_snapshots_select" ON public.room_analysis_snapshots;
DROP POLICY IF EXISTS "room_analysis_snapshots_select_authorized" ON public.room_analysis_snapshots;
CREATE POLICY "room_analysis_snapshots_select_authorized"
  ON public.room_analysis_snapshots
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.rooms r
      WHERE r.id = room_analysis_snapshots.room_id
        AND r.admin_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.room_teams rt
      WHERE rt.room_id = room_analysis_snapshots.room_id
        AND rt.user_id = auth.uid()
    )
  );

COMMIT;

-- 4. Post-migration verification queries (run separately, read-only)
-- SELECT
--   (SELECT COUNT(*) FROM public.players WHERE sport = 'ipl' AND is_active = true) AS normal_ipl_active,
--   (SELECT COUNT(*) FROM public.ipl_legends_players WHERE is_active = true) AS legends_active,
--   (SELECT COUNT(*) FROM public.player_stats_enrichment) AS enrichment_rows,
--   (SELECT COUNT(*) FROM public.room_analysis_snapshots) AS snapshot_rows;

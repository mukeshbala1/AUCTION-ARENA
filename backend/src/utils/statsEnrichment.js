/**
 * AUCTION ARENA — Zero-Cost Persistent Player Stats Enrichment Cache
 *
 * Strictly non-destructive: NEVER modifies public.players or public.ipl_legends_players.
 * Primary source: locally computed Cricsheet open ball-by-ball IPL JSON data (₹0 cost).
 * Zero paid search APIs. Zero paid Google Search grounding.
 */

const fs = require('fs')
const path = require('path')

const DEFAULT_CACHE_PATH = path.resolve(__dirname, '../data/enrichmentCache.json')
const DEFAULT_RECENT_TTL_HOURS = Number(process.env.STATS_ENRICHMENT_TTL_HOURS) || 168 // 7 days

const ENRICHABLE_STAT_KEYS = [
  'fours',
  'sixes',
  'batting_innings',
  'balls_faced',
  'bowling_average',
  'bowling_strike_rate',
  'legal_balls_bowled',
  'runs_conceded',
  'four_wicket_hauls',
  'five_wicket_hauls',
  'catches',
  'stumpings',
  'dismissals',
]

let cachedFileMtime = null
let cachedFileData = null

function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function loadLocalEnrichmentCache(cachePath = DEFAULT_CACHE_PATH) {
  try {
    if (!fs.existsSync(cachePath)) return null
    const stat = fs.statSync(cachePath)
    if (cachedFileData && cachedFileMtime === stat.mtimeMs && cachePath === DEFAULT_CACHE_PATH) {
      return cachedFileData
    }
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'))
    if (cachePath === DEFAULT_CACHE_PATH) {
      cachedFileData = parsed
      cachedFileMtime = stat.mtimeMs
    }
    return parsed
  } catch (err) {
    console.warn('[enrichment] Failed to read local cache, continuing without enrichment:', err.message)
    return null
  }
}

function isEnrichmentFresh(entry, mode, statsScope = 'total_ipl', nowMs = Date.now()) {
  if (!entry) return false
  // Historical Legends career stats stay cached until manually refreshed
  if (mode === 'ipl_legends' || statsScope === 'total_ipl' || statsScope === 'total_t20') {
    return true
  }
  const verifiedMs = Date.parse(entry.last_verified_at || '')
  if (!Number.isFinite(verifiedMs)) return false
  return (nowMs - verifiedMs) <= DEFAULT_RECENT_TTL_HOURS * 3600 * 1000
}

/**
 * Build a lookup map for a given mode from local cache + optional Supabase rows.
 * Supabase rows override local cache only when verified & fresh.
 */
function buildEnrichmentMap(mode, localCache = null, dbRows = []) {
  const byId = new Map()
  const byName = new Map()

  const addEntry = (entry) => {
    if (!entry || entry.auction_mode !== mode) return
    if (entry.verification_status === 'conflict') return
    if (!isEnrichmentFresh(entry, mode, entry.stats_scope)) return
    const keyId = entry.source_player_id ? String(entry.source_player_id).toLowerCase() : null
    const keyName = normalizeName(entry.player_name)
    if (keyId) byId.set(keyId, entry)
    if (keyName) byName.set(keyName, entry)
  }

  const modeEntries = localCache?.modes?.[mode]
  if (Array.isArray(modeEntries)) {
    for (const e of modeEntries) addEntry(e)
  }
  if (Array.isArray(dbRows)) {
    for (const row of dbRows) addEntry(row)
  }

  return {
    byId,
    byName,
    source: localCache?.source || 'none',
    data_cutoff_date: localCache?.data_cutoff_date || null,
    attribution: localCache?.attribution || null,
    entryCount: byName.size,
  }
}

/**
 * Non-destructively merge verified enrichment into a copy of a player object.
 * Never mutates the original player object and never overwrites existing non-null values.
 */
function mergePlayerEnrichment(player, enrichmentMap) {
  if (!player || !enrichmentMap) return player
  const idKey = player.source_player_id || player.id
  const entry =
    (idKey && enrichmentMap.byId.get(String(idKey).toLowerCase())) ||
    enrichmentMap.byName.get(normalizeName(player.name))

  if (!entry) return player

  const mergedTotalIpl = { ...(player.stats_total_ipl || {}) }
  const verifiedTotal = entry.verified_stats?.total_ipl || entry.verified_stats || {}
  for (const key of ENRICHABLE_STAT_KEYS) {
    const existing = mergedTotalIpl[key]
    const incoming = verifiedTotal[key]
    if ((existing === undefined || existing === null) && incoming !== undefined && incoming !== null) {
      mergedTotalIpl[key] = incoming
    }
  }

  const mergedLastIpl = { ...(player.stats_last_ipl || {}) }
  const verifiedLast = entry.verified_stats?.last_ipl || null
  if (verifiedLast && typeof verifiedLast === 'object') {
    for (const key of ENRICHABLE_STAT_KEYS) {
      const existing = mergedLastIpl[key]
      const incoming = verifiedLast[key]
      if ((existing === undefined || existing === null) && incoming !== undefined && incoming !== null) {
        mergedLastIpl[key] = incoming
      }
    }
  }

  const openerClass = entry.opener_classification || null
  const isVerifiedPrimary = openerClass === 'primary'
  const isVerifiedSecondary = openerClass === 'secondary'

  return {
    ...player,
    stats_total_ipl: mergedTotalIpl,
    stats_last_ipl: mergedLastIpl,
    opener_classification: player.opener_classification || openerClass || 'unknown',
    is_opener: player.is_opener ?? (openerClass && openerClass !== 'unknown' ? isVerifiedPrimary || isVerifiedSecondary : undefined),
    opening_innings: player.opening_innings ?? entry.opening_innings ?? null,
    batting_innings: player.batting_innings ?? entry.batting_innings ?? null,
    opening_pct: player.opening_pct ?? entry.opening_pct ?? null,
    opening_runs: player.opening_runs ?? entry.opening_runs ?? null,
    opening_strike_rate: player.opening_strike_rate ?? entry.opening_strike_rate ?? null,
    enrichment_meta: {
      source_name: entry.source_name || 'cricsheet',
      verification_status: entry.verification_status || 'verified',
      data_cutoff_date: entry.data_cutoff_date || enrichmentMap.data_cutoff_date || null,
      source_urls: entry.source_urls || [],
    },
  }
}

/**
 * Optionally fetch rows from Supabase player_stats_enrichment table without ever crashing
 * if the migration has not been run yet.
 */
async function loadSupabaseEnrichmentRows(supabase, mode) {
  if (!supabase) return []
  try {
    const { data, error } = await supabase
      .from('player_stats_enrichment')
      .select('*')
      .eq('auction_mode', mode)
    if (error) {
      if (error.code === '42P01' || /does not exist|schema cache/i.test(error.message || '')) {
        return []
      }
      console.warn('[enrichment] Supabase cache read skipped:', error.message)
      return []
    }
    return data || []
  } catch (err) {
    console.warn('[enrichment] Supabase cache read error:', err.message)
    return []
  }
}

/**
 * Load the single immutable frozen analysis snapshot for a finished room.
 * Looks up strictly by room_id (independent of current scoring_version so
 * future scoring updates never alter completed auction winners).
 * Returns null gracefully if table does not exist yet or no snapshot saved.
 */
async function loadAnalysisSnapshot(supabase, roomId) {
  if (!supabase || !roomId) return null
  try {
    const { data, error } = await supabase
      .from('room_analysis_snapshots')
      .select('analysis_payload, created_at, scoring_version, data_cutoff_date, enrichment_source')
      .eq('room_id', roomId)
      .maybeSingle()
    if (error) {
      if (error.code === '42P01' || /does not exist|schema cache/i.test(error.message || '')) return null
      console.warn('[snapshot] Read skipped:', error.message)
      return null
    }
    if (!data?.analysis_payload) return null
    return {
      ...data.analysis_payload,
      snapshot_frozen: true,
      snapshot_created_at: data.created_at,
    }
  } catch (err) {
    console.warn('[snapshot] Read error:', err.message)
    return null
  }
}

/**
 * INSERT-ONLY immutable snapshot save (one row per finished room via UNIQUE(room_id)).
 * Refuses to freeze results unless roomStatus === 'finished'.
 * If a concurrent request inserted first (23505 unique violation), returns the existing row.
 */
async function saveAnalysisSnapshotOnce(supabase, { roomId, roomCode, roomStatus, auctionMode, scoringVersion, dataCutoffDate, enrichmentSource, payload }) {
  if (!supabase || !roomId || !payload) return { saved: false, snapshot: payload }
  if (roomStatus !== 'finished') {
    return { saved: false, skippedReason: 'room_not_finished', snapshot: payload }
  }
  try {
    const { error } = await supabase
      .from('room_analysis_snapshots')
      .insert({
        room_id: roomId,
        room_code: roomCode,
        auction_mode: auctionMode,
        scoring_version: scoringVersion,
        data_cutoff_date: dataCutoffDate || null,
        enrichment_source: enrichmentSource || null,
        analysis_payload: payload,
      })
    if (!error) return { saved: true, snapshot: { ...payload, snapshot_frozen: true } }
    if (error.code === '23505') {
      const existing = await loadAnalysisSnapshot(supabase, roomId)
      if (existing) return { saved: false, alreadyFrozen: true, snapshot: existing }
    }
    if (error.code === '42P01' || /does not exist|schema cache/i.test(error.message || '')) {
      return { saved: false, snapshot: payload }
    }
    console.warn('[snapshot] Insert skipped:', error.message)
    return { saved: false, snapshot: payload }
  } catch (err) {
    console.warn('[snapshot] Insert error:', err.message)
    return { saved: false, snapshot: payload }
  }
}

module.exports = {
  DEFAULT_CACHE_PATH,
  ENRICHABLE_STAT_KEYS,
  normalizeName,
  loadLocalEnrichmentCache,
  isEnrichmentFresh,
  buildEnrichmentMap,
  mergePlayerEnrichment,
  loadSupabaseEnrichmentRows,
  loadAnalysisSnapshot,
  saveAnalysisSnapshotOnce,
}

/**
 * Safe, non-destructive & idempotent CSV validator / importer for Greatest IPL Players.
 *
 * Defaults to DRY RUN (no DB writes). Never touches public.players!
 *
 * Usage:
 *   node backend/scripts/importIplLegendsCsv.js --csv supabase/data/auction_arena_ipl_legends_150_photos_verified.csv
 *   node backend/scripts/importIplLegendsCsv.js --csv supabase/data/auction_arena_ipl_legends_150_photos_verified.csv --apply
 */
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const ALLOWED_ROLES = new Set(['batsman', 'bowler', 'allrounder', 'wicketkeeper'])

function parseCsvLine(line) {
  const out = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out
}

function parseCsv(text) {
  const rows = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '""'
        i++
      } else {
        inQuotes = !inQuotes
        cur += '"'
      }
      continue
    }
    if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i++
      if (cur.trim().length > 0) rows.push(parseCsvLine(cur))
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.trim().length > 0) rows.push(parseCsvLine(cur))
  if (rows.length === 0) return { headers: [], records: [] }
  const headers = rows[0].map((h) => h.trim().replace(/^\uFEFF/, ''))
  const records = rows.slice(1).map((cols) => {
    const obj = {}
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] ?? '').trim()
    })
    return obj
  })
  return { headers, records }
}

function toBool(val, fallback = false) {
  const s = String(val ?? '').trim().toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(s)) return true
  if (['false', '0', 'no', 'n'].includes(s)) return false
  return fallback
}

function toJson(val) {
  if (!val) return {}
  if (typeof val === 'object') return val
  try {
    return JSON.parse(val)
  } catch {
    return null
  }
}

function normalizeRole(raw) {
  const r = String(raw || '').trim().toLowerCase().replace(/[\s_-]+/g, '')
  if (r === 'batsman' || r === 'batter') return 'batsman'
  if (r === 'bowler') return 'bowler'
  if (r === 'allrounder') return 'allrounder'
  if (r === 'wicketkeeper' || r === 'keeper' || r === 'wk') return 'wicketkeeper'
  return r
}

function deterministicUuid(seed) {
  const hash = crypto.createHash('sha256').update(`ipl_legends:${seed}`).digest('hex')
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `5${hash.slice(13, 16)}`,
    `${((parseInt(hash.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0')}${hash.slice(18, 20)}`,
    hash.slice(20, 32),
  ].join('-')
}

function validateAndMapRows(records) {
  const errors = []
  const seenSourceIds = new Set()
  const seenNames = new Set()
  const mapped = []

  records.forEach((rec, i) => {
    const rowNum = i + 2
    const sourceId = rec.id || rec.player_id || rec.source_player_id || ''
    const name = rec.name || rec.player_name || ''
    const country = rec.country || ''
    const role = normalizeRole(rec.role)
    const isOverseas = toBool(rec.is_overseas, country.toLowerCase() !== 'india')
    const isCapped = toBool(rec.is_capped, true)
    const basePriceLakhs = Number(rec.base_price_lakhs || rec.base_price || 0)
    const rawPhotoUrl = rec.photo_url || rec.image_url || ''
    const photoUrl = rawPhotoUrl.trim().replace(/\$0$/, '')
    const statsLast = toJson(rec.stats_last_ipl)
    const statsTotal = toJson(rec.stats_total_ipl)
    const statsT20 = toJson(rec.stats_total_t20)

    if (!sourceId) errors.push(`Row ${rowNum}: missing player ID`)
    else if (seenSourceIds.has(sourceId)) errors.push(`Row ${rowNum}: duplicate player ID "${sourceId}"`)
    seenSourceIds.add(sourceId)

    if (!name) errors.push(`Row ${rowNum}: missing name`)
    const nameKey = name.toLowerCase()
    if (name && seenNames.has(nameKey)) errors.push(`Row ${rowNum}: duplicate player name "${name}"`)
    seenNames.add(nameKey)

    if (!country) errors.push(`Row ${rowNum}: missing country`)
    if (!ALLOWED_ROLES.has(role)) errors.push(`Row ${rowNum}: invalid role "${rec.role}"`)
    if (!Number.isFinite(basePriceLakhs) || basePriceLakhs <= 0) {
      errors.push(`Row ${rowNum}: invalid base_price_lakhs "${rec.base_price_lakhs}"`)
    }
    if (!photoUrl) errors.push(`Row ${rowNum}: missing photo_url`)
    if (statsLast === null) errors.push(`Row ${rowNum}: invalid JSON in stats_last_ipl`)
    if (statsTotal === null) errors.push(`Row ${rowNum}: invalid JSON in stats_total_ipl`)
    if (statsT20 === null) errors.push(`Row ${rowNum}: invalid JSON in stats_total_t20`)

    mapped.push({
      id: deterministicUuid(sourceId || name),
      source_player_id: sourceId || name,
      sport: 'ipl_legends', // Force isolation regardless of CSV having sport='ipl'
      name,
      country,
      is_overseas: isOverseas,
      is_capped: isCapped,
      role,
      batting_style: rec.batting_style || null,
      bowling_style: rec.bowling_style || null,
      base_price_lakhs: Math.round(basePriceLakhs),
      previous_team: rec.previous_team || null,
      is_active: toBool(rec.is_active, true),
      stats_last_ipl: statsLast || {},
      stats_total_ipl: statsTotal || {},
      stats_total_t20: statsT20 || {},
      photo_url: photoUrl,
    })
  })

  const indianCount = mapped.filter((p) => !p.is_overseas).length
  const overseasCount = mapped.filter((p) => p.is_overseas).length

  if (mapped.length !== 150) errors.push(`Expected 150 records, found ${mapped.length}`)
  if (indianCount !== 80) errors.push(`Expected 80 Indian players, found ${indianCount}`)
  if (overseasCount !== 70) errors.push(`Expected 70 overseas players, found ${overseasCount}`)

  return { mapped, indianCount, overseasCount, errors }
}

async function main() {
  const args = process.argv.slice(2)
  const apply = args.includes('--apply')
  const csvIdx = args.indexOf('--csv')
  const csvPath = csvIdx !== -1
    ? path.resolve(args[csvIdx + 1] || '')
    : path.resolve(__dirname, '../../supabase/data/auction_arena_ipl_legends_150_photos_verified.csv')

  if (!fs.existsSync(csvPath)) {
    console.error(`❌ CSV not found: ${csvPath}`)
    console.error('Place auction_arena_ipl_legends_150_photos_verified.csv at supabase/data/ or pass --csv <path>.')
    process.exit(1)
  }

  const raw = fs.readFileSync(csvPath, 'utf8')
  const { headers, records } = parseCsv(raw)
  console.log('Headers:', headers.join(', '))
  const { mapped, indianCount, overseasCount, errors } = validateAndMapRows(records)

  console.log(`Validated ${mapped.length} rows (${indianCount} Indian, ${overseasCount} Overseas).`)
  const cleanedCount = records.filter((r) => /\$0$/.test((r.photo_url || r.image_url || '').trim())).length
  if (cleanedCount > 0) {
    console.log(`Sanitized trailing "$0" from ${cleanedCount} photo_url entries.`)
  }
  if (errors.length > 0) {
    console.error('❌ Validation errors:')
    errors.forEach((e) => console.error(`  - ${e}`))
    process.exit(1)
  }

  if (!apply) {
    console.log('✅ DRY RUN PASSED — zero database changes made. Pass --apply when ready to upsert into public.ipl_legends_players.')
    return
  }

  require('dotenv').config({ path: path.resolve(__dirname, '../.env') })
  const { createClient } = require('@supabase/supabase-js')
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env')
    process.exit(1)
  }

  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  const chunkSize = 50
  for (let i = 0; i < mapped.length; i += chunkSize) {
    const chunk = mapped.slice(i, i + chunkSize)
    const { error } = await supabase
      .from('ipl_legends_players')
      .upsert(chunk, { onConflict: 'source_player_id' })
    if (error) {
      console.error(`❌ Upsert failed at chunk ${i / chunkSize + 1}:`, error.message)
      process.exit(1)
    }
  }

  console.log('✅ Imported 150 Greatest IPL Players into public.ipl_legends_players (public.players untouched).')
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}

module.exports = { parseCsv, validateAndMapRows, normalizeRole, deterministicUuid }

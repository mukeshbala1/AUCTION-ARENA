const AUCTION_MODES = {
  ipl: {
    id: 'ipl',
    label: 'Indian Premier League',
    shortLabel: 'IPL',
    tag: 'IPL Cricket',
    icon: '🏏',
    playerTable: 'players',
    playerFkColumn: 'player_id',
    filterBySport: true,
    totalPlayers: 235,
    maxTeams: 10,
    exactTeams: false,
    defaultPurseLakhs: 12000,
    minPurseLakhs: 5000,
    maxPurseLakhs: 15000,
    defaultSquadLimit: 25,
    minSquadLimit: 10,
    maxSquadLimit: 30,
    allowedSquadLimits: null,
    defaultMaxOverseas: 8,
    minMaxOverseas: 4,
    maxMaxOverseas: 11,
    allowedMaxOverseas: null,
    hasPendingAnalysis: false,
  },
  ipl_legends: {
    id: 'ipl_legends',
    label: 'Greatest IPL Players',
    shortLabel: 'IPL Legends',
    tag: 'IPL LEGENDS',
    icon: '🏆',
    playerTable: 'ipl_legends_players',
    playerFkColumn: 'legend_player_id',
    filterBySport: false,
    totalPlayers: 150,
    maxTeams: 8,
    exactTeams: false,
    defaultPurseLakhs: 12000,
    minPurseLakhs: 5000,
    maxPurseLakhs: 15000,
    defaultSquadLimit: 15,
    minSquadLimit: 12,
    maxSquadLimit: 16,
    allowedSquadLimits: [12, 13, 14, 15, 16],
    defaultMaxOverseas: 5,
    minMaxOverseas: 4,
    maxMaxOverseas: 6,
    allowedMaxOverseas: [4, 5, 6],
    hasPendingAnalysis: false,
  },
  football: {
    id: 'football',
    label: 'World Football',
    shortLabel: 'Football',
    tag: 'World Football',
    icon: '⚽',
    playerTable: 'players',
    playerFkColumn: 'player_id',
    filterBySport: true,
    totalPlayers: 500,
    maxTeams: 10,
    exactTeams: false,
    defaultPurseLakhs: 12000,
    minPurseLakhs: 5000,
    maxPurseLakhs: 15000,
    defaultSquadLimit: 25,
    minSquadLimit: 10,
    maxSquadLimit: 30,
    allowedSquadLimits: null,
    defaultMaxOverseas: 8,
    minMaxOverseas: 4,
    maxMaxOverseas: 11,
    allowedMaxOverseas: null,
    hasPendingAnalysis: false,
  },
  // Legacy mode kept ONLY for backward compatibility with any pre-existing DB rows
  kabaddi: {
    id: 'kabaddi',
    label: 'Legacy Room',
    shortLabel: 'Legacy',
    tag: 'Legacy',
    icon: '🏟️',
    playerTable: 'players',
    playerFkColumn: 'player_id',
    filterBySport: true,
    totalPlayers: 0,
    maxTeams: 10,
    exactTeams: false,
    defaultPurseLakhs: 400,
    minPurseLakhs: 100,
    maxPurseLakhs: 15000,
    defaultSquadLimit: 18,
    minSquadLimit: 10,
    maxSquadLimit: 30,
    allowedSquadLimits: null,
    defaultMaxOverseas: 8,
    minMaxOverseas: 0,
    maxMaxOverseas: 11,
    allowedMaxOverseas: null,
    hasPendingAnalysis: false,
    legacyOnly: true,
  },
}

const CREATABLE_AUCTION_MODES = new Set(['ipl', 'ipl_legends'])

function getAuctionMode(sport) {
  return AUCTION_MODES[sport] || AUCTION_MODES.ipl
}

function getLotPlayerId(lot, sport) {
  const mode = getAuctionMode(sport)
  return lot?.[mode.playerFkColumn] ?? lot?.player_id ?? lot?.legend_player_id ?? null
}

function buildPlayerEmbed(sport, columns = '*') {
  const mode = getAuctionMode(sport)
  return `player:${mode.playerTable}(${columns})`
}

function buildLotInsertRow({ roomId, sport, player, lotNumber }) {
  const mode = getAuctionMode(sport)
  return {
    room_id: roomId,
    [mode.playerFkColumn]: player.id,
    lot_number: lotNumber,
    status: 'pending',
    base_price_lakhs: player.base_price_lakhs,
  }
}

function buildSquadPickInsertRow({ roomId, teamId, lot, sport, amountLakhs }) {
  const mode = getAuctionMode(sport)
  const fkValue = getLotPlayerId(lot, sport)
  return {
    room_id: roomId,
    team_id: teamId,
    [mode.playerFkColumn]: fkValue,
    lot_id: lot.id,
    price_paid_lakhs: amountLakhs,
  }
}

function validateAndNormalizeRoomSettings(sport, rawSettings = {}) {
  if (!CREATABLE_AUCTION_MODES.has(sport)) {
    return {
      ok: false,
      error: `Auction mode "${sport}" is not available for room creation.`,
    }
  }

  const mode = getAuctionMode(sport)
  const purseLakhs = Number(rawSettings.purseLakhs ?? mode.defaultPurseLakhs)
  const squadLimit = Number(rawSettings.squadLimit ?? mode.defaultSquadLimit)
  const maxOverseas = Number(rawSettings.maxOverseas ?? mode.defaultMaxOverseas)
  const playerOrder = rawSettings.playerOrder === 'serial' ? 'serial' : 'shuffled'

  if (!Number.isFinite(purseLakhs) || purseLakhs < mode.minPurseLakhs || purseLakhs > mode.maxPurseLakhs) {
    return {
      ok: false,
      error: `Purse must be between ₹${mode.minPurseLakhs / 100} Cr and ₹${mode.maxPurseLakhs / 100} Cr.`,
    }
  }

  if (mode.allowedSquadLimits && !mode.allowedSquadLimits.includes(squadLimit)) {
    return {
      ok: false,
      error: `Squad size for ${mode.label} must be one of: ${mode.allowedSquadLimits.join(', ')}.`,
    }
  }
  if (!Number.isFinite(squadLimit) || squadLimit < mode.minSquadLimit || squadLimit > mode.maxSquadLimit) {
    return {
      ok: false,
      error: `Squad size must be between ${mode.minSquadLimit} and ${mode.maxSquadLimit}.`,
    }
  }

  if (mode.allowedMaxOverseas && !mode.allowedMaxOverseas.includes(maxOverseas)) {
    return {
      ok: false,
      error: `Overseas cap for ${mode.label} must be one of: ${mode.allowedMaxOverseas.join(', ')}.`,
    }
  }
  if (!Number.isFinite(maxOverseas) || maxOverseas < mode.minMaxOverseas || maxOverseas > mode.maxMaxOverseas) {
    return {
      ok: false,
      error: `Overseas cap must be between ${mode.minMaxOverseas} and ${mode.maxMaxOverseas}.`,
    }
  }

  return {
    ok: true,
    mode,
    settings: {
      purse_lakhs: Math.round(purseLakhs),
      squad_limit: Math.round(squadLimit),
      max_overseas: Math.round(maxOverseas),
      player_order: playerOrder,
      max_teams: mode.maxTeams,
    },
  }
}

module.exports = {
  AUCTION_MODES,
  CREATABLE_AUCTION_MODES,
  getAuctionMode,
  getLotPlayerId,
  buildPlayerEmbed,
  buildLotInsertRow,
  buildSquadPickInsertRow,
  validateAndNormalizeRoomSettings,
}

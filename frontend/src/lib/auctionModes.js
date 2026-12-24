export const AUCTION_MODES = {
  ipl: {
    id: 'ipl',
    label: 'Indian Premier League',
    shortLabel: 'IPL',
    tag: 'IPL Cricket',
    icon: '🏏',
    color: '#F2A623',
    glow: 'rgba(242,166,35,0.12)',
    border: 'rgba(242,166,35,0.35)',
    playerTable: 'players',
    totalPlayers: 235,
    maxTeams: 10,
    defaultPurseCr: 120,
    minPurseCr: 50,
    maxPurseCr: 150,
    defaultSquadLimit: 25,
    minSquadLimit: 10,
    maxSquadLimit: 30,
    allowedSquadLimits: null,
    defaultMaxOverseas: 8,
    minMaxOverseas: 4,
    maxMaxOverseas: 11,
    allowedMaxOverseas: null,
    isCricket: true,
    isEnabled: true,
    hasPendingAnalysis: false,
  },
  ipl_legends: {
    id: 'ipl_legends',
    label: 'Greatest IPL Players',
    shortLabel: 'IPL Legends',
    tag: 'IPL LEGENDS',
    icon: '🏆',
    color: '#F5C451',
    glow: 'rgba(245,196,81,0.16)',
    border: 'rgba(245,196,81,0.45)',
    playerTable: 'ipl_legends_players',
    totalPlayers: 150,
    maxTeams: 8,
    defaultPurseCr: 120,
    minPurseCr: 50,
    maxPurseCr: 150,
    defaultSquadLimit: 15,
    minSquadLimit: 12,
    maxSquadLimit: 16,
    allowedSquadLimits: [12, 13, 14, 15, 16],
    defaultMaxOverseas: 5,
    minMaxOverseas: 4,
    maxMaxOverseas: 6,
    allowedMaxOverseas: [4, 5, 6],
    isCricket: true,
    isEnabled: true,
    hasPendingAnalysis: false,
  },
  football: {
    id: 'football',
    label: 'World Football',
    shortLabel: 'Football',
    tag: 'World Football',
    icon: '⚽',
    color: '#4CAF7D',
    glow: 'rgba(76,175,125,0.12)',
    border: 'rgba(76,175,125,0.35)',
    playerTable: 'players',
    totalPlayers: 500,
    maxTeams: 10,
    defaultPurseCr: 120,
    minPurseCr: 50,
    maxPurseCr: 150,
    defaultSquadLimit: 25,
    minSquadLimit: 10,
    maxSquadLimit: 30,
    allowedSquadLimits: null,
    defaultMaxOverseas: 8,
    minMaxOverseas: 4,
    maxMaxOverseas: 11,
    allowedMaxOverseas: null,
    isCricket: false,
    isEnabled: false,
    hasPendingAnalysis: false,
  },
}

export function getAuctionMode(sport) {
  return AUCTION_MODES[sport] || AUCTION_MODES.ipl
}

export function isCricketMode(sport) {
  return sport === 'ipl' || sport === 'ipl_legends'
}

export function getPlayerTable(sport) {
  return getAuctionMode(sport).playerTable
}

export function getPlayerEmbed(sport, columns = '*') {
  return `player:${getPlayerTable(sport)}(${columns})`
}

export function getModeMaxTeams(roomOrSport) {
  if (typeof roomOrSport === 'object' && roomOrSport !== null) {
    if (roomOrSport.sport === 'ipl_legends') return 8
    return roomOrSport.max_teams || getAuctionMode(roomOrSport.sport).maxTeams
  }
  return getAuctionMode(roomOrSport).maxTeams
}

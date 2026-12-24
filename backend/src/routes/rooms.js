const express = require('express')
const {
  getAuctionMode,
  buildPlayerEmbed,
  validateAndNormalizeRoomSettings,
} = require('../utils/auctionModes')

module.exports = (supabase, requireHttpUser) => {
  const router = express.Router()

  // POST /api/rooms — Create room
  router.post('/', async (req, res) => {
    try {
      const user = await requireHttpUser(req, res)
      if (!user) return

      const { sport, teamName, settings, roomName } = req.body
      const validated = validateAndNormalizeRoomSettings(sport, settings)
      if (!validated.ok) {
        return res.status(400).json({ error: validated.error })
      }

      const code = Math.random().toString(36).substring(2, 8).toUpperCase()
      const normalized = validated.settings

      const { data: room, error } = await supabase
        .from('rooms')
        .insert({
          code,
          sport,
          admin_id: user.id,
          room_name: roomName,
          squad_limit: normalized.squad_limit,
          purse_lakhs: normalized.purse_lakhs,
          max_overseas: normalized.max_overseas,
          player_order: normalized.player_order,
        })
        .select()
        .single()

      if (error) throw error

      await supabase.from('room_teams').insert({
        room_id: room.id,
        user_id: user.id,
        team_name: teamName,
        purse_remaining_lakhs: normalized.purse_lakhs,
      })

      res.json({
        room: {
          ...room,
          max_teams: normalized.max_teams,
          mode_label: validated.mode.label,
        },
      })
    } catch (err) {
      console.error('Create room error:', err)
      res.status(500).json({ error: err.message })
    }
  })

  // GET /api/rooms/:code
  router.get('/:code', async (req, res) => {
    const { data, error } = await supabase.from('rooms')
      .select('*, admin:users(display_name,team_name,avatar_url), room_teams(*, user:users(display_name,avatar_url))')
      .eq('code', req.params.code.toUpperCase()).single()
    if (error) return res.status(404).json({ error: 'Room not found' })
    const mode = getAuctionMode(data.sport)
    res.json({
      ...data,
      max_teams: mode.maxTeams,
      mode_label: mode.label,
    })
  })

  // POST /api/rooms/:code/join
  router.post('/:code/join', async (req, res) => {
    try {
      const user = await requireHttpUser(req, res)
      if (!user) return
      const { data: room } = await supabase.from('rooms').select('*').eq('code', req.params.code.toUpperCase()).single()
      if (!room) return res.status(404).json({ error: 'Room not found' })
      if (room.status !== 'waiting') return res.status(400).json({ error: 'Auction already started' })

      const { data: existing } = await supabase.from('room_teams').select('id').eq('room_id', room.id).eq('user_id', user.id).single()
      if (existing) return res.json({ message: 'Already in room' })

      const mode = getAuctionMode(room.sport)
      const { count } = await supabase.from('room_teams').select('id', { count: 'exact' }).eq('room_id', room.id)
      if (count >= mode.maxTeams) {
        return res.status(400).json({ error: `Room full (max ${mode.maxTeams} teams)` })
      }

      const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()
      const { data: team, error: err } = await supabase.from('room_teams').insert({
        room_id: room.id,
        user_id: user.id,
        team_name: profile?.team_name || 'Team',
        purse_remaining_lakhs: room.purse_lakhs,
        is_ready: false
      }).select().single()

      if (err) return res.status(400).json({ error: err.message })
      res.json(team)
    } catch (e) {
      res.status(500).json({ error: e.message })
    }
  })

  // GET /api/rooms/:code/squads
  router.get('/:code/squads', async (req, res) => {
    try {
      const { data: room } = await supabase.from('rooms').select('*').eq('code', req.params.code.toUpperCase()).single()
      if (!room) return res.status(404).json({ error: 'Room not found' })

      const mode = getAuctionMode(room.sport)
      const playerEmbed = buildPlayerEmbed(room.sport)
      const { data: teams } = await supabase.from('room_teams')
        .select('*, user:users(display_name,avatar_url)').eq('room_id', room.id)

      const squads = await Promise.all((teams || []).map(async t => {
        const { data: picks } = await supabase.from('squad_picks')
          .select(`*, ${playerEmbed}`).eq('team_id', t.id)
        return { ...t, players: picks || [] }
      }))

      res.json({
        room: { ...room, max_teams: mode.maxTeams, mode_label: mode.label },
        squads,
      })
    } catch (e) {
      res.status(500).json({ error: e.message })
    }
  })

  return router
}
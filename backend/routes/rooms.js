import express from 'express'
import { createRoom, getRoom, getPlayers, addPlayer, isRoomFull } from '../redis/room.js'

const router = express.Router()

/* ─── Generate 6-char room code ─── */
function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

/* ─── POST /api/create-room ─── */
router.post('/create-room', async (req, res) => {
  try {
    const { hostName, auctionName, numMgrs, squadSize, budget, timerSecs } = req.body

    if (!hostName?.trim())    return res.status(400).json({ error: 'hostName required' })
    if (!auctionName?.trim()) return res.status(400).json({ error: 'auctionName required' })

    // Generate unique code (retry if collision)
    let code, attempts = 0
    do {
      code = genCode()
      const existing = await getRoom(code)
      if (!existing?.hostName) break
    } while (++attempts < 5)

    await createRoom({
      code,
      name: auctionName.trim(),
      hostName: hostName.trim(),
      maxPlayers: parseInt(numMgrs) || 4,
      squadSize: parseInt(squadSize) || 11,
      budget: parseInt(budget) || 100,
      timerSecs: parseInt(timerSecs) || 20,
    })

    console.log(`✅ Room created: ${code} by ${hostName}`)
    res.json({ roomCode: code, auctionName: auctionName.trim() })
  } catch (err) {
    console.error('create-room error:', err)
    res.status(500).json({ error: 'Failed to create room' })
  }
})

/* ─── POST /api/join-room ─── */
router.post('/join-room', async (req, res) => {
  try {
    const { roomCode, playerName } = req.body
    const code = roomCode?.trim().toUpperCase()

    if (!code || code.length !== 6) return res.status(400).json({ error: 'Invalid room code' })
    if (!playerName?.trim())        return res.status(400).json({ error: 'playerName required' })

    const room = await getRoom(code)
    if (!room?.hostName) return res.status(404).json({ error: 'Room not found' })
    if (room.status === 'live')   return res.status(409).json({ error: 'Auction already started' })
    if (room.status === 'ended')  return res.status(409).json({ error: 'Auction already ended' })

    const players = await getPlayers(code)
    if (players.includes(playerName.trim())) {
      // Already in room — just return room info (reconnect)
      return res.json({ roomCode: code, room, players, alreadyJoined: true })
    }

    if (parseInt(room.maxPlayers) <= players.length) {
      return res.status(409).json({ error: 'Room is full' })
    }

    await addPlayer(code, playerName.trim(), parseInt(room.budget))
    const updatedPlayers = await getPlayers(code)

    console.log(`✅ ${playerName} joined room ${code}`)
    res.json({ roomCode: code, room, players: updatedPlayers })
  } catch (err) {
    console.error('join-room error:', err)
    res.status(500).json({ error: 'Failed to join room' })
  }
})

/* ─── GET /api/room/:code ─── */
router.get('/room/:code', async (req, res) => {
  try {
    const code = req.params.code.toUpperCase()
    const [room, players] = await Promise.all([getRoom(code), getPlayers(code)])
    if (!room?.hostName) return res.status(404).json({ error: 'Room not found' })
    res.json({ room, players })
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch room' })
  }
})

export default router

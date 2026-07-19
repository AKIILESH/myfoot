import {
  getRoom, getPlayers, getBudgets, getSquads,
  setHostSocket, setStatus, storeFootballers,
  getFootballerIdAt, getFootballerCount, advancePlayer,
  updateBid, getCurrentBid, soldPlayer,
} from '../redis/room.js'

/* ─── Football player catalogue (server-side) ─── */
const FOOTBALLERS = [
  { id: 1,  name: 'Lionel Messi',           pos: 'FW', rating: 94, club: 'Inter Miami',  country: '🇦🇷', base: 80 },
  { id: 2,  name: 'Kylian Mbappé',          pos: 'FW', rating: 93, club: 'Real Madrid',  country: '🇫🇷', base: 75 },
  { id: 3,  name: 'Erling Haaland',         pos: 'FW', rating: 92, club: 'Man City',     country: '🇳🇴', base: 70 },
  { id: 4,  name: 'Vinicius Jr.',           pos: 'FW', rating: 91, club: 'Real Madrid',  country: '🇧🇷', base: 65 },
  { id: 5,  name: 'Rodri',                  pos: 'MF', rating: 91, club: 'Man City',     country: '🇪🇸', base: 60 },
  { id: 6,  name: 'Pedri',                  pos: 'MF', rating: 88, club: 'Barcelona',    country: '🇪🇸', base: 55 },
  { id: 7,  name: 'Lamine Yamal',           pos: 'FW', rating: 87, club: 'Barcelona',    country: '🇪🇸', base: 50 },
  { id: 8,  name: 'Phil Foden',             pos: 'MF', rating: 88, club: 'Man City',     country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', base: 55 },
  { id: 9,  name: 'Trent Alexander-Arnold', pos: 'DF', rating: 87, club: 'Real Madrid',  country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', base: 45 },
  { id: 10, name: 'ter Stegen',             pos: 'GK', rating: 88, club: 'Barcelona',    country: '🇩🇪', base: 50 },
  { id: 11, name: 'Rúben Dias',             pos: 'DF', rating: 88, club: 'Man City',     country: '🇵🇹', base: 48 },
  { id: 12, name: 'Bukayo Saka',            pos: 'FW', rating: 87, club: 'Arsenal',      country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', base: 52 },
  { id: 13, name: 'Jude Bellingham',        pos: 'MF', rating: 90, club: 'Real Madrid',  country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', base: 68 },
  { id: 14, name: 'Virgil van Dijk',        pos: 'DF', rating: 89, club: 'Liverpool',    country: '🇳🇱', base: 55 },
  { id: 15, name: 'Harry Kane',             pos: 'FW', rating: 90, club: 'Bayern Munich',country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', base: 65 },
  { id: 16, name: 'Alisson Becker',         pos: 'GK', rating: 89, club: 'Liverpool',    country: '🇧🇷', base: 52 },
  { id: 17, name: 'Kevin De Bruyne',        pos: 'MF', rating: 91, club: 'Man City',     country: '🇧🇪', base: 70 },
  { id: 18, name: 'Antoine Griezmann',      pos: 'FW', rating: 87, club: 'Atletico',     country: '🇫🇷', base: 50 },
  { id: 19, name: 'Federico Valverde',      pos: 'MF', rating: 87, club: 'Real Madrid',  country: '🇺🇾', base: 52 },
  { id: 20, name: 'Gavi',                   pos: 'MF', rating: 87, club: 'Barcelona',    country: '🇪🇸', base: 50 },
]

const getFootballerById = (id) => FOOTBALLERS.find(f => f.id === parseInt(id))
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

/* ─── In-memory timer map ─── */
// roomCode → { interval, timeLeft }
const timers = new Map()

function clearTimer(roomCode) {
  const t = timers.get(roomCode)
  if (t) { clearInterval(t.interval); timers.delete(roomCode) }
}

/* ─── Main socket setup ─── */
export default function registerHandlers(io) {

  /* ─────────────── Auction engine ─────────────── */

  async function startNextPlayer(roomCode) {
    const room = await getRoom(roomCode)
    if (!room) return

    const idx   = parseInt(room.currentPlayerIdx) || 0
    const total = await getFootballerCount(roomCode)

    if (idx >= total) {
      // All players done — end auction
      await setStatus(roomCode, 'ended')
      const [players, budgets, squads] = await Promise.all([
        getPlayers(roomCode),
        getBudgets(roomCode),
        getSquads(roomCode),
      ])
      const results = players.map(name => ({
        name,
        budget: parseInt(budgets[name]) || 0,
        squad: squads[name] || [],
      })).sort((a, b) => b.squad.length - a.squad.length)

      io.to(roomCode).emit('auction-ended', { results })
      clearTimer(roomCode)
      console.log(`🏁 Auction ended: ${roomCode}`)
      return
    }

    // Reset bid state for this player
    await updateBid(roomCode, '', 0)

    const footballerId = await getFootballerIdAt(roomCode, idx)
    const footballer   = getFootballerById(footballerId)
    if (!footballer) { await advancePlayer(roomCode); return startNextPlayer(roomCode) }

    io.to(roomCode).emit('player-up', {
      player: footballer,
      idx,
      total,
    })

    const timerSecs = parseInt(room.timerSecs) || 20
    startTimer(roomCode, timerSecs, footballer, io)
  }

  function startTimer(roomCode, secs, footballer, io) {
    clearTimer(roomCode)
    let timeLeft = secs

    const interval = setInterval(async () => {
      timeLeft--
      io.to(roomCode).emit('timer-tick', { timeLeft })

      if (timeLeft <= 0) {
        clearTimer(roomCode)
        const { bid, bidder } = await getCurrentBid(roomCode)

        if (bid > 0 && bidder) {
          // SOLD
          await soldPlayer(roomCode, bidder, bid, footballer)
          const [budgets, squads] = await Promise.all([getBudgets(roomCode), getSquads(roomCode)])
          io.to(roomCode).emit('player-sold', {
            player: footballer,
            winner: bidder,
            amount: bid,
            budgets,
            squads,
          })
        } else {
          // UNSOLD
          io.to(roomCode).emit('unsold', { player: footballer })
        }

        await advancePlayer(roomCode)
        // Brief pause then next player
        setTimeout(() => startNextPlayer(roomCode), 2500)
      }
    }, 1000)

    timers.set(roomCode, { interval, timeLeft })
  }

  /* ─────────────── Socket events ─────────────── */

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id}`)

    /* ── join-room ── */
    socket.on('join-room', async ({ roomCode, playerName }) => {
      try {
        const code = roomCode?.toUpperCase()
        const room = await getRoom(code)
        if (!room?.hostName) return socket.emit('error', { message: 'Room not found' })

        // Tag socket with identity
        socket.roomCode   = code
        socket.playerName = playerName

        socket.join(code)
        console.log(`👤 ${playerName} joined socket room ${code}`)

        // If this is the host connecting, store their socket id
        if (playerName === room.hostName) {
          await setHostSocket(code, socket.id)
        }

        // Send current room state to the joining socket
        const [players, budgets] = await Promise.all([getPlayers(code), getBudgets(code)])
        socket.emit('room-state', { room, players, budgets })

        // Broadcast updated player list to everyone
        io.to(code).emit('room-update', { players, budgets })
      } catch (err) {
        console.error('join-room socket error:', err)
        socket.emit('error', { message: 'Failed to join room' })
      }
    })

    /* ── start-auction ── */
    socket.on('start-auction', async ({ roomCode }) => {
      try {
        const code = roomCode?.toUpperCase()
        const room = await getRoom(code)

        if (!room)                        return socket.emit('error', { message: 'Room not found' })
        if (room.hostSocketId !== socket.id) return socket.emit('error', { message: 'Only the host can start' })
        if (room.status !== 'waiting')    return socket.emit('error', { message: 'Already started' })

        // Shuffle footballer IDs and store
        const shuffled = shuffle(FOOTBALLERS.map(f => f.id))
        await storeFootballers(code, shuffled)
        await setStatus(code, 'live')

        io.to(code).emit('auction-started', { totalPlayers: FOOTBALLERS.length })
        console.log(`🚀 Auction started: ${code}`)

        // Small delay then first player
        setTimeout(() => startNextPlayer(code), 1000)
      } catch (err) {
        console.error('start-auction error:', err)
        socket.emit('error', { message: 'Failed to start auction' })
      }
    })

    /* ── place-bid ── */
    socket.on('place-bid', async ({ roomCode, amount }) => {
      try {
        const code       = roomCode?.toUpperCase()
        const playerName = socket.playerName
        if (!playerName) return

        const room = await getRoom(code)
        if (room?.status !== 'live') return socket.emit('error', { message: 'Auction not live' })

        const { bid: currentBid } = await getCurrentBid(code)
        const parsedAmount = parseInt(amount)

        if (parsedAmount <= currentBid) {
          return socket.emit('error', { message: `Bid must be higher than £${currentBid}M` })
        }

        // Check budget
        const budgets = await getBudgets(code)
        const myBudget = parseInt(budgets[playerName]) || 0
        if (parsedAmount > myBudget) {
          return socket.emit('error', { message: 'Insufficient budget' })
        }

        await updateBid(code, playerName, parsedAmount)

        // Reset timer
        const footballer = await (async () => {
          const r = await getRoom(code)
          const ftId = await getFootballerIdAt(code, parseInt(r.currentPlayerIdx))
          return getFootballerById(ftId)
        })()

        const timerSecs = parseInt(room.timerSecs) || 20
        startTimer(code, timerSecs, footballer, io)

        io.to(code).emit('bid-update', {
          bidder: playerName,
          amount: parsedAmount,
          timeLeft: timerSecs,
        })

        console.log(`💰 ${playerName} bid £${parsedAmount}M in room ${code}`)
      } catch (err) {
        console.error('place-bid error:', err)
        socket.emit('error', { message: 'Failed to place bid' })
      }
    })

    /* ── leave-room (explicit: host clicks Leave button) ── */
    socket.on('leave-room', async ({ roomCode }) => {
      const code = roomCode?.toUpperCase()
      if (!code) return
      await handleHostLeave(code, socket, io)
    })

    /* ── disconnect (tab closed / network drop) ── */
    socket.on('disconnect', async () => {
      console.log(`🔌 Socket disconnected: ${socket.id} (${socket.playerName || 'unknown'})`)
      if (socket.roomCode) {
        await handleHostLeave(socket.roomCode, socket, io)
      }
    })
  })
}

/* ─── Shared host-leave logic ─── */
async function handleHostLeave(code, socket, io) {
  try {
    const room = await getRoom(code)
    if (!room?.hostName) return                        // room already gone
    if (room.hostSocketId !== socket.id) return        // not the host

    console.log(`🚪 Host left — closing room ${code}`)

    // Stop any running auction timer
    clearTimer(code)

    // Notify all guests before deleting
    io.to(code).emit('room-closed', {
      message: `${room.hostName} (host) left. The room has been closed.`,
    })

    // Wipe room from Redis
    await deleteRoom(code)

    console.log(`🗑  Room ${code} deleted from Redis`)
  } catch (err) {
    console.error('handleHostLeave error:', err)
  }
}

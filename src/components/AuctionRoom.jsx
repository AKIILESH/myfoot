import { useState, useEffect, useRef } from 'react'
import socket, { emitWhenConnected } from '../socket.js'

const POS_META = {
  FW: { bg: 'rgba(255,64,96,0.15)',   color: '#ff4060' },
  MF: { bg: 'rgba(41,121,255,0.15)',  color: '#2979ff' },
  DF: { bg: 'rgba(0,230,118,0.15)',   color: '#00e676' },
  GK: { bg: 'rgba(255,193,7,0.15)',   color: '#ffc107' },
}

const TIMER_FULL = 20

export default function AuctionRoom({ roomData, onLeave }) {
  const { roomCode, auctionName, myName, hostName, players: initialPlayers, squadSize } = roomData

  // ── Auction state (all server-driven) ──
  const [currentPlayer, setCurrentPlayer] = useState(null)
  const [playerIdx, setPlayerIdx]         = useState(0)
  const [totalPlayers, setTotalPlayers]   = useState(roomData.totalPlayers || 20)
  const [timeLeft, setTimeLeft]           = useState(TIMER_FULL)
  const [currentBid, setCurrentBid]       = useState(0)
  const [currentBidder, setBidder]        = useState('')
  const [budgets, setBudgets]             = useState({})
  const [squads, setSquads]               = useState({})
  const [log, setLog]                     = useState([])
  const [sold, setSold]                   = useState([])
  const [bidAnim, setBidAnim]             = useState(false)
  const [soldAnim, setSoldAnim]           = useState(null)
  const [unsoldAnim, setUnsoldAnim]       = useState(null)
  const [over, setOver]                   = useState(false)
  const [results, setResults]             = useState([])
  const [customBid, setCustom]            = useState('')
  const [bidError, setBidError]           = useState('')
  const [managers, setManagers]           = useState(initialPlayers || [])
  const [roomClosed, setRoomClosed]       = useState(false)
  const [closedMsg, setClosedMsg]         = useState('')

  const myBudget = parseInt(budgets[myName]) || 0
  const mySquad  = squads[myName] || []

  const addLog = (msg) =>
    setLog(prev => [{ msg, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }, ...prev].slice(0, 40))

  useEffect(() => {
    /* ── Socket listeners ── */
    const onRoomState = ({ budgets: b, players }) => {
      setBudgets(b || {})
      if (players) setManagers(players)
    }

    const onPlayerUp = ({ player, idx, total }) => {
      setCurrentPlayer(player)
      setPlayerIdx(idx)
      setTotalPlayers(total)
      setCurrentBid(0)
      setBidder('')
      setTimeLeft(TIMER_FULL)
      setSoldAnim(null)
      setUnsoldAnim(null)
      setBidError('')
      addLog(`🎯 ${player.name} is up for auction — Base £${player.base}M`)
    }

    const onBidUpdate = ({ bidder, amount, timeLeft }) => {
      setCurrentBid(amount)
      setBidder(bidder)
      setTimeLeft(timeLeft)
      setBidAnim(true)
      setTimeout(() => setBidAnim(false), 500)
      addLog(`💰 ${bidder} bid £${amount}M`)
    }

    const onTimerTick = ({ timeLeft }) => {
      setTimeLeft(timeLeft)
    }

    const onPlayerSold = ({ player, winner, amount, budgets: b, squads: s }) => {
      setBudgets(b || {})
      setSquads(s || {})
      setSold(prev => [...prev, { player, winner, amount }])
      setSoldAnim({ player, winner, amount })
      addLog(`🏷 ${player.name} → ${winner} for £${amount}M`)
      setTimeout(() => setSoldAnim(null), 2200)
    }

    const onUnsold = ({ player }) => {
      setUnsoldAnim(player)
      addLog(`⏭ ${player.name} went unsold`)
      setTimeout(() => setUnsoldAnim(null), 2000)
    }

    const onAuctionEnded = ({ results: r }) => {
      setResults(r)
      setOver(true)
      addLog('🏁 Auction ended!')
    }

    const onRoomClosed = ({ message }) => {
      // Stop everything — host left mid-auction
      clearInterval() // timers are server-side, just update UI
      setClosedMsg(message)
      setRoomClosed(true)
      setTimeout(() => onLeave(), 3000)
    }

    const onError = ({ message }) => {
      setBidError(message)
      setTimeout(() => setBidError(''), 3000)
    }

    socket.on('room-state',    onRoomState)
    socket.on('player-up',     onPlayerUp)
    socket.on('bid-update',    onBidUpdate)
    socket.on('timer-tick',    onTimerTick)
    socket.on('player-sold',   onPlayerSold)
    socket.on('unsold',        onUnsold)
    socket.on('auction-ended', onAuctionEnded)
    socket.on('room-closed',   onRoomClosed)
    socket.on('error',         onError)

    emitWhenConnected('join-room', { roomCode, playerName: myName })

    return () => {
      socket.off('room-state',    onRoomState)
      socket.off('player-up',     onPlayerUp)
      socket.off('bid-update',    onBidUpdate)
      socket.off('timer-tick',    onTimerTick)
      socket.off('player-sold',   onPlayerSold)
      socket.off('unsold',        onUnsold)
      socket.off('auction-ended', onAuctionEnded)
      socket.off('room-closed',   onRoomClosed)
      socket.off('error',         onError)
    }
  }, [])

  const placeBid = (amount) => {
    if (!currentPlayer) return
    setBidError('')
    socket.emit('place-bid', { roomCode, amount })
  }

  const handleCustom = () => {
    const v = parseFloat(customBid)
    if (isNaN(v) || v <= 0) return
    placeBid(v)
    setCustom('')
  }

  const handleLeave = () => {
    socket.emit('leave-room', { roomCode })
    onLeave()
  }

  const timerPct   = (timeLeft / TIMER_FULL) * 100
  const timerColor = timeLeft <= 5 ? '#ff4060' : timeLeft <= 10 ? '#ffc107' : '#00e676'
  const quickBids  = currentPlayer
    ? [currentPlayer.base, (currentBid || currentPlayer.base) + 5, (currentBid || currentPlayer.base) + 10, (currentBid || currentPlayer.base) + 25]
        .filter((v, i, a) => a.indexOf(v) === i && v > currentBid && v <= myBudget)
    : []

  /* ─── ROOM CLOSED SCREEN ─── */
  if (roomClosed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-10"
        style={{ background: '#050a14' }}>
        <div className="text-center flex flex-col gap-5 max-w-sm">
          <div className="text-6xl">🚫</div>
          <h1 className="font-display font-black text-3xl text-white tracking-tight">Room Closed</h1>
          <p className="text-white/50 text-sm leading-relaxed">{closedMsg}</p>
          <div className="flex items-center justify-center gap-2 text-white/25 text-xs">
            <span className="w-3 h-3 rounded-full border-2 border-white/20 border-t-white/50 animate-spin" />
            Returning to home…
          </div>
        </div>
      </div>
    )
  }

  /* ─── END SCREEN ─── */
  if (over) {
    const winner = results[0]
    return (
      <div className="min-h-screen flex items-center justify-center p-10"
        style={{ background: 'radial-gradient(ellipse at center, rgba(0,180,80,0.06) 0%, #050a14 70%)' }}>
        <div className="rounded-[28px] max-w-xl w-full p-10 text-center flex flex-col gap-6"
          style={{ background: 'rgba(10,18,35,0.95)', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 40px 80px rgba(0,0,0,0.6)' }}>
          <div className="text-7xl animate-bounce">🏆</div>
          <h1 className="font-display font-black text-5xl tracking-tighter" style={{ background: 'linear-gradient(135deg, #00e676, #ffc107)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
            Auction Over!
          </h1>
          <p className="text-sm text-white/35">{auctionName}</p>

          {winner && (
            <div className="rounded-2xl p-5 border" style={{ background: 'rgba(255,193,7,0.07)', borderColor: 'rgba(255,193,7,0.2)' }}>
              <div className="text-xs font-bold tracking-widest uppercase text-yellow-400/60 mb-1">Most Players Won</div>
              <div className="font-display font-black text-3xl" style={{ color: '#ffc107' }}>{winner.name}</div>
              <div className="text-sm text-white/40 mt-1">{winner.squad.length} players · £{winner.budget}M remaining</div>
            </div>
          )}

          <div className="flex flex-col gap-3 text-left">
            {results.map((r, rank) => (
              <div key={r.name}
                className="rounded-2xl p-4 border"
                style={{
                  background: r.name === myName ? 'rgba(0,230,118,0.05)' : 'rgba(255,255,255,0.025)',
                  borderColor: r.name === myName ? 'rgba(0,230,118,0.2)' : 'rgba(255,255,255,0.07)',
                }}>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display font-bold text-[15px] text-white">
                    {rank === 0 ? '🥇 ' : rank === 1 ? '🥈 ' : rank === 2 ? '🥉 ' : `${rank+1}. `}{r.name}
                    {r.name === myName && <span className="text-xs ml-2 opacity-60">(You)</span>}
                  </span>
                  <span className="text-sm font-bold" style={{ color: '#ffc107' }}>£{r.budget}M left</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.squad.map(p => (
                    <span key={p.id} className="text-xs px-2.5 py-1 rounded-md text-white/60"
                      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                      {p.name}
                    </span>
                  ))}
                  {r.squad.length === 0 && <span className="text-xs text-white/20 italic">No players won</span>}
                </div>
              </div>
            ))}
          </div>

          <button onClick={handleLeave}
            className="self-center px-8 py-3.5 rounded-xl font-display font-bold text-[15px] text-white/70 border border-white/12 hover:bg-white/8 hover:border-white/25 hover:text-white transition-all duration-200"
            style={{ background: 'rgba(255,255,255,0.05)' }}>
            ← Back to Home
          </button>
        </div>
      </div>
    )
  }

  /* ─── LIVE AUCTION ─── */
  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#050a14' }}>

      {/* Header */}
      <header className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 border-b border-white/7"
        style={{ background: 'rgba(8,15,28,0.92)', backdropFilter: 'blur(16px)' }}>
        <div className="flex items-center gap-3.5">
          <button onClick={handleLeave}
            className="px-3.5 py-2 rounded-lg text-[13px] font-semibold border transition-all duration-200 text-white/50 border-white/10 hover:bg-red-500/12 hover:border-red-500/30 hover:text-red-400">
            ← Leave
          </button>
          <div>
            <div className="font-display font-bold text-base text-white">{auctionName}</div>
            <div className="text-[11px] text-white/30 font-mono tracking-wider">#{roomCode}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" style={{ boxShadow: '0 0 10px #ff4060' }} />
          <span className="font-display font-black text-xs tracking-widest text-red-500">LIVE</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[10px] font-bold tracking-widest uppercase text-white/35">My Budget</div>
            <div className="font-display font-black text-xl" style={{ color: '#ffc107', textShadow: '0 0 15px rgba(255,193,7,0.4)' }}>
              £{myBudget}M
            </div>
          </div>
          <div className="text-sm text-white/40 font-semibold px-3 py-1.5 rounded-lg border border-white/8"
            style={{ background: 'rgba(255,255,255,0.05)' }}>
            {playerIdx + 1} / {totalPlayers}
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">

        {/* Left: Managers */}
        <aside className="w-64 flex-shrink-0 flex flex-col gap-2.5 p-4 border-r border-white/6 overflow-y-auto"
          style={{ background: 'rgba(5,10,20,0.6)' }}>
          <p className="text-[11px] font-bold tracking-widest uppercase text-white/35 mb-1">Managers</p>
          {managers.map((name, i) => (
            <div key={name}
              className="flex items-center gap-2.5 rounded-xl p-3 border transition-all duration-250"
              style={{
                background: name === currentBidder ? 'rgba(255,193,7,0.07)' : name === myName ? 'rgba(0,230,118,0.04)' : 'rgba(255,255,255,0.025)',
                border: name === currentBidder ? '1px solid rgba(255,193,7,0.35)' : name === myName ? '1px solid rgba(0,230,118,0.18)' : '1px solid rgba(255,255,255,0.07)',
                boxShadow: name === currentBidder ? '0 0 15px rgba(255,193,7,0.1)' : 'none',
              }}>
              <div className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm flex-shrink-0"
                style={{ background: `linear-gradient(135deg, hsl(${i * 47 % 360},60%,32%), hsl(${(i * 47 + 30) % 360},60%,22%))`, color: '#fff' }}>
                {name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-semibold text-white truncate">{name}{name === myName ? ' (You)' : ''}</div>
                <div className="text-xs font-bold" style={{ color: '#ffc107' }}>£{parseInt(budgets[name]) || 0}M</div>
              </div>
              <div className="flex-shrink-0 text-center">
                <div className="font-display font-black text-base text-white/40">{(squads[name] || []).length}</div>
                <div className="text-[9px] text-white/25 uppercase">won</div>
              </div>
              {name === currentBidder && (
                <span className="absolute text-[8px] font-black tracking-wide text-pitch-950 px-1.5 py-0.5 rounded"
                  style={{ background: '#ffc107', top: '-6px', right: '6px', position: 'absolute' }}>
                  LEADING
                </span>
              )}
            </div>
          ))}

          {sold.length > 0 && (
            <div className="mt-2 flex flex-col gap-1.5">
              <p className="text-[10px] font-bold tracking-widest uppercase text-white/25">Sold</p>
              {[...sold].reverse().map((s, i) => (
                <div key={i} className="rounded-lg p-2" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="text-xs font-semibold text-white/70 truncate">{s.player.name}</div>
                  <div className="text-[11px] text-white/30">{s.winner} · £{s.amount}M</div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Center */}
        <main className="flex-1 flex flex-col items-center py-7 px-6 gap-6 overflow-y-auto relative">

          {/* Sold overlay */}
          {soldAnim && (
            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
              style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
              <div className="text-center animate-bounce">
                <div className="text-5xl mb-3">🏷</div>
                <div className="font-display font-black text-4xl text-white">{soldAnim.player.name}</div>
                <div className="font-display font-black text-2xl mt-1" style={{ color: '#00e676' }}>SOLD · £{soldAnim.amount}M</div>
                <div className="text-white/60 mt-1">to {soldAnim.winner}</div>
              </div>
            </div>
          )}

          {/* Unsold overlay */}
          {unsoldAnim && (
            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
              style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
              <div className="text-center">
                <div className="text-5xl mb-3">⏭</div>
                <div className="font-display font-black text-4xl text-white">{unsoldAnim.name}</div>
                <div className="text-white/50 mt-1 text-lg">Unsold — no bids</div>
              </div>
            </div>
          )}

          {currentPlayer ? (
            <>
              {/* Timer ring */}
              <div className="flex items-center gap-3">
                <div className="relative w-16 h-16">
                  <div className="absolute inset-0 rounded-full timer-ring"
                    style={{ '--ring-pct': `${timerPct}%`, '--ring-color': timerColor }} />
                  <div className="absolute inset-2 rounded-full flex items-center justify-center"
                    style={{ background: '#080f1e' }}>
                    <span className="font-display font-black text-xl transition-colors duration-500" style={{ color: timerColor }}>
                      {timeLeft}
                    </span>
                  </div>
                </div>
                <span className="text-sm text-white/35">seconds left</span>
              </div>

              {/* Player Card */}
              <div className={`relative rounded-3xl p-8 w-full max-w-sm text-center overflow-hidden transition-all duration-300
                ${bidAnim ? 'shadow-[0_0_40px_rgba(255,193,7,0.3)]' : ''}`}
                style={{
                  background: 'rgba(10,18,35,0.9)',
                  border: bidAnim ? '1px solid rgba(255,193,7,0.5)' : '1px solid rgba(255,255,255,0.08)',
                  backdropFilter: 'blur(16px)',
                  boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                }}>

                {/* Watermark rating */}
                <div className="absolute -top-4 -right-2 font-display font-black text-[130px] leading-none select-none pointer-events-none"
                  style={{ color: 'rgba(255,255,255,0.025)' }}>{currentPlayer.rating}</div>

                <div className="flex items-center justify-center gap-3 mb-4">
                  <span className="text-5xl">{currentPlayer.country}</span>
                  <span className="text-xs font-black px-2.5 py-1.5 rounded-lg"
                    style={{ background: POS_META[currentPlayer.pos].bg, color: POS_META[currentPlayer.pos].color }}>
                    {currentPlayer.pos}
                  </span>
                </div>

                <h2 className="font-display font-black text-2xl text-white tracking-tight mb-1">{currentPlayer.name}</h2>
                <p className="text-sm text-white/40 mb-5">{currentPlayer.club}</p>

                <div className="flex items-center justify-center gap-2 mb-5">
                  <div className="w-13 h-13 rounded-full flex items-center justify-center font-display font-black text-xl"
                    style={{ background: 'linear-gradient(135deg, #e6a800, #ffc107)', color: '#040a10', width: 52, height: 52, boxShadow: '0 0 20px rgba(255,193,7,0.4)' }}>
                    {currentPlayer.rating}
                  </div>
                  <span className="text-xs font-bold text-white/30 tracking-widest">OVR</span>
                </div>

                <div className="rounded-2xl p-4 flex flex-col gap-1" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <span className="text-[10px] font-bold tracking-widest uppercase text-white/30">
                    {currentBid > 0 ? 'Current Bid' : 'Base Price'}
                  </span>
                  <span className="font-display font-black text-3xl tracking-tight" style={{ color: '#00e676', textShadow: '0 0 20px rgba(0,230,118,0.4)' }}>
                    £{currentBid > 0 ? currentBid : currentPlayer.base}M
                  </span>
                  {currentBidder && (
                    <span className="text-xs font-semibold" style={{ color: '#ffc107' }}>
                      {currentBidder === myName ? '⭐ Your bid' : `by ${currentBidder}`}
                    </span>
                  )}
                </div>
              </div>

              {/* Bid controls */}
              <div className="w-full max-w-sm flex flex-col gap-3">
                <div className="flex flex-wrap gap-2 justify-center">
                  {quickBids.map(b => (
                    <button key={b} onClick={() => placeBid(b)}
                      className="font-display font-bold text-[15px] px-5 py-2.5 rounded-xl border transition-all duration-200 hover:-translate-y-0.5"
                      style={{
                        background: 'rgba(0,230,118,0.1)',
                        border: '1px solid rgba(0,230,118,0.25)',
                        color: '#00e676',
                      }}>
                      £{b}M
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input className="form-input flex-1" type="number" placeholder="Custom bid (M)…"
                    value={customBid} onChange={e => setCustom(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleCustom()}
                    min={currentBid + 1} style={{ WebkitAppearance: 'none' }} />
                  <button onClick={handleCustom}
                    className="btn-neon px-5 text-sm font-black tracking-wide">BID</button>
                </div>

                {bidError && (
                  <div className="text-center text-sm font-medium text-red-400 rounded-xl py-2 border border-red-500/20"
                    style={{ background: 'rgba(255,64,96,0.08)' }}>
                    ⚠️ {bidError}
                  </div>
                )}

                {myBudget < (currentBid || currentPlayer.base) && !bidError && (
                  <div className="text-center text-sm font-medium text-white/30 rounded-xl py-2"
                    style={{ background: 'rgba(255,255,255,0.03)' }}>
                    Insufficient budget to bid
                  </div>
                )}
              </div>

              {/* Up next */}
              <div className="flex items-center gap-2 flex-wrap justify-center">
                <span className="text-xs text-white/30">Player {playerIdx + 1} of {totalPlayers}</span>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-4 mt-10">
              <span className="w-12 h-12 rounded-full border-4 border-white/10 border-t-neon animate-spin" />
              <p className="text-white/40 font-semibold">Waiting for first player{currentBidder}…</p>
            </div>
          )}
        </main>

        {/* Right: Log + My Squad */}
        <aside className="w-64 flex-shrink-0 flex flex-col gap-3 p-4 border-l border-white/6 overflow-y-auto"
          style={{ background: 'rgba(5,10,20,0.6)' }}>
          <p className="text-[11px] font-bold tracking-widest uppercase text-white/35 mb-1">Bid Log</p>

          <div className="flex flex-col gap-1.5 overflow-y-auto max-h-72 flex-1">
            {log.length === 0 && (
              <p className="text-[13px] text-white/20 text-center py-5">Auction starting…</p>
            )}
            {log.map((e, i) => (
              <div key={i}
                className="flex flex-col gap-0.5 rounded-lg px-2.5 py-2"
                style={{
                  background: i === 0 ? 'rgba(255,193,7,0.06)' : 'rgba(255,255,255,0.02)',
                  border: i === 0 ? '1px solid rgba(255,193,7,0.12)' : 'none',
                }}>
                <span className="text-[10px] text-white/20 font-mono">{e.time}</span>
                <span className="text-[12px] text-white/60 leading-snug">{e.msg}</span>
              </div>
            ))}
          </div>

          {mySquad.length > 0 && (
            <div className="border-t border-white/6 pt-3 flex flex-col gap-2">
              <p className="text-[10px] font-bold tracking-widest uppercase text-white/25">
                My Squad ({mySquad.length}/{squadSize})
              </p>
              {mySquad.map(p => (
                <div key={p.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
                  style={{ background: 'rgba(0,230,118,0.04)' }}>
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded"
                    style={{ background: POS_META[p.pos].bg, color: POS_META[p.pos].color }}>
                    {p.pos}
                  </span>
                  <span className="text-xs text-white/70 truncate">{p.name}</span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

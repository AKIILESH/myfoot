import { useState, useEffect, useRef } from 'react'
import socket, { emitWhenConnected } from '../socket.js'

export default function WaitingRoom({ roomData, onStart, onLeave }) {
  const { roomCode, auctionName, hostName, numMgrs, squadSize, myName } = roomData

  const [players, setPlayers] = useState(roomData.players || [myName])
  const [copied, setCopied]   = useState(false)
  const [dots, setDots]       = useState('.')
  const [pulseIdx, setPulse]  = useState(null)
  const [error, setError]     = useState('')
  const prevLen               = useRef(players.length)

  const remaining = numMgrs - players.length
  const isFull    = remaining <= 0

  // Animate dots
  useEffect(() => {
    const t = setInterval(() => setDots(d => d.length >= 3 ? '.' : d + '.'), 500)
    return () => clearInterval(t)
  }, [])

  // Socket setup
  useEffect(() => {
    // Join the socket room (wait for connection if not yet connected)
    emitWhenConnected('join-room', { roomCode, playerName: myName })

    const onRoomUpdate = ({ players: updatedPlayers }) => {
      setPlayers(updatedPlayers)
      if (updatedPlayers.length > prevLen.current) {
        setPulse(updatedPlayers.length - 1)
        setTimeout(() => setPulse(null), 1500)
      }
      prevLen.current = updatedPlayers.length
    }

    const onAuctionStarted = ({ totalPlayers }) => {
      onStart({ ...roomData, players, totalPlayers })
    }

    const onRoomClosed = ({ message }) => {
      // Should not happen to the host, but handle gracefully
      onLeave()
    }

    const onErr = ({ message }) => setError(message)

    socket.on('room-update',     onRoomUpdate)
    socket.on('auction-started', onAuctionStarted)
    socket.on('room-closed',     onRoomClosed)
    socket.on('error',           onErr)

    return () => {
      socket.off('room-update',     onRoomUpdate)
      socket.off('auction-started', onAuctionStarted)
      socket.off('room-closed',     onRoomClosed)
      socket.off('error',           onErr)
    }
  }, [])

  const handleStart = () => {
    socket.emit('start-auction', { roomCode })
  }

  const handleLeave = () => {
    socket.emit('leave-room', { roomCode })
    onLeave()
  }

  const copyCode = () => {
    navigator.clipboard.writeText(roomCode).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden"
      style={{ background: '#050a14' }}>

      {/* Glow orbs */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute -top-24 -left-24 w-[500px] h-[500px] rounded-full blur-[100px]"
          style={{ background: 'radial-gradient(circle, rgba(0,230,118,0.08) 0%, transparent 70%)' }} />
        <div className="absolute -bottom-20 -right-20 w-[400px] h-[400px] rounded-full blur-[80px]"
          style={{ background: 'radial-gradient(circle, rgba(255,193,7,0.06) 0%, transparent 70%)' }} />
      </div>

      <button onClick={handleLeave}
        className="absolute top-6 left-6 text-sm font-semibold text-white/40 hover:text-white/70 transition-colors">
        ← Leave Room
      </button>

      <div className="relative z-10 w-full max-w-md flex flex-col gap-6">

        {/* Header */}
        <div className="text-center flex flex-col gap-2">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold tracking-widest uppercase self-center"
            style={{ background: 'rgba(0,230,118,0.08)', border: '1px solid rgba(0,230,118,0.2)', color: '#00e676' }}>
            <span className="w-2 h-2 rounded-full animate-pulse"
              style={{ background: '#00e676', boxShadow: '0 0 8px #00e676' }} />
            Waiting for players{dots}
          </div>
          <h1 className="font-display font-black text-4xl text-white tracking-tight">{auctionName}</h1>
          <p className="text-white/40 text-sm">You are the host · <span className="text-white/60 font-semibold">{myName}</span></p>
        </div>

        {/* Room Code */}
        <div className="rounded-2xl p-6 flex flex-col gap-3"
          style={{ background: 'rgba(0,230,118,0.05)', border: '1px solid rgba(0,230,118,0.18)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'rgba(0,230,118,0.7)' }}>
              Room Code
            </span>
            <span className="text-xs text-white/30">Share with managers</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono font-black tracking-[0.3em] text-4xl"
              style={{ color: '#00e676', textShadow: '0 0 30px rgba(0,230,118,0.5)' }}>
              {roomCode}
            </span>
            <button onClick={copyCode}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all duration-200"
              style={{
                background: copied ? 'rgba(0,230,118,0.2)' : 'rgba(0,230,118,0.1)',
                border: '1px solid rgba(0,230,118,0.3)',
                color: '#00e676',
              }}>
              {copied ? '✓ Copied!' : '📋 Copy'}
            </button>
          </div>
        </div>

        {/* Info pills */}
        <div className="flex gap-3 justify-center flex-wrap">
          {[
            { icon: '👥', label: `${numMgrs} Managers` },
            { icon: '⚽', label: `${squadSize} Players/squad` },
          ].map(({ icon, label }) => (
            <div key={label} className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium text-white/50"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
              {icon} {label}
            </div>
          ))}
        </div>

        {/* Players */}
        <div className="rounded-2xl p-5 flex flex-col gap-4"
          style={{ background: 'rgba(10,18,35,0.85)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(16px)' }}>

          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-white/70 font-display">Managers Joined</span>
            <span className="font-display font-black text-lg" style={{ color: isFull ? '#00e676' : '#fff' }}>
              {players.length}<span className="text-white/30 font-normal text-sm"> / {numMgrs}</span>
            </span>
          </div>

          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
            <div className="h-full rounded-full transition-all duration-700 ease-out"
              style={{
                width: `${(players.length / numMgrs) * 100}%`,
                background: 'linear-gradient(90deg, #00b359, #00e676)',
                boxShadow: '0 0 12px rgba(0,230,118,0.4)',
              }} />
          </div>

          <div className="flex flex-col gap-2">
            {Array.from({ length: numMgrs }).map((_, i) => {
              const name    = players[i]
              const isMe    = name === myName
              const isPulse = pulseIdx === i

              return (
                <div key={i}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-400"
                  style={{
                    background: name
                      ? isMe ? 'rgba(0,230,118,0.07)' : isPulse ? 'rgba(255,193,7,0.07)' : 'rgba(255,255,255,0.04)'
                      : 'rgba(255,255,255,0.02)',
                    border: name
                      ? isMe ? '1px solid rgba(0,230,118,0.22)' : isPulse ? '1px solid rgba(255,193,7,0.3)' : '1px solid rgba(255,255,255,0.07)'
                      : '1px dashed rgba(255,255,255,0.07)',
                    transform: isPulse ? 'scale(1.02)' : 'scale(1)',
                    boxShadow: isPulse ? '0 0 20px rgba(255,193,7,0.12)' : 'none',
                  }}>

                  <div className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm flex-shrink-0"
                    style={{
                      background: name
                        ? `linear-gradient(135deg, hsl(${(i * 53) % 360},55%,32%), hsl(${(i * 53 + 40) % 360},55%,22%))`
                        : 'rgba(255,255,255,0.05)',
                      color: name ? '#fff' : 'rgba(255,255,255,0.12)',
                    }}>
                    {name ? name.charAt(0).toUpperCase() : i + 1}
                  </div>

                  <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
                    {name ? (
                      <>
                        <span className="font-semibold text-[14px] text-white truncate">{name}</span>
                        {isMe && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{ background: 'rgba(0,230,118,0.15)', color: '#00e676', border: '1px solid rgba(0,230,118,0.25)' }}>
                            You · Host
                          </span>
                        )}
                        {isPulse && !isMe && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse"
                            style={{ background: 'rgba(255,193,7,0.15)', color: '#ffc107', border: '1px solid rgba(255,193,7,0.25)' }}>
                            Just joined!
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-[13px] text-white/25">Waiting{dots}</span>
                    )}
                  </div>

                  <div className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{
                      background: name ? '#00e676' : 'rgba(255,255,255,0.1)',
                      boxShadow: name ? '0 0 8px rgba(0,230,118,0.6)' : 'none',
                    }} />
                </div>
              )
            })}
          </div>
        </div>

        {error && (
          <div className="text-center text-sm text-red-400 font-medium py-2 px-4 rounded-xl"
            style={{ background: 'rgba(255,64,96,0.1)', border: '1px solid rgba(255,64,96,0.2)' }}>
            ⚠️ {error}
          </div>
        )}

        {/* CTA */}
        {isFull ? (
          <button onClick={handleStart}
            className="w-full py-4 text-base font-black font-display rounded-2xl flex items-center justify-center gap-3 transition-all duration-300"
            style={{
              background: 'linear-gradient(135deg, #00b359, #00e676)',
              color: '#040a10',
              boxShadow: '0 0 40px rgba(0,230,118,0.4), 0 8px 30px rgba(0,0,0,0.4)',
            }}>
            🚀 Start Auction
          </button>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="w-full py-4 rounded-2xl flex items-center justify-center gap-3 text-sm font-semibold text-white/30 select-none"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
              <span className="w-3 h-3 rounded-full border-2 border-white/20 border-t-white/60 animate-spin" />
              Waiting for {remaining} more manager{remaining !== 1 ? 's' : ''}{dots}
            </div>
            {players.length > 1 && (
              <button onClick={handleStart}
                className="text-center text-xs text-white/30 hover:text-white/55 transition-colors underline underline-offset-2">
                Start early with {players.length} manager{players.length !== 1 ? 's' : ''} →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

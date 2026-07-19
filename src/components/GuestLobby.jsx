import { useState, useEffect } from 'react'
import socket, { emitWhenConnected } from '../socket.js'

export default function GuestLobby({ roomData, onStart, onLeave }) {
  const { roomCode, auctionName, hostName, numMgrs, myName } = roomData

  const [players, setPlayers] = useState(roomData.players || [myName])
  const [dots, setDots]       = useState('.')
  const [starting, setStarting]   = useState(false)
  const [roomClosed, setRoomClosed] = useState(false)
  const [closedMsg, setClosedMsg]   = useState('')

  useEffect(() => {
    const t = setInterval(() => setDots(d => d.length >= 3 ? '.' : d + '.'), 500)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    // Join socket room + announce presence (wait for connection)
    emitWhenConnected('join-room', { roomCode, playerName: myName })

    const onRoomUpdate = ({ players: updatedPlayers }) => {
      setPlayers(updatedPlayers)
    }

    const onAuctionStarted = ({ totalPlayers }) => {
      setStarting(true)
      setTimeout(() => onStart({ ...roomData, players, totalPlayers }), 700)
    }

    const onRoomClosed = ({ message }) => {
      setClosedMsg(message)
      setRoomClosed(true)
      setTimeout(() => onLeave(), 2500)
    }

    socket.on('room-update',     onRoomUpdate)
    socket.on('auction-started', onAuctionStarted)
    socket.on('room-closed',     onRoomClosed)

    return () => {
      socket.off('room-update',     onRoomUpdate)
      socket.off('auction-started', onAuctionStarted)
      socket.off('room-closed',     onRoomClosed)
    }
  }, [])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden"
      style={{ background: '#050a14' }}>

      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute -top-24 -left-24 w-[500px] h-[500px] rounded-full blur-[100px]"
          style={{ background: 'radial-gradient(circle, rgba(0,230,118,0.07) 0%, transparent 70%)' }} />
        <div className="absolute -bottom-20 -right-20 w-[400px] h-[400px] rounded-full blur-[80px]"
          style={{ background: 'radial-gradient(circle, rgba(255,193,7,0.06) 0%, transparent 70%)' }} />
      </div>

      {!starting && (
        <button onClick={onLeave}
          className="absolute top-6 left-6 text-sm font-semibold text-white/40 hover:text-white/70 transition-colors">
          ← Leave
        </button>
      )}

      <div className="relative z-10 w-full max-w-md flex flex-col gap-6">
        {roomClosed ? (
          <div className="text-center flex flex-col gap-4">
            <div className="text-6xl">🚫</div>
            <h1 className="font-display font-black text-3xl text-white tracking-tight">Room Closed</h1>
            <p className="text-white/50 text-sm px-4">{closedMsg}</p>
            <p className="text-white/25 text-xs">Redirecting to home{dots}</p>
          </div>
        ) : starting ? (
          <div className="text-center flex flex-col gap-4">
            <div className="text-7xl animate-bounce">🚀</div>
            <h1 className="font-display font-black text-4xl text-white tracking-tight">Starting!</h1>
            <p className="text-white/40">Get ready to bid{dots}</p>
          </div>
        ) : (
          <>
            <div className="text-center flex flex-col gap-2">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold tracking-widest uppercase self-center"
                style={{ background: 'rgba(0,230,118,0.08)', border: '1px solid rgba(0,230,118,0.2)', color: '#00e676' }}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#00e676', boxShadow: '0 0 8px #00e676' }} />
                Joined · Waiting for host{dots}
              </div>
              <h1 className="font-display font-black text-4xl text-white tracking-tight">{auctionName}</h1>
              <p className="text-white/40 text-sm">Host: <span className="text-white/70 font-semibold">{hostName}</span></p>
            </div>

            {/* Your card */}
            <div className="rounded-2xl p-5 flex items-center gap-4"
              style={{ background: 'rgba(0,230,118,0.06)', border: '1px solid rgba(0,230,118,0.2)' }}>
              <div className="w-12 h-12 rounded-full flex items-center justify-center font-black text-xl flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #00b359, #00e676)', color: '#040a10' }}>
                {myName.charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-display font-bold text-white text-lg">{myName}</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full self-start"
                  style={{ background: 'rgba(0,230,118,0.15)', color: '#00e676', border: '1px solid rgba(0,230,118,0.25)' }}>
                  Manager
                </span>
              </div>
            </div>

            {/* Lobby list */}
            <div className="rounded-2xl p-5 flex flex-col gap-4"
              style={{ background: 'rgba(10,18,35,0.85)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(16px)' }}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white/70 font-display">Lobby</span>
                <span className="font-display font-black text-lg text-white">
                  {players.length}<span className="text-white/30 font-normal text-sm"> / {numMgrs}</span>
                </span>
              </div>

              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                <div className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${(players.length / numMgrs) * 100}%`,
                    background: 'linear-gradient(90deg, #00b359, #00e676)',
                    boxShadow: '0 0 12px rgba(0,230,118,0.4)',
                  }} />
              </div>

              <div className="flex flex-col gap-2">
                {Array.from({ length: numMgrs }).map((_, i) => {
                  const name   = players[i]
                  const isMe   = name === myName
                  const isHost = name === hostName
                  return (
                    <div key={i}
                      className="flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-300"
                      style={{
                        background: name ? isMe ? 'rgba(0,230,118,0.07)' : 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.02)',
                        border: name ? isMe ? '1px solid rgba(0,230,118,0.22)' : '1px solid rgba(255,255,255,0.07)' : '1px dashed rgba(255,255,255,0.07)',
                      }}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center font-black text-sm flex-shrink-0"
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
                            {isHost && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(255,193,7,0.15)', color: '#ffc107', border: '1px solid rgba(255,193,7,0.25)' }}>Host</span>}
                            {isMe  && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(0,230,118,0.15)', color: '#00e676', border: '1px solid rgba(0,230,118,0.25)' }}>You</span>}
                          </>
                        ) : (
                          <span className="text-[13px] text-white/25">Waiting{dots}</span>
                        )}
                      </div>
                      <div className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ background: name ? '#00e676' : 'rgba(255,255,255,0.1)', boxShadow: name ? '0 0 8px rgba(0,230,118,0.6)' : 'none' }} />
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="w-full py-4 rounded-2xl flex items-center justify-center gap-3 text-sm font-semibold text-white/30 select-none"
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
              <span className="w-3 h-3 rounded-full border-2 border-white/20 border-t-white/60 animate-spin" />
              Waiting for <span className="text-white/50 mx-1">{hostName}</span> to start{dots}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

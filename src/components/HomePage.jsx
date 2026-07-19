import { useState, useRef, useEffect, Fragment } from 'react'
import { api } from '../api.js'

const DEMO_ROOMS = {
  'BOOT11': { name: 'Premier League Night', host: 'Alex FC', players: ['Alex', 'Sam', 'Jordan', 'Riley'], budget: 100, status: 'waiting' },
  'GOAT99': { name: 'Champions Cup Draft', host: 'Marco', players: ['Marco', 'Lucia', 'Dev', 'Chen', 'Priya'], budget: 150, status: 'waiting' },
  'KICK22': { name: 'Sunday League Auction', host: 'Jamie', players: ['Jamie', 'Chris'], budget: 80, status: 'waiting' },
}

const PLAYER_POOLS = [
  { value: 'premier_league', label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier League (50 players)' },
  { value: 'la_liga', label: '🇪🇸 La Liga (50 players)' },
  { value: 'champions_league', label: '🏆 Champions League Stars (60 players)' },
  { value: 'world_cup', label: '🌍 World Cup Legends (80 players)' },
  { value: 'all_stars', label: '⭐ All-Star Mix (100 players)' },
  { value: 'custom', label: '✏️ Custom Pool' },
]

const BID_TIMERS  = [15, 20, 30, 45, 60]
const MIN_INCS    = [{ v: 0.5, l: '£0.5M' }, { v: 1, l: '£1M' }, { v: 2, l: '£2M' }, { v: 5, l: '£5M' }]
const AUTO_SELLS  = [{ v: 0, l: 'Off' }, { v: 5, l: '5s' }, { v: 10, l: '10s' }, { v: 15, l: '15s' }]
const BUDGETS     = ['50', '100', '150', '200']

function genCode() {
  return Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')
}

/* ── Small reusable pieces ── */
function Label({ children }) {
  return (
    <span className="text-[11px] font-bold tracking-widest uppercase text-white/40 font-display block mb-1">
      {children}
    </span>
  )
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`chip ${active ? 'active' : ''}`}
    >{children}</button>
  )
}

function SectionCard({ icon, title, children }) {
  return (
    <div className="section-card">
      <div className="flex items-center gap-2 pb-3 border-b border-white/[0.06]">
        <span className="text-base">{icon}</span>
        <span className="text-[13px] font-bold tracking-widest uppercase text-white/50 font-display">{title}</span>
      </div>
      {children}
    </div>
  )
}

function Stepper({ value, min, max, onChange }) {
  return (
    <div className="stepper">
      <button className="stepper-btn" onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <span className="stepper-val">{value}</span>
      <button className="stepper-btn" onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  )
}

export default function HomePage({ onCreateRoom, onJoinRoom }) {
  const [modal, setModal]           = useState(null)

  /* join */
  const [code, setCode]             = useState(['', '', '', '', '', ''])
  const [joinNick, setJoinNick]     = useState('')
  const [joinErr, setJoinErr]       = useState('')
  const [joining, setJoining]       = useState(false)
  const inputRefs                   = useRef([])

  /* create */
  const [hostNick, setHostNick]     = useState('')
  const [auctionName, setAuction]   = useState('')
  const [playerPool, setPool]       = useState('premier_league')
  const [numMgrs, setNumMgrs]       = useState(4)
  const [squadSize, setSquad]       = useState(11)
  const [budget, setBudget]         = useState('100')
  const [bidTimer, setBidTimer]     = useState(20)
  const [minInc, setMinInc]         = useState(1)
  const [autoSell, setAutoSell]     = useState(0)
  const [isPrivate, setPrivate]     = useState(true)
  const [inviteCode]                = useState(genCode)
  const [createErr, setCreateErr]   = useState('')
  const [creating, setCreating]     = useState(false)

  /* bg particles */
  const [particles, setParticles]   = useState([])
  const [balls, setBalls]           = useState([])

  useEffect(() => {
    setParticles(Array.from({ length: 18 }, (_, i) => ({
      id: i, x: Math.random() * 100, y: Math.random() * 100,
      size: Math.random() * 3 + 1, dur: Math.random() * 8 + 6, delay: Math.random() * 4,
    })))
    setBalls(Array.from({ length: 6 }, (_, i) => ({
      id: i, x: Math.random() * 90 + 5, y: Math.random() * 80 + 10,
      size: Math.random() * 40 + 25, dur: Math.random() * 12 + 10,
      delay: Math.random() * 5, opacity: Math.random() * 0.04 + 0.02,
    })))
  }, [])

  /* ── join ── */
  const handleCodeChange = (i, val) => {
    if (!/^[A-Za-z0-9]?$/.test(val)) return
    const n = [...code]; n[i] = val.toUpperCase(); setCode(n); setJoinErr('')
    if (val && i < 5) inputRefs.current[i + 1]?.focus()
  }
  const handleCodeKey = (i, e) => {
    if (e.key === 'Backspace' && !code[i] && i > 0) inputRefs.current[i - 1]?.focus()
    if (e.key === 'Enter') doJoin()
  }
  const handlePaste = (e) => {
    e.preventDefault()
    const s = e.clipboardData.getData('text').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
    const n = Array(6).fill('')
    s.split('').forEach((c, i) => n[i] = c)
    setCode(n); inputRefs.current[Math.min(s.length, 5)]?.focus()
  }
  const doJoin = async () => {
    const rc = code.join('').toUpperCase()
    if (rc.length < 6) { setJoinErr('Enter a full 6-character room code'); return }
    if (!joinNick.trim()) { setJoinErr('Enter your nickname to continue'); return }
    setJoining(true)
    try {
      const data = await api.joinRoom({ roomCode: rc, playerName: joinNick.trim() })
      onJoinRoom({
        roomCode: rc,
        auctionName: data.room.name,
        hostName: data.room.hostName,
        numMgrs: parseInt(data.room.maxPlayers),
        squadSize: parseInt(data.room.squadSize),
        budget: parseInt(data.room.budget),
        players: data.players,
        myName: joinNick.trim(),
        isHost: false,
      })
    } catch (err) {
      setJoinErr(err.message || 'Room not found. Check your code.')
      setJoining(false)
    }
  }

  /* ── create ── */
  const doCreate = async () => {
    if (!hostNick.trim()) { setCreateErr('Enter your host nickname'); return }
    if (!auctionName.trim()) { setCreateErr('Enter an auction name'); return }
    setCreating(true)
    try {
      const data = await api.createRoom({
        hostName: hostNick.trim(),
        auctionName: auctionName.trim(),
        numMgrs,
        squadSize,
        budget: 100,
        timerSecs: 20,
      })
      onCreateRoom({
        roomCode: data.roomCode,
        auctionName: data.auctionName,
        hostName: hostNick.trim(),
        numMgrs,
        squadSize,
        budget: 100,
        players: [hostNick.trim()],
        myName: hostNick.trim(),
        isHost: true,
      })
    } catch (err) {
      setCreateErr(err.message || 'Failed to create room. Is the server running?')
      setCreating(false)
    }
  }

  const openModal = (t) => {
    setModal(t); setJoinErr(''); setCreateErr(''); setJoining(false); setCreating(false)
    if (t === 'join') { setCode(['', '', '', '', '', '']); setTimeout(() => inputRefs.current[0]?.focus(), 100) }
  }
  const closeModal = () => setModal(null)
  const copyCode = () => navigator.clipboard.writeText(inviteCode).catch(() => {})

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-pitch-950">

      {/* ── Background ── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        {/* Pitch grid */}
        <div className="absolute inset-0 pitch-grid" />
        {/* Orbs */}
        <div className="absolute -top-24 -left-24 w-[500px] h-[500px] rounded-full blur-[80px] opacity-30 animate-orb-float"
          style={{ background: 'radial-gradient(circle, rgba(0,230,118,0.15) 0%, transparent 70%)' }} />
        <div className="absolute -bottom-20 -right-20 w-[400px] h-[400px] rounded-full blur-[80px] opacity-25"
          style={{ background: 'radial-gradient(circle, rgba(255,193,7,0.12) 0%, transparent 70%)', animationDelay: '-6s' }} />
        <div className="absolute top-1/2 left-2/3 w-[300px] h-[300px] rounded-full blur-[80px] opacity-20"
          style={{ background: 'radial-gradient(circle, rgba(41,121,255,0.1) 0%, transparent 70%)' }} />
        {/* Floating balls */}
        {balls.map(b => (
          <div key={b.id} className="absolute select-none"
            style={{ left: `${b.x}%`, top: `${b.y}%`, fontSize: b.size, opacity: b.opacity,
              animation: `spin ${b.dur}s linear infinite`, animationDelay: `${b.delay}s` }}>⚽</div>
        ))}
        {/* Particles */}
        {particles.map(p => (
          <div key={p.id} className="absolute rounded-full"
            style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size,
              background: '#00e676', animation: `ping ${p.dur}s ease-in-out ${p.delay}s infinite`, opacity: 0 }} />
        ))}
      </div>

      {/* ── Navbar ── */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-white/5"
        style={{ background: 'rgba(5,10,20,0.7)', backdropFilter: 'blur(20px)' }}>
        <div className="flex items-center gap-3">
          <span className="text-3xl animate-spin-slow drop-shadow-[0_0_12px_rgba(0,230,118,0.5)]">⚽</span>
          <span className="font-display font-black text-2xl tracking-tighter">
            Foot<span className="text-gradient-neon">Bid</span>
          </span>
        </div>
        <div className="flex gap-3">
          <button onClick={() => openModal('join')}
            className="px-5 py-2.5 rounded-xl text-sm font-bold font-display text-white/70 border border-white/10 hover:border-neon/60 hover:text-neon hover:bg-neon/5 transition-all duration-200">
            Join Room
          </button>
          <button onClick={() => openModal('create')} className="btn-neon px-5 py-2.5 text-sm">
            Host Auction
          </button>
        </div>
      </nav>

      {/* ── Main ── */}
      <main className="relative z-5 max-w-5xl mx-auto w-full px-6 pb-20">

        {/* Hero */}
        <div className="flex flex-col items-center text-center pt-20 pb-14 gap-5">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-bold tracking-widest uppercase
            text-neon border-neon/25 bg-neon/8 animate-badge-pulse"
            style={{ background: 'rgba(0,230,118,0.07)' }}>
            <span className="w-2 h-2 rounded-full bg-neon shadow-[0_0_8px_#00e676] animate-pulse-dot" />
            Live Football Auctions
          </div>

          <h1 className="font-display font-black text-[clamp(52px,8vw,88px)] leading-none tracking-[-0.04em] text-white">
            Draft Your<br />
            <span className="text-gradient-neon">Dream Squad</span>
          </h1>

          <p className="text-white/50 text-lg leading-relaxed max-w-md">
            Host or join a live football player auction with friends. Bid, strategize, and build the ultimate team — all in real time.
          </p>

          <div className="flex gap-4 flex-wrap justify-center mt-2">
            <button id="create-room-btn" onClick={() => openModal('create')}
              className="btn-neon flex items-center gap-2.5 px-8 py-4 text-base">
              <span className="text-xl">🏟️</span> Host an Auction
            </button>
            <button id="join-room-btn" onClick={() => openModal('join')}
              className="flex items-center gap-2.5 px-8 py-4 text-base font-bold font-display rounded-[14px] transition-all duration-300
              text-white border border-white/12 hover:bg-white/8 hover:border-white/25"
              style={{ background: 'rgba(255,255,255,0.05)', backdropFilter: 'blur(10px)' }}>
              <span className="text-xl">🎟️</span> Join with Code
            </button>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-8 mt-6 px-10 py-6 rounded-2xl border border-white/6"
            style={{ background: 'rgba(255,255,255,0.03)', backdropFilter: 'blur(10px)' }}>
            {[['2.4K+', 'Auctions Hosted'], ['18K+', 'Players Drafted'], ['~8', 'Avg. Players/Room']].map(([n, l], i, a) => (
              <Fragment key={n}>
                <div className="flex flex-col items-center gap-1">
                  <span className="font-display font-black text-3xl text-white/90">{n}</span>
                  <span className="text-xs text-white/35 font-medium">{l}</span>
                </div>
                {i < a.length - 1 && <div className="w-px h-10 bg-white/8" />}
              </Fragment>
            ))}
          </div>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-3 gap-5 mb-16 max-md:grid-cols-2 max-sm:grid-cols-1">
          {[
            { icon: '⚡', color: 'rgba(0,230,118,0.12)', text: 'var(--primary)', title: 'Real-Time Bidding', desc: 'Live countdown timers and instant bid updates. Feel the auction room pressure.', id: 'feature-realtime' },
            { icon: '💰', color: 'rgba(255,193,7,0.12)', text: 'var(--gold)', title: 'Budget Management', desc: "Track everyone's remaining budget in real time. Spend wisely or go all-in.", id: 'feature-budget' },
            { icon: '🏆', color: 'rgba(41,121,255,0.12)', text: 'var(--blue)', title: 'Squad Builder', desc: 'Build your formation and see your squad come together as you win players.', id: 'feature-squad' },
          ].map(f => (
            <div key={f.id} id={f.id} className="glass-card rounded-2xl p-7 flex flex-col gap-4 group hover:border-white/14 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(0,0,0,0.4)] transition-all duration-300">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ background: f.color, color: f.text }}>{f.icon}</div>
              <h3 className="font-display font-bold text-[17px] text-white">{f.title}</h3>
              <p className="text-sm text-white/40 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* How It Works */}
        <div className="text-center mb-5">
          <h2 className="font-display font-black text-3xl text-white tracking-tight mb-10">How It Works</h2>
          <div className="flex items-center justify-center gap-5 flex-wrap">
            {[
              ['1', 'Host Creates Room', 'Set the budget, choose players, and get a 6-digit invite code.'],
              ['2', 'Friends Join', 'Share the code — everyone joins instantly, no sign-up needed.'],
              ['3', 'Bid & Win', 'Players go to auction one by one. Highest bidder takes them home.'],
            ].map(([num, title, desc], i, a) => (
              <Fragment key={num}>
                <div className="glass-card rounded-2xl p-7 w-52 flex flex-col items-center gap-4 text-center hover:border-neon/20 hover:shadow-[0_0_25px_rgba(0,230,118,0.06)] transition-all duration-300">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center font-display font-black text-lg text-pitch-950 shadow-[0_0_20px_rgba(0,230,118,0.35)]"
                    style={{ background: 'linear-gradient(135deg, #00b359, #00e676)' }}>{num}</div>
                  <h4 className="font-display font-bold text-[15px] text-white">{title}</h4>
                  <p className="text-[13px] text-white/40 leading-snug">{desc}</p>
                </div>
                {i < a.length - 1 && <span className="text-2xl text-white/20 max-sm:rotate-90">→</span>}
              </Fragment>
            ))}
          </div>
        </div>
      </main>

      <footer className="relative z-5 text-center py-6 border-t border-white/5 text-white/25 text-sm">
        ⚽ FootBid — Built for football fanatics
      </footer>

      {/* ── MODALS ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-5 animate-[fadeIn_0.2s_ease]"
          style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)' }}
          onClick={e => e.target === e.currentTarget && closeModal()}>

          <div id="room-modal"
            className="relative rounded-3xl border border-white/10 w-full animate-modal-slide max-w-lg"
            style={{ background: 'rgba(8,14,26,0.97)', boxShadow: '0 40px 80px rgba(0,0,0,0.7), 0 0 80px rgba(0,230,118,0.04)' }}>

            {/* Close */}
            <button onClick={closeModal} aria-label="Close"
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-lg flex items-center justify-center text-[13px] text-white/60 border border-white/10 bg-white/5 hover:bg-red-500/15 hover:border-red-500/30 hover:text-red-400 transition-all duration-200">✕</button>

            {/* Tabs */}
            <div className="flex border-b border-white/7">
              {[['join', '🎟️ Join Room'], ['create', '🏟️ Host Auction']].map(([t, label], i) => (
                <button key={t}
                  onClick={() => openModal(t)}
                  className={`flex-1 py-[18px] font-display font-bold text-sm transition-all duration-200 relative
                    ${i === 0 ? 'rounded-tl-3xl' : 'rounded-tr-3xl'}
                    ${modal === t ? 'text-white bg-white/[0.03]' : 'text-white/40 hover:text-white/75'}`}>
                  {label}
                  {modal === t && (
                    <span className="absolute bottom-0 left-1/5 right-1/5 h-0.5 rounded-full bg-neon" />
                  )}
                </button>
              ))}
            </div>

            {/* ── JOIN ── */}
            {modal === 'join' && (
              <div className="flex flex-col gap-5 p-8">
                <div>
                  <h2 className="font-display font-black text-[22px] text-white tracking-tight">Enter Room Code</h2>
                  <p className="text-sm text-white/40 mt-1">Ask your host for the 6-character code</p>
                </div>

                <div id="code-input-group" className="flex gap-2.5 justify-center">
                  {code.map((char, i) => (
                    <input key={i} id={`code-digit-${i}`} ref={el => inputRefs.current[i] = el}
                      className="code-input" type="text" inputMode="text" maxLength={1}
                      value={char} onChange={e => handleCodeChange(i, e.target.value)}
                      onKeyDown={e => handleCodeKey(i, e)}
                      onPaste={i === 0 ? handlePaste : undefined}
                      autoComplete="off" spellCheck={false} />
                  ))}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Your Nickname</Label>
                  <input id="join-nickname" className="form-input" type="text" placeholder="e.g. Ronaldo Fan"
                    value={joinNick} onChange={e => { setJoinNick(e.target.value); setJoinErr('') }}
                    maxLength={20} onKeyDown={e => e.key === 'Enter' && doJoin()} />
                </div>

                {joinErr && (
                  <div role="alert" className="rounded-xl px-4 py-2.5 text-sm font-medium text-red-300 border border-red-500/25 animate-[shakeError_0.4s_ease]"
                    style={{ background: 'rgba(255,64,96,0.1)' }}>⚠️ {joinErr}</div>
                )}

                <button id="join-submit-btn" onClick={doJoin} disabled={joining}
                  className="btn-neon py-4 text-base w-full flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed">
                  {joining ? <><span className="spinner" /> Joining Room...</> : '🚀 Join Auction Room'}
                </button>

                <div className="border-t border-white/6 pt-4 flex flex-col gap-2.5 text-center">
                  <p className="text-xs text-white/30 font-medium">Try demo codes:</p>
                  <div className="flex gap-2 justify-center flex-wrap">
                    {Object.keys(DEMO_ROOMS).map(c => (
                      <button key={c} onClick={() => { setCode(c.split('')); setJoinErr(''); inputRefs.current[5]?.focus() }}
                        className="bg-white/4 border border-white/10 text-white/50 font-display font-bold text-xs tracking-widest px-3 py-1.5 rounded-lg hover:border-neon hover:text-neon hover:bg-neon/6 transition-all duration-200">
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── CREATE ── */}
            {modal === 'create' && (
              <div className="flex flex-col gap-5 p-7">
                <div>
                  <h2 className="font-display font-black text-[22px] text-white tracking-tight">Create Auction</h2>
                  <p className="text-sm text-white/40 mt-1">Configure your room — share the code and let the bidding begin</p>
                </div>

                <div className="flex flex-col gap-4">
                  <SectionCard icon="📋" title="General Information">
                    <div className="flex flex-col gap-1.5">
                      <Label>Host Nickname</Label>
                      <input id="host-nickname" className="form-input" type="text" placeholder="e.g. The Gaffer"
                        value={hostNick} onChange={e => { setHostNick(e.target.value); setCreateErr('') }} maxLength={20} />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label>Auction Name</Label>
                      <input id="auction-name" className="form-input" type="text" placeholder="e.g. Champions Night Draft"
                        value={auctionName} onChange={e => { setAuction(e.target.value); setCreateErr('') }} maxLength={40} />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label>No. of Managers</Label>
                        <Stepper value={numMgrs} min={2} max={12} onChange={setNumMgrs} />
                        <span className="text-[10px] text-white/25 text-center">2 – 12 managers</span>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label>Squad Size</Label>
                        <Stepper value={squadSize} min={5} max={25} onChange={setSquad} />
                        <span className="text-[10px] text-white/25 text-center">5 – 25 players</span>
                      </div>
                    </div>
                  </SectionCard>

                  {/* Invite Code */}
                  <div className="rounded-2xl p-5 flex flex-col gap-3 border border-neon/18"
                    style={{ background: 'rgba(0,230,118,0.05)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-widest uppercase text-neon/70">Invite Code</span>
                      <span className="text-[11px] text-white/30">Auto-generated · share with friends</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span id="generated-invite-code"
                        className="flex-1 font-mono text-3xl font-black tracking-[0.25em] drop-shadow-[0_0_20px_rgba(0,230,118,0.5)]"
                        style={{ color: 'var(--neon)' }}>
                        {inviteCode}
                      </span>
                      <button onClick={copyCode}
                        className="text-xs font-bold px-4 py-2 rounded-xl border transition-all duration-200 hover:shadow-[0_0_12px_rgba(0,230,118,0.2)]"
                        style={{ color: 'var(--neon)', background: 'rgba(0,230,118,0.1)', borderColor: 'rgba(0,230,118,0.25)' }}>
                        📋 Copy
                      </button>
                    </div>
                  </div>
                </div>

                {createErr && (
                  <div role="alert" className="rounded-xl px-4 py-2.5 text-sm font-medium text-red-300 border border-red-500/25"
                    style={{ background: 'rgba(255,64,96,0.1)' }}>⚠️ {createErr}</div>
                )}

                <button id="create-submit-btn" onClick={doCreate} disabled={creating}
                  className="btn-gold py-4 text-base w-full flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed">
                  {creating ? <><span className="spinner" /> Creating Room...</> : '🏟️ Create Auction Room'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

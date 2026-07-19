import { useState } from 'react'
import './App.css'
import HomePage    from './components/HomePage.jsx'
import WaitingRoom from './components/WaitingRoom.jsx'
import GuestLobby  from './components/GuestLobby.jsx'
import AuctionRoom from './components/AuctionRoom.jsx'

function App() {
  const [page, setPage]     = useState('home')
  const [roomData, setRoom] = useState(null)

  const handleCreate = (data) => { setRoom(data); setPage('waiting') }
  const handleJoin   = (data) => { setRoom(data); setPage('guest')   }
  const handleStart  = (data) => { setRoom(data); setPage('auction') }
  const handleLeave  = ()     => { setRoom(null); setPage('home')    }

  return (
    <div className="min-h-screen w-full">
      {page === 'home'    && <HomePage    onCreateRoom={handleCreate} onJoinRoom={handleJoin} />}
      {page === 'waiting' && <WaitingRoom roomData={roomData} onStart={handleStart} onLeave={handleLeave} />}
      {page === 'guest'   && <GuestLobby  roomData={roomData} onStart={handleStart} onLeave={handleLeave} />}
      {page === 'auction' && <AuctionRoom roomData={roomData} onLeave={handleLeave} />}
    </div>
  )
}

export default App

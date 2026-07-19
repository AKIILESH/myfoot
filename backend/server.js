import 'dotenv/config'
import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'

import roomRoutes       from './routes/rooms.js'
import registerHandlers from './socket/handlers.js'

// Allow any localhost port (5173, 5174, etc.) for local dev
const corsOrigin = (origin, cb) => {
  if (!origin || /^http:\/\/localhost(:\d+)?$/.test(origin)) return cb(null, true)
  cb(new Error(`CORS: origin ${origin} not allowed`))
}

const app    = express()
const server = createServer(app)
const io     = new Server(server, {
  cors: { origin: corsOrigin, methods: ['GET', 'POST'] },
})

/* ─── Middleware ─── */
app.use(cors({ origin: corsOrigin }))
app.use(express.json())

/* ─── REST Routes ─── */
app.use('/api', roomRoutes)

app.get('/health', (_, res) => res.json({ status: 'ok', ts: Date.now() }))

/* ─── Socket.io ─── */
registerHandlers(io)

/* ─── Start ─── */
const PORT = process.env.PORT || 3001
server.listen(PORT, () => {
  console.log(`\n⚽  FootBid backend running on http://localhost:${PORT}`)
  console.log(`🔴  Redis: ${process.env.REDIS_URL}\n`)
  console.log('🌐  CORS: all localhost origins allowed\n')
})

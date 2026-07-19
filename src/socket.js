import { io } from 'socket.io-client'

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001'

const socket = io(BACKEND, {
  autoConnect: true,
  reconnection: true,
  reconnectionDelay: 500,
  reconnectionDelayMax: 3000,
  reconnectionAttempts: Infinity,   // keep retrying forever
})

socket.on('connect',       () => console.log('🔌 Socket connected:', socket.id))
socket.on('disconnect',    () => console.log('🔌 Socket disconnected'))
socket.on('connect_error', (e) => console.warn('Socket error:', e.message))

/**
 * Emit an event as soon as the socket is connected.
 * If already connected, fires immediately.
 * If not yet connected, waits for the next connect event.
 */
export function emitWhenConnected(event, data) {
  if (socket.connected) {
    socket.emit(event, data)
  } else {
    socket.once('connect', () => socket.emit(event, data))
  }
}

export default socket

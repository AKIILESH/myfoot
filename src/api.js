const BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001'

async function req(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

export const api = {
  createRoom: (body) => req('/api/create-room', body),
  joinRoom:   (body) => req('/api/join-room', body),
  getRoom:    (code) => req(`/api/room/${code}`),
}

import redis from './client.js'

const ROOM_TTL = 60 * 60 * 3 // 3 hours

/* ─── Helpers ─── */
const key        = (code)        => `room:${code}`
const playersKey = (code)        => `room:${code}:players`
const budgetsKey = (code)        => `room:${code}:budgets`
const squadsKey  = (code)        => `room:${code}:squads`
const ftKey      = (code)        => `room:${code}:footballers`

/* ─── Create room ─── */
export async function createRoom({ code, name, hostName, maxPlayers, squadSize, budget, timerSecs }) {
  const pipe = redis.pipeline()
  pipe.hset(key(code), {
    name, hostName, maxPlayers, squadSize, budget, timerSecs,
    status: 'waiting',
    currentPlayerIdx: 0,
    currentBid: 0,
    currentBidder: '',
    hostSocketId: '',
  })
  pipe.expire(key(code), ROOM_TTL)
  pipe.rpush(playersKey(code), hostName)
  pipe.expire(playersKey(code), ROOM_TTL)
  pipe.hset(budgetsKey(code), hostName, budget)
  pipe.expire(budgetsKey(code), ROOM_TTL)
  pipe.hset(squadsKey(code), hostName, '[]')
  pipe.expire(squadsKey(code), ROOM_TTL)
  await pipe.exec()
}

/* ─── Get room metadata ─── */
export async function getRoom(code) {
  return redis.hgetall(key(code))
}

/* ─── Get players list ─── */
export async function getPlayers(code) {
  return redis.lrange(playersKey(code), 0, -1)
}

/* ─── Get budgets ─── */
export async function getBudgets(code) {
  return redis.hgetall(budgetsKey(code))
}

/* ─── Get squads ─── */
export async function getSquads(code) {
  const raw = await redis.hgetall(squadsKey(code))
  const out = {}
  for (const [k, v] of Object.entries(raw)) out[k] = JSON.parse(v)
  return out
}

/* ─── Add player ─── */
export async function addPlayer(code, playerName, budget) {
  const pipe = redis.pipeline()
  pipe.rpush(playersKey(code), playerName)
  pipe.hset(budgetsKey(code), playerName, budget)
  pipe.hset(squadsKey(code), playerName, '[]')
  await pipe.exec()
}

/* ─── Room full? ─── */
export async function isRoomFull(code) {
  const [room, count] = await Promise.all([
    redis.hgetall(key(code)),
    redis.llen(playersKey(code)),
  ])
  return parseInt(room.maxPlayers) <= count
}

/* ─── Set host socket id ─── */
export async function setHostSocket(code, socketId) {
  return redis.hset(key(code), 'hostSocketId', socketId)
}

/* ─── Set room status ─── */
export async function setStatus(code, status) {
  return redis.hset(key(code), 'status', status)
}

/* ─── Store shuffled footballer IDs ─── */
export async function storeFootballers(code, ids) {
  const pipe = redis.pipeline()
  pipe.del(ftKey(code))
  pipe.rpush(ftKey(code), ...ids.map(String))
  pipe.expire(ftKey(code), ROOM_TTL)
  await pipe.exec()
}

/* ─── Get footballer ID at index ─── */
export async function getFootballerIdAt(code, idx) {
  return redis.lindex(ftKey(code), idx)
}

/* ─── Get total footballer count ─── */
export async function getFootballerCount(code) {
  return redis.llen(ftKey(code))
}

/* ─── Increment player index ─── */
export async function advancePlayer(code) {
  return redis.hincrby(key(code), 'currentPlayerIdx', 1)
}

/* ─── Update bid ─── */
export async function updateBid(code, bidder, amount) {
  return redis.hset(key(code), 'currentBid', amount, 'currentBidder', bidder)
}

/* ─── Get current bid info ─── */
export async function getCurrentBid(code) {
  const [bid, bidder] = await redis.hmget(key(code), 'currentBid', 'currentBidder')
  return { bid: parseInt(bid) || 0, bidder: bidder || '' }
}

/* ─── Deduct budget + add to squad ─── */
export async function soldPlayer(code, winnerName, amount, footballer) {
  const pipe = redis.pipeline()
  pipe.hincrby(budgetsKey(code), winnerName, -amount)

  // Append footballer to winner's squad JSON array
  pipe.hget(squadsKey(code), winnerName)
  const results = await pipe.exec()

  const currentSquad = JSON.parse(results[1][1] || '[]')
  currentSquad.push(footballer)
  await redis.hset(squadsKey(code), winnerName, JSON.stringify(currentSquad))
}

/* ─── Delete room ─── */
export async function deleteRoom(code) {
  const pipe = redis.pipeline()
  pipe.del(key(code))
  pipe.del(playersKey(code))
  pipe.del(budgetsKey(code))
  pipe.del(squadsKey(code))
  pipe.del(ftKey(code))
  await pipe.exec()
}

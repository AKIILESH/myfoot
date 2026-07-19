import Redis from 'ioredis'
import 'dotenv/config'

const redis = new Redis(process.env.REDIS_URL, {
  tls: process.env.REDIS_URL?.startsWith('rediss') ? {} : undefined,
  maxRetriesPerRequest: 3,
  connectTimeout: 10000,
})

redis.on('connect', () => console.log('✅ Redis connected'))
redis.on('error',   (e) => console.error('❌ Redis error:', e.message))

export default redis

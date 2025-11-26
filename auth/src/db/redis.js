// ...existing code...
const Redis = require('ioredis');

let redis;

const useMock =
  process.env.NODE_ENV === 'test' ||
  typeof process.env.JEST_WORKER_ID !== 'undefined' ||
  process.env.USE_REDIS_MOCK === 'true';

if (useMock) {
  // Mock Redis in tests – no real connection
  const RedisMock = require('ioredis-mock');
  redis = new RedisMock();
  redis.__isMock = true; // mark for later
  console.log('🧪 Using in-memory Redis mock');
} else {
  redis = new Redis({
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD || undefined, // add this
  });

  redis.on('connect', () => console.log('✅ Connected to Redis'));
  redis.on('error', (err) => console.error('❌ Redis error', err));
}

// ✅ safe disconnect helper
async function disconnect() {
  // Skip disconnect if mock
  if (redis && redis.__isMock) {
    return; // nothing to do
  }

  try {
    if (redis && typeof redis.quit === 'function') {
      await redis.quit();
    } else if (redis && typeof redis.disconnect === 'function') {
      await redis.disconnect();
    }
  } catch (err) {
    // swallow errors during test teardown
  }
}

module.exports = Object.assign(redis, { disconnect });
// ...existing code...

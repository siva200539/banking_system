import { createClient } from 'redis';
import dotenv from 'dotenv';

dotenv.config();

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const client = createClient({ url: redisUrl });

client.on('error', (err) => console.error('Redis Client Error', err));

let isConnected = false;

export const redis = {
  connect: async () => {
    if (!isConnected) {
      await client.connect();
      isConnected = true;
      console.log('Connected to Redis successfully');
    }
  },
  getClient: () => client,
  set: async (key: string, value: string, expirySeconds?: number) => {
    await redis.connect();
    if (expirySeconds) {
      await client.setEx(key, expirySeconds, value);
    } else {
      await client.set(key, value);
    }
  },
  get: async (key: string): Promise<string | null> => {
    await redis.connect();
    return await client.get(key);
  },
  del: async (key: string) => {
    await redis.connect();
    await client.del(key);
  },
  incr: async (key: string): Promise<number> => {
    await redis.connect();
    return await client.incr(key);
  },
  expire: async (key: string, seconds: number) => {
    await redis.connect();
    await client.expire(key, seconds);
  }
};

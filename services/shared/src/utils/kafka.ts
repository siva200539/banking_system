import { createClient } from 'redis';
import dotenv from 'dotenv';

dotenv.config();

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

// We spawn dedicated redis connections for Pub/Sub
const pubClient = createClient({ url: redisUrl });
const subClient = createClient({ url: redisUrl });

let isInitialized = false;

pubClient.on('error', (err) => console.error('Kafka/Redis Pub Client Error', err));
subClient.on('error', (err) => console.error('Kafka/Redis Sub Client Error', err));

export const eventBroker = {
  initialize: async () => {
    if (!isInitialized) {
      await pubClient.connect();
      await subClient.connect();
      isInitialized = true;
      console.log('Event Broker initialized (using Redis Pub/Sub)');
    }
  },

  publish: async (topic: string, message: any) => {
    await eventBroker.initialize();
    const payload = typeof message === 'string' ? message : JSON.stringify(message);
    await pubClient.publish(topic, payload);
    console.log(`[EventBroker] Published to topic "${topic}"`);
  },

  subscribe: async (topic: string, callback: (message: any) => void) => {
    await eventBroker.initialize();
    await subClient.subscribe(topic, (message) => {
      try {
        const parsed = JSON.parse(message);
        callback(parsed);
      } catch {
        callback(message);
      }
    });
    console.log(`[EventBroker] Subscribed to topic "${topic}"`);
  }
};

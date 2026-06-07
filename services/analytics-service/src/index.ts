import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import { eventBroker } from 'shared';

const app = express();
app.use(helmet());
app.use(cors({ origin: '*' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 5007;

// In-memory global stats
let totalTransactionsProcessed = 0;
let totalTransactionVolume = 0;
let blockedThreatsCount = 0;
let activeSessionsCount = 0;

// Socket IO connection handler
io.on('connection', (socket) => {
  console.log(`[AnalyticsService] Socket client connected: ${socket.id}`);
  
  // Emit initial stats immediately
  socket.emit('metrics-update', {
    totalTransactionsProcessed,
    totalTransactionVolume,
    blockedThreatsCount,
    activeSessionsCount
  });

  socket.on('disconnect', () => {
    console.log(`[AnalyticsService] Socket client disconnected: ${socket.id}`);
  });
});

// Helper to push metrics updates to all listeners
const emitMetrics = () => {
  io.emit('metrics-update', {
    totalTransactionsProcessed,
    totalTransactionVolume,
    blockedThreatsCount,
    activeSessionsCount
  });
};

// Listen for incoming event streams
const startBrokerSubscriptions = async () => {
  await eventBroker.initialize();

  // Listen to transaction updates
  await eventBroker.subscribe('analytics-events', (data) => {
    const { amount } = data;
    totalTransactionsProcessed += 1;
    totalTransactionVolume += Number(amount || 0);

    // Forward transaction event to dashboard
    io.emit('live-transaction-feed', data);
    emitMetrics();
  });

  // Listen to security alarms
  await eventBroker.subscribe('analytics-alerts', (data) => {
    blockedThreatsCount += 1;

    // Forward threat event to dashboard
    io.emit('live-threat-feed', data);
    emitMetrics();
  });

  // Listen to session analytics updates (triggered from auth-service, or we track locally)
  // We can also poll Redis to get accurate count of session keys
  // For demo, we fluctuate sessions count around a realistic number (e.g. 5-15) plus increment on logins
  await eventBroker.subscribe('audit-logs', (data) => {
    if (data.eventType === 'USER_LOGIN') {
      activeSessionsCount += 1;
    } else if (data.eventType === 'USER_LOGOUT') {
      activeSessionsCount = Math.max(0, activeSessionsCount - 1);
    }
    emitMetrics();
  });
};

// REST route to check metrics
app.get('/metrics', (req, res) => {
  res.json({
    totalTransactionsProcessed,
    totalTransactionVolume,
    blockedThreatsCount,
    activeSessionsCount
  });
});

const start = async () => {
  await startBrokerSubscriptions();
  server.listen(PORT, () => {
    console.log(`[AnalyticsService] Socket.IO server running on port ${PORT}`);
  });
};

start();

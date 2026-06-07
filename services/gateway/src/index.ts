import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { detectInjections, eventBroker } from 'shared';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security and CORS
app.use(helmet());
app.use(cors({
  origin: '*', // For demo purposes allow all, or configure to frontend origin
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-device-fingerprint', 'x-ip-address', 'x-country', 'x-city'],
  credentials: true
}));

// Apply input sanitization against SQL Injection & XSS
app.use(express.json());
app.use(detectInjections);

// Logger middleware
app.use((req, res, next) => {
  console.log(`[Gateway] Received ${req.method} ${req.url}`);
  next();
});

// Configure downstream service paths
const services = {
  auth: process.env.AUTH_SERVICE_URL || 'http://localhost:5001',
  banking: process.env.BANKING_SERVICE_URL || 'http://localhost:5002',
  transaction: process.env.TRANSACTION_SERVICE_URL || 'http://localhost:5003',
  fraud: process.env.FRAUD_SERVICE_URL || 'http://localhost:5004',
  notification: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:5005',
  logging: process.env.LOGGING_SERVICE_URL || 'http://localhost:5006',
  analytics: process.env.ANALYTICS_SERVICE_URL || 'http://localhost:5007',
  admin: process.env.ADMIN_SERVICE_URL || 'http://localhost:5008',
};

// Route mapping
app.use('/api/auth', createProxyMiddleware({
  target: services.auth,
  changeOrigin: true,
  on: {
    proxyReq: (proxyReq, req, res) => {
      // Append device and geo info extracted from request headers to proxy headers
      proxyReq.setHeader('x-device-fingerprint', req.headers['x-device-fingerprint'] || 'unknown');
      proxyReq.setHeader('x-ip-address', req.headers['x-ip-address'] || req.socket.remoteAddress || '127.0.0.1');
      proxyReq.setHeader('x-country', req.headers['x-country'] || 'US');
      proxyReq.setHeader('x-city', req.headers['x-city'] || 'New York');
    }
  }
}));

app.use('/api/banking', createProxyMiddleware({ target: services.banking, changeOrigin: true }));
app.use('/api/transactions', createProxyMiddleware({ target: services.transaction, changeOrigin: true }));
app.use('/api/fraud', createProxyMiddleware({ target: services.fraud, changeOrigin: true }));
app.use('/api/notification', createProxyMiddleware({ target: services.notification, changeOrigin: true }));
app.use('/api/logging', createProxyMiddleware({ target: services.logging, changeOrigin: true }));
app.use('/api/analytics', createProxyMiddleware({ target: services.analytics, changeOrigin: true }));
app.use('/api/admin', createProxyMiddleware({ target: services.admin, changeOrigin: true }));

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'GATEWAY_OK', timestamp: new Date() });
});

// Start API Gateway
const startServer = async () => {
  try {
    await eventBroker.initialize();
    app.listen(PORT, () => {
      console.log(`[Gateway] API Gateway listening on port ${PORT}`);
    });
  } catch (error) {
    console.error('[Gateway] Failed to start:', error);
  }
};

startServer();

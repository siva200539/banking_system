import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectMongo, mongoose, eventBroker } from 'shared';

const app = express();
const PORT = process.env.PORT || 5006;

app.use(helmet());
app.use(cors());
app.use(express.json());

// 1. Define Mongoose Schemas & Models
const AuditLogSchema = new mongoose.Schema({
  eventType: { type: String, required: true, index: true },
  userId: { type: String, index: true },
  description: { type: String, required: true },
  ipAddress: { type: String, default: 'unknown' },
  deviceFingerprint: { type: String, default: 'unknown' },
  metadata: { type: Object, default: {} },
  timestamp: { type: Date, default: Date.now, index: true }
});

const AuditLog = mongoose.model('AuditLog', AuditLogSchema);

const ThreatEventSchema = new mongoose.Schema({
  eventType: { type: String, required: true, index: true },
  userId: { type: String, index: true },
  severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], required: true, index: true },
  description: { type: String, required: true },
  ipAddress: { type: String, default: 'unknown' },
  deviceFingerprint: { type: String, default: 'unknown' },
  metadata: { type: Object, default: {} },
  timestamp: { type: Date, default: Date.now, index: true }
});

const ThreatEvent = mongoose.model('ThreatEvent', ThreatEventSchema);

// Express Routes (expose logs for investigation workflows)
app.get('/audit-logs', async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(100);
    return res.json(logs);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

app.get('/threat-events', async (req, res) => {
  try {
    const events = await ThreatEvent.find().sort({ timestamp: -1 }).limit(100);
    return res.json(events);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch threat events' });
  }
});

// Start background event consumers
const runConsumers = async () => {
  await eventBroker.initialize();

  // Audit Logs consumer
  await eventBroker.subscribe('audit-logs', async (data) => {
    try {
      const log = new AuditLog(data);
      await log.save();
      console.log(`[LoggingService] Logged Audit: ${data.eventType}`);
    } catch (err) {
      console.error('[LoggingService] Error saving audit log:', err);
    }
  });

  // Threat Events consumer
  await eventBroker.subscribe('security-events', async (data) => {
    try {
      const threat = new ThreatEvent(data);
      await threat.save();
      console.log(`[LoggingService] Logged Threat: ${data.eventType} (${data.severity})`);

      // Propagate critical/high threat alerts downstream for real-time Socket.IO admin broadcast
      // We push this directly onto a specialized analytics stream
      await eventBroker.publish('analytics-alerts', data);
    } catch (err) {
      console.error('[LoggingService] Error saving threat event:', err);
    }
  });
};

const start = async () => {
  await connectMongo();
  await runConsumers();
  app.listen(PORT, () => {
    console.log(`[LoggingService] Listening on port ${PORT}`);
  });
};

start();

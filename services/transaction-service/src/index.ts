import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { db, redis, requireAuth, AuthenticatedRequest, eventBroker } from 'shared';

const app = express();
const PORT = process.env.PORT || 5003;
const FRAUD_SERVICE_URL = process.env.FRAUD_SERVICE_URL || 'http://localhost:5004';

app.use(helmet());
app.use(cors());
app.use(express.json());

// Main transfer endpoint
app.post('/transfer', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  const { receiverAccount, amount, description } = req.body;
  const deviceFingerprint = req.user.deviceFingerprint || 'unknown';
  const ipAddress = (req.headers['x-ip-address'] as string) || '127.0.0.1';
  const country = (req.headers['x-country'] as string) || 'US';
  const city = (req.headers['x-city'] as string) || 'New York';

  if (!receiverAccount || !amount || isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Receiver account and positive transfer amount are required' });
  }

  try {
    // 1. Fetch sender account details
    const senderAccRes = await db.query(
      'SELECT id, account_number, balance, status FROM accounts WHERE user_id = $1',
      [req.user.id]
    );
    if (senderAccRes.rows.length === 0) {
      return res.status(404).json({ error: 'Sender account not found' });
    }
    const senderAccount = senderAccRes.rows[0];

    if (senderAccount.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'Your account is currently frozen' });
    }

    if (Number(senderAccount.balance) < Number(amount)) {
      return res.status(400).json({ error: 'Insufficient balance to complete transfer' });
    }

    // 2. Fetch receiver account details
    const receiverAccRes = await db.query(
      'SELECT id, account_number, user_id, status FROM accounts WHERE account_number = $1',
      [receiverAccount]
    );
    if (receiverAccRes.rows.length === 0) {
      return res.status(404).json({ error: 'Receiver account does not exist' });
    }
    const receiverAcc = receiverAccRes.rows[0];

    if (senderAccount.account_number === receiverAccount) {
      return res.status(400).json({ error: 'Cannot transfer funds to the same account' });
    }

    // Daily limit checks (mock: set at $5000 max daily cumulative)
    const dailyLimitKey = `daily-limit:${req.user.id}:${new Date().toISOString().split('T')[0]}`;
    const cumulativeRaw = await redis.get(dailyLimitKey);
    const cumulative = Number(cumulativeRaw || 0);

    if (cumulative + Number(amount) > 5000) {
      return res.status(400).json({ error: 'Transfer exceeds your daily cumulative limit of $5000' });
    }

    // 3. Build detailed metadata for AI Fraud Analysis
    const fraudMetadata = {
      userId: req.user.id,
      senderAccount: senderAccount.account_number,
      receiverAccount,
      amount: Number(amount),
      deviceFingerprint,
      ipAddress,
      geoLocation: { country, city },
      userAgent: req.headers['user-agent'] || 'unknown',
      description
    };

    // Call Fraud service internally
    let decision = { riskScore: 10, threatLevel: 'LOW', decision: 'APPROVE', reason: 'Normal transaction' };
    try {
      const response = await fetch(`${FRAUD_SERVICE_URL}/analyze-transaction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fraudMetadata),
      });
      if (response.ok) {
        decision = await response.json();
      }
    } catch {
      console.warn('Fraud service offline, allowing transaction with LOW risk defaults');
    }

    // 4. Handle Decision Engine Output
    if (decision.decision === 'LOCK_ACCOUNT') {
      // Lock account in DB
      await db.query('UPDATE users SET status = $1 WHERE id = $2', ['LOCKED', req.user.id]);
      
      // Publish high threat incident
      await eventBroker.publish('security-events', {
        eventType: 'SUSPICIOUS_TRANSFER',
        userId: req.user.id,
        severity: 'CRITICAL',
        description: `Account auto-locked during high-risk transfer attempt: ${decision.reason}`,
        ipAddress,
        deviceFingerprint,
        metadata: { ...fraudMetadata, riskScore: decision.riskScore, threatLevel: decision.threatLevel },
        timestamp: new Date()
      });

      return res.status(403).json({
        error: 'Transaction blocked and account locked due to critical security risk.',
        riskScore: decision.riskScore,
        reason: decision.reason
      });
    }

    if (decision.decision === 'BLOCK') {
      // Publish event
      await eventBroker.publish('security-events', {
        eventType: 'SUSPICIOUS_TRANSFER',
        userId: req.user.id,
        severity: 'HIGH',
        description: `Transfer blocked by AI Fraud Engine: ${decision.reason}`,
        ipAddress,
        deviceFingerprint,
        metadata: { ...fraudMetadata, riskScore: decision.riskScore },
        timestamp: new Date()
      });

      return res.status(403).json({
        error: 'Transaction blocked by AI Fraud Detection Service.',
        riskScore: decision.riskScore,
        reason: decision.reason
      });
    }

    if (decision.decision === 'OTP_VERIFY') {
      // Generate transaction OTP
      const txOtp = Math.floor(100000 + Math.random() * 900000).toString();
      const txId = 'TX' + Math.floor(1000000 + Math.random() * 9000000);
      const pendingKey = `pending-tx:${txId}`;
      const payload = {
        userId: req.user.id,
        senderAccount: senderAccount.account_number,
        receiverAccount,
        amount: Number(amount),
        description,
        otp: txOtp,
        riskScore: decision.riskScore,
        threatLevel: decision.threatLevel,
        deviceFingerprint,
        ipAddress,
        geoLocation: { country, city }
      };

      // Save in Redis for 5 minutes
      await redis.set(pendingKey, JSON.stringify(payload), 300);

      // Trigger OTP Notification
      await eventBroker.publish('notification-otp', {
        userId: req.user.id,
        otp: txOtp,
        purpose: 'TRANSACTION_VERIFICATION',
        amount: Number(amount),
      });

      return res.json({
        otpRequired: true,
        transactionId: txId,
        message: 'High validation risk requires secondary OTP verification code.'
      });
    }

    // 5. If APPROVED, process immediate debit/credit
    const txId = await processFinancialTransfer(
      senderAccount.account_number,
      receiverAccount,
      Number(amount),
      description || 'Direct Transfer',
      decision.riskScore,
      decision.threatLevel,
      { deviceFingerprint, ipAddress, geolocation: { country, city }, userAgent: req.headers['user-agent'] || 'unknown' }
    );

    // Update daily limits accumulator
    await redis.set(dailyLimitKey, (cumulative + Number(amount)).toString(), 86400);

    // Publish to notifications
    await eventBroker.publish('notification-alerts', {
      userId: req.user.id,
      receiverUserId: receiverAcc.user_id,
      eventType: 'TRANSACTION_SUCCESS',
      amount: Number(amount),
      txId
    });

    return res.json({
      message: 'Transfer successful',
      transactionId: txId,
      status: 'COMPLETED'
    });
  } catch (error) {
    console.error('Transfer error:', error);
    return res.status(500).json({ error: 'Internal server error processing transfer' });
  }
});

// Verify OTP & Process pending transaction
app.post('/verify-transfer-otp', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  const { transactionId, otp } = req.body;

  if (!transactionId || !otp) {
    return res.status(400).json({ error: 'Transaction ID and verification OTP are required' });
  }

  try {
    const pendingKey = `pending-tx:${transactionId}`;
    const txDataRaw = await redis.get(pendingKey);

    if (!txDataRaw) {
      return res.status(404).json({ error: 'Pending transaction details not found or expired' });
    }

    const tx = JSON.parse(txDataRaw);

    if (tx.userId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized access to verify transaction' });
    }

    if (tx.otp !== otp) {
      return res.status(400).json({ error: 'Invalid verification OTP code' });
    }

    // OTP Valid! Process database debit/credit
    const actualTxId = await processFinancialTransfer(
      tx.senderAccount,
      tx.receiverAccount,
      tx.amount,
      tx.description || 'Verified OTP Transfer',
      tx.riskScore,
      tx.threatLevel,
      {
        deviceFingerprint: tx.deviceFingerprint,
        ipAddress: tx.ipAddress,
        geolocation: tx.geoLocation,
        userAgent: req.headers['user-agent'] || 'unknown'
      }
    );

    // Delete pending transaction
    await redis.del(pendingKey);

    // Update daily limit
    const dailyLimitKey = `daily-limit:${req.user.id}:${new Date().toISOString().split('T')[0]}`;
    const cumulative = Number(await redis.get(dailyLimitKey) || 0);
    await redis.set(dailyLimitKey, (cumulative + tx.amount).toString(), 86400);

    // Notify users
    const receiverAcc = await db.query('SELECT user_id FROM accounts WHERE account_number = $1', [tx.receiverAccount]);
    await eventBroker.publish('notification-alerts', {
      userId: req.user.id,
      receiverUserId: receiverAcc.rows[0]?.user_id,
      eventType: 'TRANSACTION_SUCCESS',
      amount: tx.amount,
      txId: actualTxId
    });

    return res.json({
      message: 'Transfer successful',
      transactionId: actualTxId,
      status: 'COMPLETED'
    });
  } catch (error) {
    console.error('Verify transfer error:', error);
    return res.status(500).json({ error: 'Internal server error processing OTP transfer' });
  }
});

// Helper transaction engine inside database transaction
async function processFinancialTransfer(
  senderAccount: string,
  receiverAccount: string,
  amount: number,
  description: string,
  riskScore: number,
  threatLevel: string,
  metadata: any
): Promise<string> {
  const client = await db.getPool().connect();
  try {
    await client.query('BEGIN');

    // 1. Debit sender
    const debitRes = await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE account_number = $2 RETURNING balance',
      [amount, senderAccount]
    );

    // 2. Credit receiver
    await client.query(
      'UPDATE accounts SET balance = balance + $1 WHERE account_number = $2',
      [amount, receiverAccount]
    );

    // 3. Log transaction details
    const txRes = await client.query(
      `INSERT INTO transactions (sender_account, receiver_account, amount, description, status, risk_score, threat_level, transaction_metadata) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [senderAccount, receiverAccount, amount, description, 'COMPLETED', riskScore, threatLevel, JSON.stringify(metadata)]
    );

    await client.query('COMMIT');

    const txId = txRes.rows[0].id;

    // Publish execution telemetry to audit logs & ELK indexing pipeline
    await eventBroker.publish('audit-logs', {
      eventType: 'TRANSACTION_SUCCESS',
      userId: metadata.userId,
      description: `Transferred $${amount} from ${senderAccount} to ${receiverAccount}. Transaction ID: ${txId}`,
      ipAddress: metadata.ipAddress,
      deviceFingerprint: metadata.deviceFingerprint,
      metadata: { txId, senderAccount, receiverAccount, amount },
      timestamp: new Date()
    });

    // Publish to real-time analytics
    await eventBroker.publish('analytics-events', {
      eventType: 'TRANSACTION_PROCESSED',
      amount,
      riskScore,
      threatLevel,
      timestamp: new Date()
    });

    return txId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Start service
const start = async () => {
  await redis.connect();
  await eventBroker.initialize();
  app.listen(PORT, () => {
    console.log(`[TransactionService] Listening on port ${PORT}`);
  });
};

start();

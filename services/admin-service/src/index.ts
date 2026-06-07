import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { db, requireAuth, requireRole, AuthenticatedRequest, eventBroker } from 'shared';

const app = express();
const PORT = process.env.PORT || 5008;

app.use(helmet());
app.use(cors());
app.use(express.json());

// List all users (Admins/Analysts only)
app.get('/users', requireAuth, requireRole(['ADMIN', 'SOC_ANALYST']), async (req, res) => {
  try {
    const usersRes = await db.query(
      `SELECT u.id, u.full_name, u.email, u.username, u.phone, u.role, u.status, u.created_at,
       a.account_number, a.balance
       FROM users u
       LEFT JOIN accounts a ON u.id = a.user_id
       ORDER BY u.created_at DESC`
    );
    return res.json(usersRes.rows);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch users list' });
  }
});

// Freeze/Lock Account
app.post('/users/:id/freeze', requireAuth, requireRole(['ADMIN', 'SOC_ANALYST']), async (req: AuthenticatedRequest, res) => {
  const userId = req.params.id;
  const { status } = req.body; // SUSPENDED, LOCKED, ACTIVE

  if (!['SUSPENDED', 'LOCKED', 'ACTIVE'].includes(status)) {
    return res.status(400).json({ error: 'Invalid user status specified' });
  }

  try {
    const checkUser = await db.query('SELECT username FROM users WHERE id = $1', [userId]);
    if (checkUser.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await db.query('UPDATE users SET status = $1 WHERE id = $2', [status, userId]);

    // Audit Log
    await eventBroker.publish('audit-logs', {
      eventType: 'USER_STATUS_CHANGE',
      userId: req.user?.id,
      description: `Administrator ${req.user?.username} updated user ${checkUser.rows[0].username} status to ${status}.`,
      ipAddress: req.headers['x-ip-address'] as string || 'unknown',
      deviceFingerprint: req.user?.deviceFingerprint || 'unknown',
      timestamp: new Date()
    });

    return res.json({ message: `User status changed to ${status} successfully` });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update user status' });
  }
});

// Reverse Transaction
app.post('/transactions/:id/reverse', requireAuth, requireRole(['ADMIN']), async (req: AuthenticatedRequest, res) => {
  const txId = req.params.id;

  const client = await db.getPool().connect();
  try {
    await client.query('BEGIN');

    // 1. Fetch transaction details
    const txRes = await client.query(
      `SELECT sender_account, receiver_account, amount, status FROM transactions WHERE id = $1`,
      [txId]
    );

    if (txRes.rows.length === 0) {
      client.release();
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const tx = txRes.rows[0];

    if (tx.status !== 'COMPLETED') {
      client.release();
      return res.status(400).json({ error: `Only COMPLETED transactions can be reversed. Current status: ${tx.status}` });
    }

    // 2. Perform reversal (credit sender, debit receiver)
    // First, verify receiver has sufficient balance to reverse
    const receiverAccRes = await client.query(
      'SELECT balance FROM accounts WHERE account_number = $1',
      [tx.receiver_account]
    );

    if (receiverAccRes.rows.length === 0 || Number(receiverAccRes.rows[0].balance) < Number(tx.amount)) {
      client.release();
      return res.status(400).json({ error: 'Reversal failed: Receiver account has insufficient funds to deduct' });
    }

    // Debit receiver
    await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE account_number = $2',
      [tx.amount, tx.receiver_account]
    );

    // Credit sender
    await client.query(
      'UPDATE accounts SET balance = balance + $1 WHERE account_number = $2',
      [tx.amount, tx.sender_account]
    );

    // Update Transaction status to FAILED or REVERSED
    await client.query(
      "UPDATE transactions SET status = 'FAILED', description = description || ' (REVERSED BY ADMIN)' WHERE id = $1",
      [txId]
    );

    await client.query('COMMIT');
    client.release();

    // Audit log
    await eventBroker.publish('audit-logs', {
      eventType: 'TRANSACTION_REVERSAL',
      userId: req.user?.id,
      description: `Administrator ${req.user?.username} reversed transaction ${txId}. Refunded $${tx.amount} to ${tx.sender_account}`,
      ipAddress: req.headers['x-ip-address'] as string || 'unknown',
      deviceFingerprint: req.user?.deviceFingerprint || 'unknown',
      timestamp: new Date()
    });

    return res.json({ message: 'Transaction reversed successfully. Funds refunded.' });
  } catch (error) {
    await client.query('ROLLBACK');
    client.release();
    console.error('Reversal error:', error);
    return res.status(500).json({ error: 'Internal server error during transaction reversal' });
  }
});

// Start service
const start = async () => {
  await eventBroker.initialize();
  app.listen(PORT, () => {
    console.log(`[AdminService] Listening on port ${PORT}`);
  });
};

start();
